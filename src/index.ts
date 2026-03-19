/**
 * ZwickRoell MCP Analytics Server
 *
 * Main entry point. Creates an MCP server with all tools, resources, and prompts
 * for material testing data analysis over MongoDB.
 *
 * Usage:
 *   npx tsx src/index.ts          (stdio transport for MCP hosts)
 */

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import dotenv from "dotenv";

// Load environment variables
dotenv.config();

// --- Import tools ---
import { searchTests, searchTestsSchema } from "./tools/search-tests.js";
import { getTestMetadata, getTestMetadataSchema } from "./tools/get-test-metadata.js";
import { getMeasurements, getMeasurementsSchema } from "./tools/get-measurements.js";
import { compareGroups, compareGroupsSchema } from "./tools/compare-groups.js";
import { trendAnalysis, trendAnalysisSchema } from "./tools/trend-analysis.js";
import { plausibilityCheck, plausibilityCheckSchema } from "./tools/plausibility-check.js";
import { generateChart, generateChartSchema } from "./tools/generate-chart.js";
import { explainAnalysis, explainAnalysisSchema } from "./tools/explain-analysis.js";
import { suggestFollowUps, suggestFollowUpsSchema } from "./tools/suggest-follow-ups.js";
import { groupStatistics, groupStatisticsSchema } from "./tools/group-statistics.js";
import { listMachines, listMachinesSchema } from "./tools/list-machines.js";
import { healthcheck, healthcheckSchema } from "./tools/healthcheck.js";

// --- Import resources ---
import { getSchemaOverview } from "./resources/schema-overview.js";
import { getDomainDictionary } from "./resources/domain-dictionary.js";
import { getAnalysisCapabilities } from "./resources/analysis-caps.js";
import { getQueryTemplates } from "./resources/query-templates.js";

// --- Import prompts ---
import { comparisonPrompt } from "./prompts/comparison.js";
import { trendPrompt } from "./prompts/trend.js";
import { compliancePrompt } from "./prompts/compliance.js";
import { outlierPrompt } from "./prompts/outlier.js";
import { materialSummaryPrompt } from "./prompts/material-summary.js";

// --- Import DB ---
import { disconnectFromMongoDB } from "./db/connection.js";

// ============================================================
// Create MCP Server
// ============================================================

const server = new McpServer({
  name: "zwickroell-analytics",
  version: "1.0.0",
});

// ============================================================
// Register Tools
// ============================================================

server.tool(
  "search_tests",
  "Search and filter material test records. Returns matching tests based on business-friendly filters like material, machine, site, customer, date range, etc.",
  searchTestsSchema.shape,
  async (params) => {
    try {
      const result = await searchTests(params);
      return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }] };
    } catch (error) {
      return {
        content: [{ type: "text", text: `Error: ${error instanceof Error ? error.message : String(error)}` }],
        isError: true,
      };
    }
  }
);

server.tool(
  "get_test_metadata",
  "Retrieve full metadata for specific test records by their IDs.",
  getTestMetadataSchema.shape,
  async (params) => {
    try {
      const result = await getTestMetadata(params);
      return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }] };
    } catch (error) {
      return {
        content: [{ type: "text", text: `Error: ${error instanceof Error ? error.message : String(error)}` }],
        isError: true,
      };
    }
  }
);

server.tool(
  "get_measurements",
  "Retrieve measurement values for a specific property, with optional filters and time information. Returns numeric values ready for analysis.",
  getMeasurementsSchema.shape,
  async (params) => {
    try {
      const result = await getMeasurements(params);
      return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }] };
    } catch (error) {
      return {
        content: [{ type: "text", text: `Error: ${error instanceof Error ? error.message : String(error)}` }],
        isError: true,
      };
    }
  }
);

server.tool(
  "list_machines",
  "List available testing machines with document counts. Best tool for inventory-style questions like 'Which machines do we have?'.",
  listMachinesSchema.shape,
  async (params) => {
    try {
      const result = await listMachines(params);
      return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }] };
    } catch (error) {
      return {
        content: [{ type: "text", text: `Error: ${error instanceof Error ? error.message : String(error)}` }],
        isError: true,
      };
    }
  }
);

server.tool(
  "healthcheck",
  "Return runtime diagnostics: active DB, collection, total document count, and sample document.",
  healthcheckSchema.shape,
  async (params) => {
    try {
      const result = await healthcheck(params);
      return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }] };
    } catch (error) {
      return {
        content: [{ type: "text", text: `Error: ${error instanceof Error ? error.message : String(error)}` }],
        isError: true,
      };
    }
  }
);

server.tool(
  "compare_groups",
  "Compare two groups of test data statistically using Welch's t-test. Use for cross-machine, cross-site, or any two-group comparison. Returns descriptive statistics, t-test results, significance verdict, and chart-ready data.",
  compareGroupsSchema.shape,
  async (params) => {
    try {
      const result = await compareGroups(params);
      return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }] };
    } catch (error) {
      return {
        content: [{ type: "text", text: `Error: ${error instanceof Error ? error.message : String(error)}` }],
        isError: true,
      };
    }
  }
);

server.tool(
  "trend_analysis",
  "Analyze time-series trends in test data using linear regression and moving average. Detects drift, degradation, or improvement over time. Returns slope, R², trend direction, and chart-ready time-series data.",
  trendAnalysisSchema.shape,
  async (params) => {
    try {
      const result = await trendAnalysis(params);
      return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }] };
    } catch (error) {
      return {
        content: [{ type: "text", text: `Error: ${error instanceof Error ? error.message : String(error)}` }],
        isError: true,
      };
    }
  }
);

server.tool(
  "plausibility_check",
  "Check if measurement values fall within specification limits or detect statistical outliers. Returns compliance rate, out-of-spec details, and IQR-based outlier analysis.",
  plausibilityCheckSchema.shape,
  async (params) => {
    try {
      const result = await plausibilityCheck(params);
      return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }] };
    } catch (error) {
      return {
        content: [{ type: "text", text: `Error: ${error instanceof Error ? error.message : String(error)}` }],
        isError: true,
      };
    }
  }
);

server.tool(
  "generate_chart",
  "Generate a Vega-Lite chart specification from data. Supports bar, line, scatter, boxplot, and area charts. Returns a JSON spec that can be rendered by any Vega-Lite compatible frontend.",
  generateChartSchema.shape,
  async (params) => {
    try {
      const result = generateChart(params);
      return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }] };
    } catch (error) {
      return {
        content: [{ type: "text", text: `Error: ${error instanceof Error ? error.message : String(error)}` }],
        isError: true,
      };
    }
  }
);

server.tool(
  "explain_analysis",
  "Generate a human-friendly Markdown explanation of analysis results. Pass the output from compare_groups, trend_analysis, or plausibility_check. Returns a clear summary with tables, verdict, query used, and assumptions.",
  explainAnalysisSchema.shape,
  async (params) => {
    try {
      const result = explainAnalysis(params);
      return { content: [{ type: "text", text: result }] };
    } catch (error) {
      return {
        content: [{ type: "text", text: `Error: ${error instanceof Error ? error.message : String(error)}` }],
        isError: true,
      };
    }
  }
);

server.tool(
  "suggest_follow_ups",
  "Suggest relevant follow-up questions based on the analysis that was just performed. Helps guide the user to deeper insights.",
  suggestFollowUpsSchema.shape,
  async (params) => {
    try {
      const result = suggestFollowUps(params);
      return {
        content: [
          {
            type: "text",
            text: `## Suggested Follow-Up Questions\n\n${result.map((q, i) => `${i + 1}. ${q}`).join("\n")}`,
          },
        ],
      };
    } catch (error) {
      return {
        content: [{ type: "text", text: `Error: ${error instanceof Error ? error.message : String(error)}` }],
        isError: true,
      };
    }
  }
);

server.tool(
  "group_statistics",
  "Aggregate a numeric metric by a group dimension. Use for queries like 'average testing speed per user', 'average max force per machine', or 'sum by site'.",
  groupStatisticsSchema.shape,
  async (params) => {
    try {
      const result = await groupStatistics(params);
      return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }] };
    } catch (error) {
      return {
        content: [{ type: "text", text: `Error: ${error instanceof Error ? error.message : String(error)}` }],
        isError: true,
      };
    }
  }
);

// ============================================================
// Register Resources
// ============================================================

server.resource(
  "schema_overview",
  "schema://overview",
  { description: "Overview of the MongoDB test data schema, including field mappings between business names and database fields." },
  async () => ({
    contents: [
      {
        uri: "schema://overview",
        mimeType: "text/markdown",
        text: getSchemaOverview(),
      },
    ],
  })
);

server.resource(
  "domain_dictionary",
  "schema://domain-dictionary",
  { description: "Dictionary of materials testing domain concepts, properties, and analysis methods." },
  async () => ({
    contents: [
      {
        uri: "schema://domain-dictionary",
        mimeType: "text/markdown",
        text: getDomainDictionary(),
      },
    ],
  })
);

server.resource(
  "analysis_capabilities",
  "schema://analysis-capabilities",
  { description: "Complete list of available analysis tools and recommended workflows." },
  async () => ({
    contents: [
      {
        uri: "schema://analysis-capabilities",
        mimeType: "text/markdown",
        text: getAnalysisCapabilities(),
      },
    ],
  })
);

server.resource(
  "query_templates",
  "schema://query-templates",
  { description: "Reusable MongoDB query patterns and examples for common analysis scenarios." },
  async () => ({
    contents: [
      {
        uri: "schema://query-templates",
        mimeType: "text/markdown",
        text: getQueryTemplates(),
      },
    ],
  })
);

// ============================================================
// Register Prompts
// ============================================================

server.prompt(
  comparisonPrompt.name,
  comparisonPrompt.description,
  { question: z.string(), group_a: z.string(), group_b: z.string(), property: z.string() },
  (args: Record<string, string>) => ({ messages: comparisonPrompt.getMessages(args) })
);

server.prompt(
  trendPrompt.name,
  trendPrompt.description,
  { question: z.string(), property: z.string(), time_period: z.string().optional() },
  (args: Record<string, string | undefined>) => ({ messages: trendPrompt.getMessages(args as Record<string, string>) })
);

server.prompt(
  compliancePrompt.name,
  compliancePrompt.description,
  { question: z.string(), property: z.string(), lower_limit: z.string().optional(), upper_limit: z.string().optional() },
  (args: Record<string, string | undefined>) => ({ messages: compliancePrompt.getMessages(args as Record<string, string>) })
);

server.prompt(
  outlierPrompt.name,
  outlierPrompt.description,
  { question: z.string(), property: z.string() },
  (args: Record<string, string>) => ({ messages: outlierPrompt.getMessages(args) })
);

server.prompt(
  materialSummaryPrompt.name,
  materialSummaryPrompt.description,
  { material: z.string() },
  (args: Record<string, string>) => ({ messages: materialSummaryPrompt.getMessages(args) })
);

// ============================================================
// Start Server
// ============================================================

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("🔬 ZwickRoell MCP Analytics Server running (stdio transport)");
  console.error(`   Tools: ${12}`);
  console.error(`   Resources: ${4}`);
  console.error(`   Prompts: ${5}`);

  // Graceful shutdown
  process.on("SIGINT", async () => {
    console.error("\n🛑 Shutting down...");
    await disconnectFromMongoDB();
    process.exit(0);
  });

  process.on("SIGTERM", async () => {
    await disconnectFromMongoDB();
    process.exit(0);
  });
}

main().catch((error) => {
  console.error("❌ Failed to start MCP server:", error);
  process.exit(1);
});
