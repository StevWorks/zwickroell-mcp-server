/**
 * group_statistics — Aggregate a numeric field by a group dimension.
 *
 * Useful for questions like:
 * - "Average testing speed per user"
 * - "Average max force per machine"
 */

import { z } from "zod";
import { getCollection } from "../db/connection.js";
import { buildDynamicResultPipeline, toDbField, toMongoFilter } from "../schema/semantic-layer.js";

export const groupStatisticsSchema = z.object({
  response_length: z.enum(["short", "medium", "long"]).describe(
    "REQUIRED. You MUST stop and ask the user to explicitly choose this length preference " +
    "using a native Markdown numbered list BEFORE calling this tool. DO NOT GUESS."
  ),
  filters: z
    .record(z.unknown())
    .optional()
    .describe("Optional business filters (e.g., { material: 'S355' })"),
  groupBy: z
    .string()
    .describe("Field to group by (e.g., 'tester', 'machine', 'site')"),
  valueField: z
    .string()
    .describe("Numeric field/property to aggregate (e.g., 'testSpeed', 'max_force')"),
  operation: z
    .enum(["avg", "min", "max", "sum", "count"])
    .optional()
    .default("avg")
    .describe("Aggregation operation (default: avg)"),
  limit: z.number().optional().default(50).describe("Max groups returned (default: 50)"),
});

export type GroupStatisticsInput = z.infer<typeof groupStatisticsSchema>;

export async function groupStatistics(input: GroupStatisticsInput) {
  const collection = await getCollection();
  const groupByField = toDbField(input.groupBy);
  const valueField = toDbField(input.valueField);
  const operation = input.operation ?? "avg";
  const limit = input.limit ?? 50;

  const mongoFilter = toMongoFilter((input.filters ?? {}) as Record<string, unknown>);
  const dynamicStages = buildDynamicResultPipeline(input.valueField);

  const pipeline: Record<string, unknown>[] = [
    { $match: mongoFilter },
    ...dynamicStages,
    { $match: { [groupByField]: { $ne: null } } },
  ];

  if (operation !== "count") {
    pipeline.push({
      $match: {
        [valueField]: { $ne: null, $type: "number" },
      },
    });
  }

  const groupStage: Record<string, unknown> = {
    _id: `$${groupByField}`,
    sampleSize: { $sum: 1 },
  };

  if (operation === "avg") {
    groupStage.value = { $avg: `$${valueField}` };
  } else if (operation === "min") {
    groupStage.value = { $min: `$${valueField}` };
  } else if (operation === "max") {
    groupStage.value = { $max: `$${valueField}` };
  } else if (operation === "sum") {
    groupStage.value = { $sum: `$${valueField}` };
  } else {
    groupStage.value = { $sum: 1 };
  }

  pipeline.push(
    { $group: groupStage },
    { $project: { _id: 0, group: "$_id", value: 1, sampleSize: 1 } },
    { $sort: { value: -1 } },
    { $limit: limit }
  );

  const groups = await collection.aggregate(pipeline).toArray();

  return {
    operation,
    groupBy: input.groupBy,
    valueField: input.valueField,
    count: groups.length,
    query: mongoFilter,
    groups,
  };
}
