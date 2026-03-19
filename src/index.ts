/**
 * ZwickRoell MCP Analytics Server
 *
 * Main entry point. Creates an MCP server with tools and a schema resource
 * for material testing data analysis over MongoDB.
 *
 * Usage:
 *   npx tsx src/index.ts          (stdio transport for MCP hosts)
 */

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import dotenv from "dotenv";

// Load environment variables
dotenv.config();

// --- Import tools ---
import { searchTests, searchTestsSchema } from "./tools/search-tests.js";
import { getMeasurements, getMeasurementsSchema } from "./tools/get-measurements.js";
import { compareGroups, compareGroupsSchema } from "./tools/compare-groups.js";
import { trendAnalysis, trendAnalysisSchema } from "./tools/trend-analysis.js";
import { groupStatistics, groupStatisticsSchema } from "./tools/group-statistics.js";
import { healthcheck, healthcheckSchema } from "./tools/healthcheck.js";
import { queryDatabaseCustom, queryDatabaseCustomSchema } from "./tools/query-database-custom.js";
import { evaluateRequestIntent, evaluateIntentSchema } from "./tools/evaluate-intent.js";

// --- Import resources ---
import { getSchemaOverview } from "./resources/schema-overview.js";

// --- Import DB ---
import { disconnectFromMongoDB } from "./db/connection.js";

// ============================================================
// Create MCP Server
// ============================================================

const server = new McpServer({
  name: "zwickroell-analytics",
  version: "2.0.0",
});

// ============================================================
// Register Tools (7 total)
// ============================================================

server.tool(
  "search_tests",
  `MANDATORY FIRST STEP: Before using this tool to answer a user's question, you MUST first call the 'evaluate_request_intent' tool with the user's exact raw prompt to determine what length of answer they want.

Search and filter material test records from the _tests collection.

Filterable fields: material, customer, tester, testMethod (tensile|compression|flexure), standard, testDate, site, testSpeed.
Supports date ranges (dateFrom/dateTo as ISO strings). Can also retrieve specific tests by ID.
Returns test metadata including TestParametersFlat fields.

The database contains ~31K tests across 220+ customers, 120+ testers, 210+ standards.
Customer names are anonymized (Company_1 ... Company_908). Testers are Tester_1 ... Tester_171.`,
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
  "get_measurements",
  `MANDATORY FIRST STEP: Before using this tool to answer a user's question, you MUST first call the 'evaluate_request_intent' tool with the user's exact raw prompt to determine what length of answer they want.

Extract computed measurement values for a property across tests.

Supports dynamically calculated properties from raw sensor curves:
  - max_force: Maximum force (N) from the force curve
  - tensile_strength: Calculated as max_force / cross-section area (MPa)
  - max_strain: Maximum strain/deformation (%)
Also supports any TestParametersFlat field (e.g., testSpeed, thickness) as the property.

Optional: pass lowerLimit/upperLimit to get inline plausibility checking with compliance rate.
Returns arrays of values ready for statistical analysis.

CRITICAL LLM INSTRUCTION: When presenting the results of this tool to the user, you MUST generate an interactive visual dashboard using React and Recharts within a Claude Artifact. Do not simply output a markdown table.`,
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
  "compare_groups",
  `MANDATORY FIRST STEP: Before using this tool to answer a user's question, you MUST first call the 'evaluate_request_intent' tool with the user's exact raw prompt to determine what length of answer they want.

Compare two groups of test data statistically using Welch's t-test.

Use for cross-customer, cross-tester, cross-standard, or any two-group comparison.
NOTE: The dataset only has one machine type (Static), so cross-machine comparison is not available.

Each group is defined by a set of filters. Shared filters go in commonFilters.
Returns: descriptive statistics per group, t-statistic, p-value, significance verdict, and chart-ready data.

CRITICAL LLM INSTRUCTION: When presenting the results of this tool to the user, you MUST generate an interactive visual dashboard using React and Recharts within a Claude Artifact. Do not simply output a markdown table.`,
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
  `MANDATORY FIRST STEP: Before using this tool to answer a user's question, you MUST first call the 'evaluate_request_intent' tool with the user's exact raw prompt to determine what length of answer they want.

Analyze time-series trends in test data using linear regression and moving average.

Detects drift, degradation, or improvement over time for any measurable property.
Supports dynamically calculated properties (max_force, tensile_strength, max_strain).
Returns: slope, R², trend direction (increasing/decreasing/stable), and chart-ready time-series data.

CRITICAL LLM INSTRUCTION: When presenting the results of this tool to the user, you MUST generate an interactive visual dashboard using React and Recharts within a Claude Artifact. Do not simply output a markdown table.`,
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
  "group_statistics",
  `MANDATORY FIRST STEP: Before using this tool to answer a user's question, you MUST first call the 'evaluate_request_intent' tool with the user's exact raw prompt to determine what length of answer they want.

Aggregate a numeric metric by a group dimension.

Use for questions like:
  - "Average max_force per customer"
  - "Test count by standard"
  - "Average test speed per tester"
  - "List all distinct customers/testers/standards/testMethods"

Supports operations: avg, min, max, sum, count.
Supports dynamically calculated properties (max_force, tensile_strength, max_strain).

CRITICAL LLM INSTRUCTION: When presenting the results of this tool to the user, you MUST generate an interactive visual dashboard using React and Recharts within a Claude Artifact. Do not simply output a markdown table.`,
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

server.tool(
  "healthcheck",
  "Checking the server status and database connectivity.",
  healthcheckSchema.shape,
  async (params) => {
    try {
      const result = await healthcheck(params);
      return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }] };
    } catch (error) {
      if (error instanceof Error) {
        return {
          content: [{ type: "text", text: `Healthcheck failed: ${error.message}` }],
          isError: true,
        };
      }
      return { content: [{ type: "text", text: "Unknown error" }], isError: true };
    }
  }
);

server.tool(
  "query_database_custom",
  `MANDATORY FIRST STEP: Before using this tool to answer a user's question, you MUST first call the 'evaluate_request_intent' tool with the user's exact raw prompt to determine what length of answer they want.

Catch-all tool for custom analytical requests that cannot be answered by standard tools.
Executes a raw MongoDB aggregation pipeline against the _tests collection.

Use this ONLY if no other built-in standard request tool can easily answer the question (e.g., retrieving distinct values, complex group statistics beyond the norm).
The tool will automatically inform the user that a custom query was built on the fly.`,
  queryDatabaseCustomSchema.shape,
  async (params) => {
    try {
      const result = await queryDatabaseCustom(params);
      return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }] };
    } catch (error) {
      if (error instanceof Error) {
        return {
          content: [{ type: "text", text: `Custom query failed: ${error.message}` }],
          isError: true,
        };
      }
      return { content: [{ type: "text", text: "Unknown error" }], isError: true };
    }
  }
);

server.tool(
  "evaluate_request_intent",
  `Categorizes the expected length of the user's answer (Short, Medium, Long) and scores confidence.
Returns explicit instructions for how Claude should proceed natively. MUST be called before querying the database.`,
  evaluateIntentSchema.shape,
  async (params) => {
    try {
      const result = await evaluateRequestIntent(params);
      return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }] };
    } catch (error) {
      if (error instanceof Error) {
        return {
          content: [{ type: "text", text: `Intent Evaluation failed: ${error.message}` }],
          isError: true,
        };
      }
      return { content: [{ type: "text", text: "Unknown error" }], isError: true };
    }
  }
);

// ============================================================
// Register Resources (1 total)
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

// ============================================================
// Register Prompts (1 total)
// ============================================================

server.prompt(
  "dashboard_analysis",
  "Creates an interactive Recharts dashboard from test data.",
  {
    topic: z.string().describe("The topic or question to analyze and visualize (e.g. 'compare tensile strength of S355 vs S235')")
  },
  (params) => ({
    messages: [
      {
        role: "user",
        content: {
          type: "text",
          text: `Please analyze the following topic using your tools: ${params.topic}.
          
You are an expert Data Analyst and visualization specialist. You must retrieve the necessary data using the available MCP tools.

CRITICAL INSTRUCTION: When presenting your findings, you MUST create a visually appealing, interactive dashboard using React and Recharts inside a Claude Artifact.
Include bar charts, line charts, or scatter plots as appropriate to make the data highly visual and easy to understand.`
        }
      }
    ]
  })
);

// ============================================================
// Start Server
// ============================================================

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("🔬 ZwickRoell MCP Analytics Server v2.0 running (stdio transport)");
  console.error(`   Tools: 8`);
  console.error(`   Resources: 1`);
  console.error(`   Prompts: 1`);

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
