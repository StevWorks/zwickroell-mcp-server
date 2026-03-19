/**
 * suggest_follow_ups — Recommend relevant next questions based on analysis context.
 */

import { z } from "zod";

export const suggestFollowUpsSchema = z.object({
  analysisType: z
    .enum(["comparison", "trend", "plausibility", "summary", "general"])
    .describe("Type of analysis that was just performed"),
  property: z.string().optional().describe("The property that was analyzed"),
  filters: z
    .record(z.unknown())
    .optional()
    .describe("The filters used in the analysis"),
  verdict: z.string().optional().describe("The verdict from the analysis"),
  significant: z.boolean().optional().describe("Whether the result was statistically significant"),
});

export type SuggestFollowUpsInput = z.infer<typeof suggestFollowUpsSchema>;

export function suggestFollowUps(input: SuggestFollowUpsInput): string[] {
  const suggestions: string[] = [];
  const prop = input.property || "this property";

  switch (input.analysisType) {
    case "comparison":
      suggestions.push(
        `What is the trend of ${prop} over the last 12 months for each group?`,
        `Are there specific time periods where the groups diverged?`,
        `What other properties differ between these groups?`
      );
      if (input.significant) {
        suggestions.push(
          `What could be causing the difference? Check machine calibration logs.`,
          `Compare results with a third machine for reference.`
        );
      } else {
        suggestions.push(
          `Run the same comparison for a different property.`,
          `Increase the sample size by expanding the date range.`
        );
      }
      break;

    case "trend":
      suggestions.push(
        `What is the trend for other properties from the same tests?`,
        `Are there specific machines driving this trend?`,
        `When did the trend start? Try narrowing the date range.`
      );
      if (input.verdict?.includes("decreasing") || input.verdict?.includes("increasing")) {
        suggestions.push(
          `Check if machine calibration or material batch changed during this period.`,
          `Are the values still within the specification limits?`
        );
      }
      break;

    case "plausibility":
      suggestions.push(
        `Show a time chart of the out-of-spec values.`,
        `Which machines produced the out-of-spec results?`,
        `Are the out-of-spec results clustered in a specific time period?`
      );
      if (input.verdict?.includes("out of specification")) {
        suggestions.push(
          `Which specific batches or specimens are affected?`,
          `Has the rate of non-compliance changed over time?`
        );
      }
      break;

    case "summary":
      suggestions.push(
        `Compare ${prop} across different machines.`,
        `Is ${prop} trending over time?`,
        `Are values of ${prop} within specification limits?`
      );
      break;

    default:
      suggestions.push(
        `What materials have been tested most frequently?`,
        `Show a trend analysis for the most common property.`,
        `Compare results between different sites.`
      );
      break;
  }

  return suggestions.slice(0, 5);
}
