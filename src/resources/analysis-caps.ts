/**
 * MCP Resource: analysis_capabilities
 */

export function getAnalysisCapabilities(): string {
  return `# Analysis Capabilities

The MCP server provides the following analysis capabilities. Use the appropriate tool for each type of question.

## Available Analysis Tools

### 1. search_tests
**Purpose:** Find and filter test records.
**Use when:** The user wants to find specific tests, see what data is available, or explore the database.
**Example:** "Show me all tensile tests for material S355 done in Munich"

### 2. get_test_metadata
**Purpose:** Retrieve full details for specific test IDs.
**Use when:** You have test IDs and need complete information about those tests.

### 3. get_measurements
**Purpose:** Retrieve measurement values for analysis.
**Use when:** You need raw numeric values for a specific property, possibly with time information.
**Example:** "Get all tensile strength values for machine Z005 over the last year"

### 4. compare_groups
**Purpose:** Statistical comparison of two groups.
**Analysis method:** Welch's t-test + descriptive statistics.
**Use when:** The user asks whether two groups (machines, sites, time periods, materials) produce different results.
**Example:** "Do machines Z005 and Z020 give different tensile strength results?"
**Output:** Mean, std, t-statistic, p-value, significance verdict, chart data.

### 5. trend_analysis
**Purpose:** Detect drift or trends over time.
**Analysis method:** Linear regression + moving average.
**Use when:** The user asks about changes over time, drift, degradation, or improvement.
**Example:** "Is elongation at break decreasing over the last 6 months?"
**Output:** Slope, R², trend direction, time-series chart data.

### 6. plausibility_check
**Purpose:** Validate values against tolerance limits.
**Analysis method:** Limit comparison + IQR outlier detection.
**Use when:** The user asks if values are within spec, within tolerance, or plausible.
**Example:** "Are all recent tensile test results within 450–550 MPa?"
**Output:** Pass/fail counts, compliance rate, outlier details.

### 7. generate_chart
**Purpose:** Create chart-ready Vega-Lite JSON specs.
**Supported chart types:** bar, line, scatter, boxplot, area.
**Use when:** Any analysis result should be visualized.

### 8. explain_analysis
**Purpose:** Generate a human-friendly Markdown explanation of any analysis result.
**Use when:** After any analysis, to present results clearly.

### 9. suggest_follow_ups
**Purpose:** Recommend relevant next questions.
**Use when:** After any analysis, to guide the user to deeper insights.

### 10. group_statistics
**Purpose:** Aggregate a numeric metric by a group dimension.
**Use when:** The user asks for grouped averages/sums/counts like "average testing speed per user" or "average max force per machine".
**Example:** "Give me the average testing speed per user"
**Output:** Group-wise values with sample sizes.

### 11. list_machines
**Purpose:** Return machine inventory with counts.
**Use when:** The user asks which machines exist in the dataset.
**Example:** "Which machines do we have at ZwickRoell?"

## Recommended Workflow

For any analysis question, follow this pipeline:

1. **Understand** the question → identify the analysis type
2. **Filter** → use search_tests or get_measurements to retrieve relevant data
3. **Analyze** → use the appropriate analysis tool (compare_groups, trend_analysis, plausibility_check)
4. **Visualize** → use generate_chart to create a chart
5. **Explain** → use explain_analysis to produce a clear summary
6. **Suggest** → use suggest_follow_ups to recommend next steps
`;
}
