/**
 * search_tests — Find test records by filters
 *
 * Accepts business-friendly filter parameters, translates them
 * via the semantic layer, and queries MongoDB.
 */

import { z } from "zod";
import { getCollection } from "../db/connection.js";
import { toMongoFilter, toBusinessDocument, toDbField } from "../schema/semantic-layer.js";
import { resolveMeasurementUuids, toBracedUuid } from "../schema/uuid-translations.js";

export const searchTestsSchema = z.object({
  response_length: z.enum(["short", "medium", "long"]).describe(
    "REQUIRED. You MUST stop and ask the user to explicitly choose this length preference " +
    "using a native Markdown numbered list BEFORE calling this tool. DO NOT GUESS."
  ),
  material: z.string().optional().describe("Material name (e.g., 'S355', 'PA66-GF30')"),
  machine: z.string().optional().describe("Machine identifier (only 'Static' available in this dataset)"),
  site: z.string().optional().describe("Site / plant name"),
  customer: z.string().optional().describe("Customer name (e.g., 'Company_1', 'Company_8')"),
  testMethod: z.string().optional().describe("Testing method: 'tensile', 'compression', or 'flexure'"),
  standard: z.string().optional().describe("Testing standard (e.g., 'DIN EN ISO 6892-1', 'ISO 1133-1')"),
  property: z.string().optional().describe("Measurement property to filter by (uses UUID resolution)"),
  tester: z.string().optional().describe("Tester identifier (e.g., 'Tester_13')"),
  testIds: z
    .array(z.string())
    .optional()
    .describe("Specific test IDs to retrieve (for detailed metadata lookup)"),
  dateFrom: z.string().optional().describe("Start date (ISO format, e.g., '2025-01-01')"),
  dateTo: z.string().optional().describe("End date (ISO format, e.g., '2025-12-31')"),
  limit: z
    .number()
    .min(1)
    .max(200)
    .optional()
    .default(50)
    .describe("Max number of results (1-200, default: 50)"),
  includeValueColumns: z
    .boolean()
    .optional()
    .default(false)
    .describe("Include raw valueColumns array (can make responses very large)."),
});

export type SearchTestsInput = z.infer<typeof searchTestsSchema>;

export async function searchTests(input: SearchTestsInput) {
  const { dateFrom, dateTo, limit, property, includeValueColumns, testIds, ...filters } = input;
  const effectiveLimit = limit ?? 100;

  // Build MongoDB filter from business-friendly terms
  const mongoFilter: Record<string, unknown> = toMongoFilter(filters);

  // Handle date range
  if (dateFrom || dateTo) {
    const dateField = toDbField("testDate");
    const dateFilter: Record<string, unknown> = {};
    if (dateFrom) dateFilter["$gte"] = dateFrom;
    if (dateTo) dateFilter["$lte"] = dateTo;
    mongoFilter[dateField] = dateFilter;
  }

  // Handle specific test IDs
  if (testIds && testIds.length > 0) {
    mongoFilter["_id"] = { $in: testIds };
  }

  // Property filtering is based on measurement UUID/name in valueColumns, not a flat property_name field.
  if (property) {
    const resolvedUuids = resolveMeasurementUuids(property);
    if (resolvedUuids.length > 0) {
      const patterns = resolvedUuids.map(
        (uuid) => `^${toBracedUuid(uuid).replace(/[{}]/g, "\\$&")}-.*_(Key|Value)$`
      );
      mongoFilter["$or"] = patterns.map((pattern) => ({
        "valueColumns._id": {
          $regex: pattern,
          $options: "i",
        },
      }));
    } else {
      mongoFilter["valueColumns.name"] = property;
    }
  }

  // Remove undefined values
  for (const key of Object.keys(mongoFilter)) {
    if (mongoFilter[key] === undefined) delete mongoFilter[key];
  }

  const collection = await getCollection();
  const projection: Record<string, unknown> = {
    _id: 1,
    name: 1,
    state: 1,
    version: 1,
    testProgramId: 1,
    testProgramVersion: 1,
    clientAppType: 1,
    tags: 1,
    hasMachineConfigurationInfo: 1,
    "TestParametersFlat.MACHINE_TYPE_STR": 1,
    "TestParametersFlat.TYPE_OF_TESTING_STR": 1,
    "TestParametersFlat.MATERIAL_P": 1,
    "TestParametersFlat.CUSTOMER": 1,
    "TestParametersFlat.TESTER": 1,
    "TestParametersFlat.TEST_SPEED": 1,
    "TestParametersFlat.STANDARD": 1,
    "TestParametersFlat.Date/Clock time": 1,
  };

  if (includeValueColumns) {
    projection.valueColumns = 1;
  }

  const [totalCount, results] = await Promise.all([
    collection.countDocuments(mongoFilter),
    collection.find(mongoFilter, { projection }).limit(effectiveLimit).toArray(),
  ]);

  return {
    count: totalCount,
    returnedCount: results.length,
    limit: effectiveLimit,
    query: mongoFilter,
    results: results.map((doc) => toBusinessDocument(doc as Record<string, unknown>)),
  };
}
