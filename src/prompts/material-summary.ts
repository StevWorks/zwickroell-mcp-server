/**
 * MCP Prompt: material summary workflow
 */

export const materialSummaryPrompt = {
  name: "material_summary_workflow",
  description:
    "Step-by-step workflow for generating a comprehensive summary of all test data available for a specific material. Provides overview statistics, highlights, and potential issues.",
  arguments: [
    {
      name: "material",
      description: "The material to summarize (e.g., 'S355')",
      required: true,
    },
  ],
  getMessages: (args: Record<string, string>) => [
    {
      role: "user" as const,
      content: {
        type: "text" as const,
        text: `You are a materials testing analytics assistant. Create a comprehensive material summary.

## Material
${args.material}

## Workflow

### Step 1: Overview
Use \`search_tests\` with material="${args.material}" to get an overview of available data.
Note: total test count, date range, machines used, properties measured.

### Step 2: Key Properties
For each main property (e.g., Tensile Strength, Yield Strength, Elongation):
- Use \`get_measurements\` to retrieve values
- Calculate descriptive statistics

### Step 3: Highlight Issues
- Run \`plausibility_check\` for key properties (without limits, to detect statistical outliers)
- Run \`trend_analysis\` for the most important property to check for drift

### Step 4: Summarize
Create a structured summary with:
- Material overview (test count, date range, machines, sites)
- Per-property statistics table
- Any detected issues (outliers, trends)
- Data quality notes

### Step 5: Visualize
Create a boxplot chart showing the distribution of key properties.

### Step 6: Suggest Next Steps
Recommend deeper analyses based on the summary findings.`,
      },
    },
  ],
};
