/**
 * search_tests — Find test records by filters
 *
 * Accepts business-friendly filter parameters, translates them
 * via the semantic layer, and queries MongoDB.
 */

import { z } from "zod";
import { getCollection } from "../db/connection.js";
import { toMongoFilter, toBusinessDocument, toDbField } from "../schema/semantic-layer.js";

export const searchTestsSchema = z.object({
  material: z.string().optional().describe("Material name (e.g., 'S355', 'PA66-GF30')"),
  machine: z.string().optional().describe("Machine identifier (e.g., 'Z005', 'Z020')"),
  site: z.string().optional().describe("Site / plant name (e.g., 'Munich', 'Ulm')"),
  customer: z.string().optional().describe("Customer name (e.g., 'Bosch', 'BMW')"),
  testMethod: z.string().optional().describe("Testing method (e.g., 'Tensile', 'Compression')"),
  standard: z.string().optional().describe("Testing standard (e.g., 'ISO 6892-1')"),
  property: z.string().optional().describe("Measured property (e.g., 'Tensile Strength')"),
  tester: z.string().optional().describe("Name of the tester"),
  dateFrom: z.string().optional().describe("Start date (ISO format, e.g., '2025-01-01')"),
  dateTo: z.string().optional().describe("End date (ISO format, e.g., '2025-12-31')"),
  limit: z.number().optional().default(100).describe("Max number of results (default: 100)"),
});

export type SearchTestsInput = z.infer<typeof searchTestsSchema>;

export async function searchTests(input: SearchTestsInput) {
  const { dateFrom, dateTo, limit, ...filters } = input;

  // Build MongoDB filter from business-friendly terms
  const mongoFilter: Record<string, unknown> = toMongoFilter(filters);

  // Handle date range
  if (dateFrom || dateTo) {
    const dateField = toDbField("testDate");
    const dateFilter: Record<string, unknown> = {};
    if (dateFrom) dateFilter["$gte"] = new Date(dateFrom);
    if (dateTo) dateFilter["$lte"] = new Date(dateTo);
    mongoFilter[dateField] = dateFilter;
  }

  // Remove undefined values
  for (const key of Object.keys(mongoFilter)) {
    if (mongoFilter[key] === undefined) delete mongoFilter[key];
  }

  const collection = await getCollection();
  const results = await collection
    .find(mongoFilter)
    .limit(limit || 100)
    .toArray();

  return {
    count: results.length,
    query: mongoFilter,
    results: results.map((doc) => toBusinessDocument(doc as Record<string, unknown>)),
  };
}
