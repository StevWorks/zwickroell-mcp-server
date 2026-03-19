/**
 * MCP Prompt: trend analysis workflow
 */

export const trendPrompt = {
  name: "trend_analysis_workflow",
  description:
    "Step-by-step workflow for detecting trends and drift in material test data over time. Guides through retrieval, linear regression analysis, visualization, and interpretation.",
  arguments: [
    {
      name: "question",
      description: "The user's trend question in natural language",
      required: true,
    },
    {
      name: "property",
      description: "The property to analyze (e.g., 'Elongation at Break')",
      required: true,
    },
    {
      name: "time_period",
      description: "Time period to analyze (e.g., 'last 6 months', '2024')",
      required: false,
    },
  ],
  getMessages: (args: Record<string, string>) => [
    {
      role: "user" as const,
      content: {
        type: "text" as const,
        text: `You are a materials testing analytics assistant. Follow this workflow to answer the trend question.

## Question
${args.question}

## Workflow

### Step 1: Understand & Plan
Identify:
- Property: ${args.property}
- Time period: ${args.time_period || "not specified — use last 12 months"}
- Filters: material, site, machine, etc.

### Step 2: Run Trend Analysis
Use the \`trend_analysis\` tool with:
- Appropriate filters from the question
- The property name
- Date range (convert "last 6 months" to ISO dates)
- Time granularity (month is default, use week for shorter periods)

### Step 3: Interpret Results
Evaluate:
- **Trend direction:** increasing, decreasing, or stable
- **R² value:** > 0.5 suggests a real trend; < 0.5 suggests noise
- **Slope magnitude:** Is the change practically significant (not just statistically)?
- **Monthly change %:** Is this meaningful for the application?

### Step 4: Visualize
Use \`generate_chart\` to create a line chart with:
- Raw data points
- Trend line (from regression predictions)
- Moving average overlay

### Step 5: Explain
Use \`explain_analysis\` to summarize findings.
Highlight whether the trend is actionable or within normal variation.

### Step 6: Suggest Next Steps
Use \`suggest_follow_ups\` to recommend deeper investigation.

Begin by calling \`trend_analysis\` with the identified parameters.`,
      },
    },
  ],
};
