/**
 * trend_analysis — Detect drift / trends over time in test data.
 *
 * Uses linear regression to identify whether a measured property
 * is increasing, decreasing, or stable over time.
 */

import { z } from "zod";
import { getCollection } from "../db/connection.js";
import { toMongoFilter, toDbField, buildDynamicResultPipeline } from "../schema/semantic-layer.js";
import { descriptiveStats, linearRegression, movingAverage } from "../utils/statistics.js";

export const trendAnalysisSchema = z.object({
  response_length: z.enum(["short", "medium", "long"]).describe(
    "REQUIRED. You MUST stop and ask the user to explicitly choose this length preference " +
    "using a native Markdown numbered list BEFORE calling this tool. DO NOT GUESS."
  ),
  filters: z
    .record(z.unknown())
    .describe("Filters to select tests (e.g., { site: 'Munich', material: 'S355' })"),
  propertyName: z
    .string()
    .describe("The property to analyze (e.g., 'Elongation at Break')"),
  dateFrom: z
    .string()
    .optional()
    .describe("Start date (ISO format)"),
  dateTo: z
    .string()
    .optional()
    .describe("End date (ISO format)"),
  timeGranularity: z
    .enum(["day", "week", "month", "quarter"])
    .optional()
    .default("month")
    .describe("Aggregation granularity (default: month)"),
  movingAverageWindow: z
    .number()
    .optional()
    .default(3)
    .describe("Moving average window size (default: 3)"),
});

export type TrendAnalysisInput = z.infer<typeof trendAnalysisSchema>;

export async function trendAnalysis(input: TrendAnalysisInput) {
  const collection = await getCollection();

  const dbField = toDbField(input.propertyName);
  const dateField = toDbField("testDate");
  const dynamicStages = buildDynamicResultPipeline(input.propertyName);

  const mongoFilter: Record<string, unknown> = {
    ...toMongoFilter(input.filters as Record<string, unknown>),
  };

  // Add date range
  if (input.dateFrom || input.dateTo) {
    const dateFilter: Record<string, unknown> = {};
    if (input.dateFrom) dateFilter["$gte"] = new Date(input.dateFrom);
    if (input.dateTo) dateFilter["$lte"] = new Date(input.dateTo);
    mongoFilter[dateField] = dateFilter;
  }

  // Remove undefined
  for (const key of Object.keys(mongoFilter)) {
    if (mongoFilter[key] === undefined) delete mongoFilter[key];
  }

  const pipeline: any[] = [
    { $match: mongoFilter },
    ...dynamicStages,
    { $match: { [dbField]: { $ne: null, $type: "number" }, [dateField]: { $ne: null } } },
    { $project: { _id: 0, value: `$${dbField}`, date: `$${dateField}` } },
    { $sort: { date: 1 } },
    { $limit: 5000 }
  ];

  const results = await collection.aggregate(pipeline).toArray();

  if (results.length === 0) {
    return {
      property: input.propertyName,
      count: 0,
      verdict: "No data found matching the specified filters.",
      query: mongoFilter,
    };
  }

  // Extract value-date pairs
  const dataPoints = results
    .map((doc) => ({
      value: doc.value as number,
      date: new Date(doc.date as string | Date),
    }))
    .filter((d) => typeof d.value === "number" && d.date instanceof Date);

  const values = dataPoints.map((d) => d.value);
  const timestamps = dataPoints.map((d) => d.date.getTime());

  // Normalize x-axis to 0-based indices (days from first data point)
  const t0 = timestamps[0];
  const xDays = timestamps.map((t) => (t - t0) / (1000 * 60 * 60 * 24));

  // Linear regression
  const regression = linearRegression(xDays, values);

  // Moving average
  const maValues = movingAverage(values, input.movingAverageWindow || 3);

  // Overall statistics
  const stats = descriptiveStats(values);

  // Interpret the trend
  const slopePerMonth = regression.slope * 30; // approximate monthly change
  const slopePercent =
    stats.mean !== 0 ? ((slopePerMonth / stats.mean) * 100) : 0;

  let trendDirection: "increasing" | "decreasing" | "stable";
  if (Math.abs(slopePercent) < 0.5) {
    trendDirection = "stable";
  } else if (regression.slope > 0) {
    trendDirection = "increasing";
  } else {
    trendDirection = "decreasing";
  }

  const verdict =
    trendDirection === "stable"
      ? `${input.propertyName} is **stable** over the analyzed period (R² = ${regression.rSquared}, monthly change: ${slopePerMonth.toFixed(4)}).`
      : `${input.propertyName} is **${trendDirection}** over the analyzed period. ` +
        `Monthly change: ${slopePerMonth.toFixed(4)} (${slopePercent.toFixed(2)}% of mean). ` +
        `R² = ${regression.rSquared} (${regression.rSquared > 0.5 ? "strong" : "weak"} linear fit).`;

  return {
    property: input.propertyName,
    count: dataPoints.length,
    dateRange: {
      from: dataPoints[0].date.toISOString(),
      to: dataPoints[dataPoints.length - 1].date.toISOString(),
    },
    statistics: stats,
    regression: {
      slope: regression.slope,
      slopePerMonth,
      slopePercent: parseFloat(slopePercent.toFixed(2)),
      intercept: regression.intercept,
      rSquared: regression.rSquared,
    },
    trendDirection,
    verdict,
    chartData: dataPoints.map((d, i) => ({
      date: d.date.toISOString(),
      value: d.value,
      trendLine: regression.predictions[i],
      movingAverage: maValues[i],
    })),
    analysisMethod: "Linear regression with moving average",
    query: mongoFilter,
  };
}
