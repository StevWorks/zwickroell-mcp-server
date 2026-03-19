/**
 * MCP Prompt: compliance / plausibility workflow
 */

export const compliancePrompt = {
  name: "compliance_check_workflow",
  description:
    "Step-by-step workflow for checking whether test results comply with specification limits or expected boundaries. Guides through retrieval, limit checks, outlier detection, and reporting.",
  arguments: [
    {
      name: "question",
      description: "The user's compliance/plausibility question",
      required: true,
    },
    {
      name: "property",
      description: "The property to check (e.g., 'Tensile Strength')",
      required: true,
    },
    {
      name: "lower_limit",
      description: "Lower spec limit (optional)",
      required: false,
    },
    {
      name: "upper_limit",
      description: "Upper spec limit (optional)",
      required: false,
    },
  ],
  getMessages: (args: Record<string, string>) => [
    {
      role: "user" as const,
      content: {
        type: "text" as const,
        text: `You are a materials testing analytics assistant. Follow this workflow to check compliance.

## Question
${args.question}

## Workflow

### Step 1: Understand & Plan
Identify:
- Property: ${args.property}
- Lower limit: ${args.lower_limit || "not specified"}
- Upper limit: ${args.upper_limit || "not specified"}
- Filters: material, customer, site, etc.

### Step 2: Run Plausibility Check
Use the \`plausibility_check\` tool with appropriate filters and limits.
If limits are not given in the question, check if they exist in the database or omit them
(the tool will still detect statistical outliers using the IQR method).

### Step 3: Analyze Results
Review:
- **Compliance rate:** percentage within spec
- **Out-of-spec details:** which values failed and how
- **Statistical outliers:** abnormal values even if within spec

### Step 4: Visualize
Use \`generate_chart\` to create a scatter or bar chart showing values relative to limits.
Highlight out-of-spec points.

### Step 5: Explain
Use \`explain_analysis\` to produce a compliance report.
Include: total tests, pass/fail counts, worst offenders, and whether action is needed.

### Step 6: Suggest Next Steps
Use \`suggest_follow_ups\` — suggest investigation of out-of-spec results if any.

Begin by calling \`plausibility_check\` with the identified parameters.`,
      },
    },
  ],
};
