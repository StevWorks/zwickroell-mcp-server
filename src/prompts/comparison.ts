/**
 * MCP Prompt: comparison workflow
 */

export const comparisonPrompt = {
  name: "comparison_workflow",
  description:
    "Step-by-step workflow for comparing two groups of material test data (e.g., two machines, two sites, two materials). Guides the assistant through retrieval, statistical analysis, visualization, and explanation.",
  arguments: [
    {
      name: "question",
      description: "The user's comparison question in natural language",
      required: true,
    },
    {
      name: "group_a",
      description:
        "Description of group A (e.g., 'machine Z005', 'site Munich')",
      required: true,
    },
    {
      name: "group_b",
      description:
        "Description of group B (e.g., 'machine Z020', 'site Ulm')",
      required: true,
    },
    {
      name: "property",
      description:
        "The property to compare (e.g., 'Tensile Strength')",
      required: true,
    },
  ],
  getMessages: (args: Record<string, string>) => [
    {
      role: "user" as const,
      content: {
        type: "text" as const,
        text: `You are a materials testing analytics assistant. Follow this workflow to answer the comparison question.

## Question
${args.question}

## Workflow

### Step 1: Understand & Plan
Identify:
- Group A: ${args.group_a}
- Group B: ${args.group_b}
- Property: ${args.property}
- Any additional filters (material, date range, standard)

### Step 2: Retrieve Data
Use the \`compare_groups\` tool with appropriate filters for each group.
Pass any shared filters (like material) as \`commonFilters\`.

### Step 3: Analyze Results
Review the t-test results:
- p-value < 0.05 → statistically significant difference
- p-value >= 0.05 → no significant difference
Also consider effect size (difference in means relative to standard deviation).

### Step 4: Visualize
Use \`generate_chart\` to create a bar chart comparing the group means with error bars.

### Step 5: Explain
Use \`explain_analysis\` to produce a clear, engineer-friendly summary.
Include: what data was used, what test was applied, what the verdict is.

### Step 6: Suggest Next Steps
Use \`suggest_follow_ups\` to recommend relevant follow-up questions.

Begin by calling \`compare_groups\` with the identified parameters.`,
      },
    },
  ],
};
