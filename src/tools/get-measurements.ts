/**
 * get_measurements — Retrieve measurement values for specific tests or filters.
 */

import { z } from "zod";
import { getCollection } from "../db/connection.js";
import { toMongoFilter, toDbField } from "../schema/semantic-layer.js";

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

  // Filter by property name
  const propertyField = toDbField("property");
  mongoFilter[propertyField] = input.propertyName;

  // Remove undefined values
  for (const key of Object.keys(mongoFilter)) {
    if (mongoFilter[key] === undefined) delete mongoFilter[key];
  }

  // Project only needed fields
  const valueField = toDbField("value");
  const unitField = toDbField("unit");
  const dateField = toDbField("testDate");
  const materialField = toDbField("material");
  const machineField = toDbField("machine");

  const projection: Record<string, number> = {
    [valueField]: 1,
    [unitField]: 1,
    [materialField]: 1,
    [machineField]: 1,
  };
  if (input.includeTime) {
    projection[dateField] = 1;
  }

  const results = await collection
    .find(mongoFilter)
    .project(projection)
    .limit(input.limit || 500)
    .toArray();

  // Extract numeric values
  const measurements = results.map((doc) => ({
    testId: String(doc._id),
    value: doc[valueField] as number,
    unit: doc[unitField] as string,
    material: doc[materialField] as string,
    machine: doc[machineField] as string,
    ...(input.includeTime ? { date: doc[dateField] } : {}),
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
