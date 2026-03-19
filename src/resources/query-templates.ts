/**
 * MCP Resource: query_templates
 */

export function getQueryTemplates(): string {
  return `# MongoDB Query Templates

Common query patterns for materials test data. The MCP server's semantic layer translates
business-friendly filter names to actual MongoDB field names automatically.

## 1. Find tests by material and machine

\`\`\`json
{
  "material": "S355",
  "machine": "Z005"
}
\`\`\`

## 2. Find tests in a date range

\`\`\`json
{
  "material": "S355",
  "dateFrom": "2025-01-01",
  "dateTo": "2025-06-30"
}
\`\`\`

## 3. Compare two machines (inputs to compare_groups)

\`\`\`json
{
  "groupAFilters": { "machine": "Z005" },
  "groupBFilters": { "machine": "Z020" },
  "propertyName": "Tensile Strength",
  "commonFilters": { "material": "S355" }
}
\`\`\`

## 4. Trend analysis for a site

\`\`\`json
{
  "filters": { "site": "Munich" },
  "propertyName": "Elongation at Break",
  "dateFrom": "2024-06-01",
  "dateTo": "2025-06-01",
  "timeGranularity": "month"
}
\`\`\`

## 5. Plausibility check with limits

\`\`\`json
{
  "filters": { "customer": "Bosch", "material": "S355" },
  "propertyName": "Tensile Strength",
  "lowerLimit": 450,
  "upperLimit": 550
}
\`\`\`

## 6. Get measurements for charting

\`\`\`json
{
  "filters": { "material": "S355", "machine": "Z005" },
  "propertyName": "Tensile Strength",
  "includeTime": true,
  "limit": 200
}
\`\`\`

## 7. Average testing speed per user (inputs to group_statistics)

\`\`\`json
{
  "groupBy": "tester",
  "valueField": "testing speed",
  "operation": "avg",
  "limit": 25
}
\`\`\`

## 8. Machine inventory (inputs to list_machines)

\`\`\`json
{
  "filters": { "testMethod": "tensile" },
  "limit": 100
}
\`\`\`

## Tips for Query Construction

- Use **business-friendly names** (material, machine, site, customer, property, testMethod, standard, tester) — the server translates them automatically.
- **Date ranges** use ISO format strings (YYYY-MM-DD).
- The server automatically adds a **$limit** if none is specified to prevent unbounded queries.
- \`search_tests\` returns a lightweight projection by default. Only set \`includeValueColumns=true\` if you explicitly need raw curves metadata.
- **Case sensitivity:** Property names and material names are case-sensitive. Use the exact values from the database.
`;
}
