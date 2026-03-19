/**
 * compare_groups — Statistical comparison of two groups of test data.
 *
 * Uses Welch's t-test to determine if there is a statistically significant
 * difference between the two groups.
 */

import { z } from "zod";
import { getCollection } from "../db/connection.js";
import { toMongoFilter, toDbField, buildDynamicResultPipeline } from "../schema/semantic-layer.js";
import { descriptiveStats, welchTTest } from "../utils/statistics.js";

export const compareGroupsSchema = z.object({
  response_length: z.enum(["short", "medium", "long"]).describe(
    "REQUIRED. You MUST stop and ask the user to explicitly choose this length preference " +
    "using a native Markdown numbered list BEFORE calling this tool. DO NOT GUESS."
  ),
  groupAFilters: z
    .record(z.unknown())
    .describe(
      "Filters for group A (e.g., { machine: 'Z005' })"
    ),
  groupBFilters: z
    .record(z.unknown())
    .describe(
      "Filters for group B (e.g., { machine: 'Z020' })"
    ),
  propertyName: z
    .string()
    .describe("The property to compare (e.g., 'Tensile Strength')"),
  commonFilters: z
    .record(z.unknown())
    .optional()
    .describe(
      "Filters applied to both groups (e.g., { material: 'S355' })"
    ),
  significanceLevel: z
    .number()
    .optional()
    .default(0.05)
    .describe("Significance level for the t-test (default: 0.05)"),
});

export type CompareGroupsInput = z.infer<typeof compareGroupsSchema>;

async function fetchGroupValues(
  filters: Record<string, unknown>,
  commonFilters: Record<string, unknown>,
  propertyName: string
): Promise<number[]> {
  const collection = await getCollection();
  const dbField = toDbField(propertyName);
  const dynamicStages = buildDynamicResultPipeline(propertyName);

  const mongoFilter = {
    ...toMongoFilter(commonFilters),
    ...toMongoFilter(filters),
  };

  // Remove undefined values
  for (const key of Object.keys(mongoFilter)) {
    if (mongoFilter[key] === undefined) delete mongoFilter[key];
  }

  const pipeline: any[] = [
    { $match: mongoFilter },
    ...dynamicStages,
    { $match: { [dbField]: { $ne: null, $type: "number" } } },
    { $project: { _id: 0, value: `$${dbField}` } },
    { $limit: 5000 }
  ];

  const results = await collection.aggregate(pipeline).toArray();

  return results
    .map((doc) => doc.value as number)
    .filter((v) => typeof v === "number" && !isNaN(v));
}

export async function compareGroups(input: CompareGroupsInput) {
  const commonFilters = (input.commonFilters || {}) as Record<string, unknown>;

  const [valuesA, valuesB] = await Promise.all([
    fetchGroupValues(
      input.groupAFilters as Record<string, unknown>,
      commonFilters,
      input.propertyName
    ),
    fetchGroupValues(
      input.groupBFilters as Record<string, unknown>,
      commonFilters,
      input.propertyName
    ),
  ]);

  const statsA = descriptiveStats(valuesA);
  const statsB = descriptiveStats(valuesB);
  const tTest = welchTTest(valuesA, valuesB);

  const alpha = input.significanceLevel || 0.05;
  const significant = tTest.pValue < alpha;

  const verdict = significant
    ? `The difference is **statistically significant** (p = ${tTest.pValue}). The groups likely come from different distributions.`
    : `The difference is **not statistically significant** (p = ${tTest.pValue}). There is no strong evidence that the groups differ.`;

  return {
    property: input.propertyName,
    groupA: {
      filters: input.groupAFilters,
      statistics: statsA,
      sampleSize: valuesA.length,
    },
    groupB: {
      filters: input.groupBFilters,
      statistics: statsB,
      sampleSize: valuesB.length,
    },
    tTest: {
      ...tTest,
      significanceLevel: alpha,
      significant,
    },
    verdict,
    chartData: {
      groups: [
        {
          name: `Group A (${JSON.stringify(input.groupAFilters)})`,
          mean: statsA.mean,
          std: statsA.std,
          count: statsA.count,
          min: statsA.min,
          max: statsA.max,
        },
        {
          name: `Group B (${JSON.stringify(input.groupBFilters)})`,
          mean: statsB.mean,
          std: statsB.std,
          count: statsB.count,
          min: statsB.min,
          max: statsB.max,
        },
      ],
    },
    analysisMethod: "Welch's two-sample t-test",
    queryInfo: {
      groupAQuery: toMongoFilter({ ...commonFilters, ...input.groupAFilters as Record<string, unknown> }),
      groupBQuery: toMongoFilter({ ...commonFilters, ...input.groupBFilters as Record<string, unknown> }),
    },
  };
}
