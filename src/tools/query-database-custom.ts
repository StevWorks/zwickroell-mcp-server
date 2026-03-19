import { z } from "zod";
import { getCollection } from "../db/connection.js";

export const queryDatabaseCustomSchema = z.object({
  pipeline: z
    .array(z.record(z.string(), z.unknown()))
    .describe("A complete MongoDB aggregation pipeline array (e.g., [{ $match: ... }, { $group: ... }]) to execute against the _tests collection."),
});

export type QueryDatabaseCustomInput = z.infer<typeof queryDatabaseCustomSchema>;

export async function queryDatabaseCustom(input: QueryDatabaseCustomInput) {
  const collection = await getCollection(); // Connects to the primary _tests collection
  const maxTimeMS = 60000; // Let's give it up to 60 seconds

  // Execute the pipeline
  let results;
  try {
    results = await collection
      .aggregate(input.pipeline, { allowDiskUse: true, maxTimeMS })
      .toArray();
  } catch (error: any) {
    return {
      message: `❌ Failed to execute custom query.\nError: ${error.message}\nPipeline:\n${JSON.stringify(input.pipeline, null, 2)}`,
      status: "error"
    };
  }

  // Prepend the required status message so the LLM/User knows this was a fallback
  const statusMessage = `⚠️ Status: This is not a built-in standard request yet but is being worked on by building a custom query.

Executed Pipeline:
${JSON.stringify(input.pipeline, null, 2)}

Results returned: ${results.length}

---`;

  return {
    _meta: {
      notice: statusMessage,
    },
    results,
  };
}
