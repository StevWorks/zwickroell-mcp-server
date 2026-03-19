/**
 * get_test_metadata — Retrieve full metadata for specific test IDs.
 */

import { z } from "zod";
import { ObjectId } from "mongodb";
import { getCollection } from "../db/connection.js";
import { toBusinessDocument } from "../schema/semantic-layer.js";

export const getTestMetadataSchema = z.object({
  testIds: z
    .array(z.string())
    .min(1)
    .max(50)
    .describe("Array of test IDs to retrieve metadata for (max 50)"),
});

export type GetTestMetadataInput = z.infer<typeof getTestMetadataSchema>;

export async function getTestMetadata(input: GetTestMetadataInput) {
  const collection = await getCollection();

  // Convert to ObjectId where possible
  const objectIds: ObjectId[] = [];
  for (const id of input.testIds) {
    try {
      objectIds.push(new ObjectId(id));
    } catch {
      // If not a valid ObjectId format, try as ObjectId anyway
      // (this will skip truly invalid IDs)
    }
  }

  const results = await collection
    .find({ _id: { $in: objectIds } as any })
    .toArray();


  return {
    count: results.length,
    requested: input.testIds.length,
    results: results.map((doc) => toBusinessDocument(doc as Record<string, unknown>)),
  };
}
