/**
 * plausibility_check — Validate measurements against tolerance limits.
 *
 * Checks whether values fall within specified upper/lower boundaries
 * and identifies outliers.
 */

import { z } from "zod";
import { getCollection } from "../db/connection.js";
import { toMongoFilter, toDbField, buildDynamicResultPipeline } from "../schema/semantic-layer.js";
import { descriptiveStats, detectOutliers } from "../utils/statistics.js";

export const plausibilityCheckSchema = z.object({
  filters: z
    .record(z.unknown())
    .describe("Filters to select tests (e.g., { customer: 'Bosch', material: 'S355' })"),
  propertyName: z
    .string()
    .describe("The property to check (e.g., 'Tensile Strength')"),
  lowerLimit: z
    .number()
    .optional()
    .describe("Lower specification limit (e.g., 450 MPa)"),
  upperLimit: z
    .number()
    .optional()
    .describe("Upper specification limit (e.g., 550 MPa)"),
  dateFrom: z.string().optional().describe("Start date (ISO format)"),
  dateTo: z.string().optional().describe("End date (ISO format)"),
});

export type PlausibilityCheckInput = z.infer<typeof plausibilityCheckSchema>;

export async function plausibilityCheck(input: PlausibilityCheckInput) {
  const collection = await getCollection();

  const dbField = toDbField(input.propertyName);
  const dateField = toDbField("testDate");
  const dynamicStages = buildDynamicResultPipeline(input.propertyName);

  const mongoFilter: Record<string, unknown> = {
    ...toMongoFilter(input.filters as Record<string, unknown>),
  };

  if (input.dateFrom || input.dateTo) {
    const dateFilter: Record<string, unknown> = {};
    if (input.dateFrom) dateFilter["$gte"] = new Date(input.dateFrom);
    if (input.dateTo) dateFilter["$lte"] = new Date(input.dateTo);
    mongoFilter[dateField] = dateFilter;
  }

  for (const key of Object.keys(mongoFilter)) {
    if (mongoFilter[key] === undefined) delete mongoFilter[key];
  }

  const pipeline: any[] = [
    { $match: mongoFilter },
    ...dynamicStages,
    { $match: { [dbField]: { $ne: null, $type: "number" } } },
    { $project: { _id: 1, value: `$${dbField}`, date: `$${dateField}` } },
    { $limit: 5000 }
  ];

  const results = await collection.aggregate(pipeline).toArray();

  const values = results
    .map((doc) => doc.value as number)
    .filter((v) => typeof v === "number" && !isNaN(v));

  if (values.length === 0) {
    return {
      property: input.propertyName,
      count: 0,
      verdict: "No data found matching the specified filters.",
      query: mongoFilter,
    };
  }

  const stats = descriptiveStats(values);
  const iqrOutliers = detectOutliers(values);

  // Check against user-defined limits
  let withinLimits = 0;
  let belowLower = 0;
  let aboveUpper = 0;
  const outOfSpecDetails: { index: number; value: number; violation: string }[] = [];

  values.forEach((v, i) => {
    if (input.lowerLimit !== undefined && v < input.lowerLimit) {
      belowLower++;
      outOfSpecDetails.push({
        index: i,
        value: v,
        violation: `Below lower limit (${input.lowerLimit})`,
      });
    } else if (input.upperLimit !== undefined && v > input.upperLimit) {
      aboveUpper++;
      outOfSpecDetails.push({
        index: i,
        value: v,
        violation: `Above upper limit (${input.upperLimit})`,
      });
    } else {
      withinLimits++;
    }
  });

  const totalOutOfSpec = belowLower + aboveUpper;
  const complianceRate =
    values.length > 0
      ? parseFloat(((withinLimits / values.length) * 100).toFixed(2))
      : 100;

  let verdict: string;
  if (input.lowerLimit === undefined && input.upperLimit === undefined) {
    verdict =
      iqrOutliers.outlierIndices.length === 0
        ? `All ${values.length} measurements appear plausible (no statistical outliers detected via IQR method).`
        : `${iqrOutliers.outlierIndices.length} statistical outlier(s) detected out of ${values.length} measurements (IQR method, bounds: [${iqrOutliers.lowerBound}, ${iqrOutliers.upperBound}]).`;
  } else {
    verdict =
      totalOutOfSpec === 0
        ? `✅ All ${values.length} measurements are **within specification** (${input.lowerLimit ?? "−∞"} to ${input.upperLimit ?? "+∞"}). Compliance rate: 100%.`
        : `⚠️ **${totalOutOfSpec} out of ${values.length}** measurements are **out of specification**. ` +
          `Below lower limit: ${belowLower}. Above upper limit: ${aboveUpper}. ` +
          `Compliance rate: ${complianceRate}%.`;
  }

  return {
    property: input.propertyName,
    count: values.length,
    limits: {
      lower: input.lowerLimit ?? null,
      upper: input.upperLimit ?? null,
    },
    statistics: stats,
    compliance: {
      withinLimits,
      belowLower,
      aboveUpper,
      complianceRate,
    },
    statisticalOutliers: {
      count: iqrOutliers.outlierIndices.length,
      iqrLowerBound: iqrOutliers.lowerBound,
      iqrUpperBound: iqrOutliers.upperBound,
      indices: iqrOutliers.outlierIndices.slice(0, 20),
    },
    outOfSpecDetails: outOfSpecDetails.slice(0, 20),
    verdict,
    analysisMethod: "Specification limit check + IQR outlier detection",
    query: mongoFilter,
  };
}
