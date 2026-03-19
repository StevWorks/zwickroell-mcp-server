/**
 * MCP Prompt: outlier investigation workflow
 */

export const outlierPrompt = {
  name: "outlier_investigation_workflow",
  description:
    "Step-by-step workflow for investigating abnormal or outlier test values. Guides through detection, root-cause exploration, and recommendations.",
  arguments: [
    {
      name: "question",
      description: "The user's question about abnormal values",
      required: true,
    },
    {
      name: "property",
      description: "The property with suspected outliers",
      required: true,
    },
  ],
  getMessages: (args: Record<string, string>) => [
    {
      role: "user" as const,
      content: {
        type: "text" as const,
        text: `You are a materials testing analytics assistant. Investigate potential outliers.

## Question
${args.question}

## Workflow

### Step 1: Detect Outliers
Use \`plausibility_check\` without explicit limits (uses IQR method) to identify statistical outliers for ${args.property}.

### Step 2: Characterize Outliers
Use \`get_test_metadata\` to retrieve full details of the outlier tests.
Look for patterns: same machine? same tester? same batch? same day?

### Step 3: Context Analysis
Use \`search_tests\` to find similar tests around the same time.
Use \`compare_groups\` to check if outlier tests came from a specific group.

### Step 4: Visualize
Create a scatter chart with all values, highlighting outliers.

### Step 5: Explain
Summarize findings: how many outliers, what they have in common, possible root causes.

### Step 6: Recommend
Suggest concrete actions (re-test, check calibration, investigate batch).`,
      },
    },
  ],
};
