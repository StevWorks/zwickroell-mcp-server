/**
 * explain_analysis — Generate human-friendly explanations of analysis results.
 *
 * Takes the structured output from any analysis tool and produces a clear,
 * engineer-friendly Markdown explanation.
 */

import { z } from "zod";

export const explainAnalysisSchema = z.object({
  analysisType: z
    .enum(["comparison", "trend", "plausibility", "summary"])
    .describe("Type of analysis to explain"),
  analysisResult: z
    .record(z.unknown())
    .describe("The full result object from the analysis tool"),
  context: z
    .string()
    .optional()
    .describe("Additional context about the original question"),
});

export type ExplainAnalysisInput = z.infer<typeof explainAnalysisSchema>;

export function explainAnalysis(input: ExplainAnalysisInput): string {
  const { analysisType, analysisResult, context } = input;
  const result = analysisResult as Record<string, unknown>;

  let explanation = "";

  if (context) {
    explanation += `## Original Question\n${context}\n\n`;
  }

  explanation += `## Analysis Summary\n\n`;

  switch (analysisType) {
    case "comparison":
      explanation += explainComparison(result);
      break;
    case "trend":
      explanation += explainTrend(result);
      break;
    case "plausibility":
      explanation += explainPlausibility(result);
      break;
    case "summary":
      explanation += explainSummary(result);
      break;
  }

  // Add query transparency
  if (result["query"] || result["queryInfo"]) {
    explanation += `\n## Data Retrieval\n\n`;
    explanation += `**MongoDB query used:**\n\`\`\`json\n${JSON.stringify(result["query"] || result["queryInfo"], null, 2)}\n\`\`\`\n\n`;
  }

  if (result["analysisMethod"]) {
    explanation += `**Analysis method:** ${result["analysisMethod"]}\n\n`;
  }

  // Assumptions & limitations
  explanation += `\n## Assumptions & Limitations\n\n`;
  explanation += `- Results are based on the data currently in the database.\n`;
  explanation += `- Statistical tests assume approximate normality for large samples.\n`;
  explanation += `- Date filters are inclusive on both ends.\n`;

  return explanation;
}

function explainComparison(result: Record<string, unknown>): string {
  const groupA = result["groupA"] as Record<string, unknown> | undefined;
  const groupB = result["groupB"] as Record<string, unknown> | undefined;
  const tTest = result["tTest"] as Record<string, unknown> | undefined;
  const verdict = result["verdict"] as string | undefined;

  let text = `**Property:** ${result["property"]}\n\n`;

  if (groupA && groupB) {
    const statsA = groupA["statistics"] as Record<string, unknown>;
    const statsB = groupB["statistics"] as Record<string, unknown>;

    text += `| Metric | Group A | Group B |\n|---|---|---|\n`;
    text += `| Sample size | ${statsA["count"]} | ${statsB["count"]} |\n`;
    text += `| Mean | ${(statsA["mean"] as number)?.toFixed(2)} | ${(statsB["mean"] as number)?.toFixed(2)} |\n`;
    text += `| Std. Dev. | ${(statsA["std"] as number)?.toFixed(2)} | ${(statsB["std"] as number)?.toFixed(2)} |\n`;
    text += `| Min | ${(statsA["min"] as number)?.toFixed(2)} | ${(statsB["min"] as number)?.toFixed(2)} |\n`;
    text += `| Max | ${(statsA["max"] as number)?.toFixed(2)} | ${(statsB["max"] as number)?.toFixed(2)} |\n\n`;
  }

  if (tTest) {
    text += `**t-statistic:** ${tTest["tStatistic"]}  \n`;
    text += `**p-value:** ${tTest["pValue"]}  \n`;
    text += `**Degrees of freedom:** ${tTest["degreesOfFreedom"]}  \n\n`;
  }

  if (verdict) {
    text += `### Verdict\n${verdict}\n`;
  }

  return text;
}

function explainTrend(result: Record<string, unknown>): string {
  const regression = result["regression"] as Record<string, unknown> | undefined;
  const verdict = result["verdict"] as string | undefined;

  let text = `**Property:** ${result["property"]}  \n`;
  text += `**Data points:** ${result["count"]}  \n`;

  if (result["dateRange"]) {
    const range = result["dateRange"] as Record<string, string>;
    text += `**Period:** ${range["from"]?.substring(0, 10)} to ${range["to"]?.substring(0, 10)}  \n\n`;
  }

  if (regression) {
    text += `| Metric | Value |\n|---|---|\n`;
    text += `| Slope (per day) | ${regression["slope"]} |\n`;
    text += `| Monthly change | ${(regression["slopePerMonth"] as number)?.toFixed(4)} |\n`;
    text += `| Monthly change (%) | ${regression["slopePercent"]}% |\n`;
    text += `| R² | ${regression["rSquared"]} |\n\n`;
  }

  if (verdict) {
    text += `### Verdict\n${verdict}\n`;
  }

  return text;
}

function explainPlausibility(result: Record<string, unknown>): string {
  const compliance = result["compliance"] as Record<string, unknown> | undefined;
  const limits = result["limits"] as Record<string, unknown> | undefined;
  const verdict = result["verdict"] as string | undefined;

  let text = `**Property:** ${result["property"]}  \n`;
  text += `**Total measurements:** ${result["count"]}  \n`;

  if (limits) {
    text += `**Limits:** [${limits["lower"] ?? "−∞"}, ${limits["upper"] ?? "+∞"}]  \n\n`;
  }

  if (compliance) {
    text += `| Status | Count |\n|---|---|\n`;
    text += `| Within limits | ${compliance["withinLimits"]} |\n`;
    text += `| Below lower limit | ${compliance["belowLower"]} |\n`;
    text += `| Above upper limit | ${compliance["aboveUpper"]} |\n`;
    text += `| **Compliance rate** | **${compliance["complianceRate"]}%** |\n\n`;
  }

  if (verdict) {
    text += `### Verdict\n${verdict}\n`;
  }

  return text;
}

function explainSummary(result: Record<string, unknown>): string {
  const stats = result["statistics"] as Record<string, unknown> | undefined;
  let text = `**Property:** ${result["property"]}\n\n`;

  if (stats) {
    text += `| Metric | Value |\n|---|---|\n`;
    text += `| Count | ${stats["count"]} |\n`;
    text += `| Mean | ${(stats["mean"] as number)?.toFixed(2)} |\n`;
    text += `| Median | ${(stats["median"] as number)?.toFixed(2)} |\n`;
    text += `| Std. Dev. | ${(stats["std"] as number)?.toFixed(2)} |\n`;
    text += `| Min | ${(stats["min"] as number)?.toFixed(2)} |\n`;
    text += `| Max | ${(stats["max"] as number)?.toFixed(2)} |\n\n`;
  }

  return text;
}
