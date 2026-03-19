/**
 * list_machines — Return machine inventory from test data.
 */

import { z } from "zod";
import { getCollection } from "../db/connection.js";
import { toMongoFilter, toDbField } from "../schema/semantic-layer.js";

export const listMachinesSchema = z.object({
  filters: z
    .record(z.unknown())
    .optional()
    .describe("Optional filters, e.g. { site: 'Munich', testMethod: 'tensile' }"),
  limit: z.number().min(1).max(200).optional().default(100),
});

export type ListMachinesInput = z.infer<typeof listMachinesSchema>;

export async function listMachines(input: ListMachinesInput) {
  const collection = await getCollection();
  const machineField = toDbField("machine");

  const baseFilter = toMongoFilter((input.filters ?? {}) as Record<string, unknown>);

  const pipeline: Record<string, unknown>[] = [
    {
      $match: {
        ...baseFilter,
        [machineField]: { $ne: null, $nin: [""] },
      },
    },
    {
      $group: {
        _id: `$${machineField}`,
        count: { $sum: 1 },
      },
    },
    { $project: { _id: 0, machine: "$_id", count: 1 } },
    { $sort: { count: -1 } },
    { $limit: input.limit ?? 100 },
  ];

  const machines = await collection.aggregate(pipeline).toArray();

  return {
    count: machines.length,
    query: baseFilter,
    machines,
  };
}
