/**
 * get_measurements — Retrieve measurement values for specific tests or filters.
 *
 * Supports dynamically calculated properties (max_force, tensile_strength, max_strain)
 * via the semantic layer's aggregation pipeline.
 *
 * Optionally performs inline plausibility checking when lowerLimit/upperLimit are provided.
 */

import { z } from "zod";
import { getCollection } from "../db/connection.js";
import { toMongoFilter, toDbField, buildDynamicResultPipeline } from "../schema/semantic-layer.js";
import { descriptiveStats, detectOutliers } from "../utils/statistics.js";

export const getMeasurementsSchema = z.object({
  response_length: z.enum(["short", "medium", "long"]).describe(
    "REQUIRED. You MUST stop and ask the user to explicitly choose this length preference " +
    "using a native Markdown numbered list BEFORE calling this tool. DO NOT GUESS."
  ),
  filters: z
    .record(z.unknown())
    .optional()
    .describe(
      "Business-friendly filters (e.g., { customer: 'Company_1', testMethod: 'tensile' })"
    ),
  testIds: z
    .array(z.string())
    .optional()
    .describe("Specific test IDs to get measurements for"),
  propertyName: z
    .string()
    .describe("The property to retrieve (e.g., 'max_force', 'tensile_strength', 'max_strain', 'testSpeed')"),
  includeTime: z
    .boolean()
    .optional()
    .default(false)
    .describe("Whether to include timestamp information"),
  lowerLimit: z
    .number()
    .optional()
    .describe("Lower spec limit for plausibility check (e.g., 100)"),
  upperLimit: z
    .number()
    .optional()
    .describe("Upper spec limit for plausibility check (e.g., 5000)"),
  limit: z.number().optional().default(500).describe("Max results (default: 500)"),
});

export type GetMeasurementsInput = z.infer<typeof getMeasurementsSchema>;

export async function getMeasurements(input: GetMeasurementsInput) {
  const collection = await getCollection();

  let mongoFilter: Record<string, unknown> = {};

  // Apply business filters via semantic layer
  if (input.filters) {
    mongoFilter = toMongoFilter(input.filters as Record<string, unknown>);
  }

  // Apply test ID filter
  if (input.testIds && input.testIds.length > 0) {
    const { ObjectId } = await import("mongodb");
    const ids = input.testIds.map((id) => {
      try {
        return new ObjectId(id);
      } catch {
        return id;
      }
    });
    mongoFilter["_id"] = { $in: ids };
  }

  const dbField = toDbField(input.propertyName);
  const dynamicStages = buildDynamicResultPipeline(input.propertyName);

  // Remove undefined values
  for (const key of Object.keys(mongoFilter)) {
    if (mongoFilter[key] === undefined) delete mongoFilter[key];
  }

  // Project only needed fields
  const dateField = toDbField("testDate");
  const materialField = toDbField("material");
  const customerField = toDbField("customer");

  const projection: Record<string, unknown> = {
    testId: "$_id",
    value: `$${dbField}`,
    material: `$${materialField}`,
    customer: `$${customerField}`,
  };
  if (input.includeTime) {
    projection.date = `$${dateField}`;
  }

  const pipeline: any[] = [
    { $match: mongoFilter },
    ...dynamicStages,
    { $match: { [dbField]: { $ne: null } } },
    { $project: projection },
    { $limit: input.limit || 500 }
  ];

  const results = await collection.aggregate(pipeline).toArray();

  // Extract numeric values
  const measurements = results.map((doc) => ({
    testId: String(doc.testId),
    value: doc.value as number,
    material: doc.material as string,
    customer: doc.customer as string,
    ...(input.includeTime ? { date: doc.date } : {}),
  }));

  const values = measurements.map((m) => m.value).filter((v) => typeof v === "number" && !isNaN(v));

  // Build response
  const response: Record<string, unknown> = {
    count: measurements.length,
    property: input.propertyName,
    query: mongoFilter,
    measurements,
    values,
  };

  // Inline plausibility check if limits are provided
  if (values.length > 0 && (input.lowerLimit !== undefined || input.upperLimit !== undefined)) {
    const stats = descriptiveStats(values);
    const outliers = detectOutliers(values);

    let withinLimits = 0;
    let belowLower = 0;
    let aboveUpper = 0;
    const outOfSpecDetails: { index: number; value: number; violation: string }[] = [];

    values.forEach((v, i) => {
      if (input.lowerLimit !== undefined && v < input.lowerLimit) {
        belowLower++;
        outOfSpecDetails.push({ index: i, value: v, violation: `Below ${input.lowerLimit}` });
      } else if (input.upperLimit !== undefined && v > input.upperLimit) {
        aboveUpper++;
        outOfSpecDetails.push({ index: i, value: v, violation: `Above ${input.upperLimit}` });
      } else {
        withinLimits++;
      }
    });

    const complianceRate = parseFloat(((withinLimits / values.length) * 100).toFixed(2));
    const totalOutOfSpec = belowLower + aboveUpper;

    response.plausibility = {
      limits: { lower: input.lowerLimit ?? null, upper: input.upperLimit ?? null },
      statistics: stats,
      compliance: { withinLimits, belowLower, aboveUpper, complianceRate },
      statisticalOutliers: {
        count: outliers.outlierIndices.length,
        iqrLowerBound: outliers.lowerBound,
        iqrUpperBound: outliers.upperBound,
      },
      outOfSpecSample: outOfSpecDetails.slice(0, 10),
      verdict: totalOutOfSpec === 0
        ? `✅ All ${values.length} values within spec [${input.lowerLimit ?? "−∞"}, ${input.upperLimit ?? "+∞"}]. Compliance: 100%.`
        : `⚠️ ${totalOutOfSpec}/${values.length} out of spec. Below: ${belowLower}, Above: ${aboveUpper}. Compliance: ${complianceRate}%.`,
    };
  }

  // Always include basic stats when we have values
  if (values.length > 0 && !response.plausibility) {
    response.statistics = descriptiveStats(values);
  }

  return response;
}
