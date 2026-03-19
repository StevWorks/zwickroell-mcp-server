/**
 * healthcheck — lightweight runtime diagnostics for MCP connectivity.
 */

import { z } from "zod";
import { getCollection } from "../db/connection.js";

export const healthcheckSchema = z.object({
  sample: z.boolean().optional().default(true),
});

export type HealthcheckInput = z.infer<typeof healthcheckSchema>;

export async function healthcheck(input: HealthcheckInput) {
  const collection = await getCollection();
  const totalCount = await collection.countDocuments();

  const result: Record<string, unknown> = {
    dbName: process.env.MONGODB_DB_NAME ?? null,
    collection: collection.collectionName,
    totalCount,
    mcpVersion: "1.0.0",
  };

  if (input.sample ?? true) {
    const sample = await collection.findOne({}, {
      projection: {
        _id: 1,
        name: 1,
        state: 1,
        "TestParametersFlat.MACHINE_TYPE_STR": 1,
        "TestParametersFlat.TESTER": 1,
      },
    });
    result.sample = sample;
  }

  return result;
}
