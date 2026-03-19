/**
 * get_measurements — Retrieve measurement values for specific tests or filters.
 */

import { z } from "zod";
import { getCollection } from "../db/connection.js";
import { toMongoFilter, toDbField, buildDynamicResultPipeline } from "../schema/semantic-layer.js";

export const getMeasurementsSchema = z.object({
  filters: z
    .record(z.unknown())
    .optional()
    .describe(
      "Business-friendly filters (e.g., { material: 'S355', machine: 'Z005' })"
    ),
  testIds: z
    .array(z.string())
    .optional()
    .describe("Specific test IDs to get measurements for"),
  propertyName: z
    .string()
    .describe("The property to retrieve (e.g., 'Tensile Strength')"),
  includeTime: z
    .boolean()
    .optional()
    .default(false)
    .describe("Whether to include timestamp information"),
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
  const machineField = toDbField("machine");

  const projection: Record<string, unknown> = {
    testId: "$_id",
    value: `$${dbField}`,
    material: `$${materialField}`,
    machine: `$${machineField}`,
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
    unit: "N/A", // Units are context-dependent in this struct
    material: doc.material as string,
    machine: doc.machine as string,
    ...(input.includeTime ? { date: doc.date } : {}),
  }));

  const values = measurements.map((m) => m.value).filter((v) => typeof v === "number");

  return {
    count: measurements.length,
    property: input.propertyName,
    query: mongoFilter,
    measurements,
    values,
  };
}
