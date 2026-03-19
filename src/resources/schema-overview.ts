/**
 * MCP Resource: schema_overview
 */

import { getSemanticLayerSummary, FIELD_MAP } from "../schema/semantic-layer.js";

export function getSchemaOverview(): string {
  const intro = `# MongoDB Test Data Schema Overview

This resource describes the structure of the test data stored in MongoDB.
Use this information to understand which fields are available for filtering and analysis.

## Collections

- **tests** — Primary collection containing all material test records.
  Each document represents a single test measurement with metadata about the material,
  machine, site, tester, method, and the measured result.

`;

  const fieldList = Object.values(FIELD_MAP)
    .map(
      (f) =>
        `| ${f.businessName} | \`${f.dbField}\` | ${f.type} | ${f.description} |`
    )
    .join("\n");

  const table = `## Field Reference

| Business Name | DB Field | Type | Description |
|---|---|---|---|
${fieldList}

`;

  const semantic = getSemanticLayerSummary();

  return intro + table + "\n" + semantic;
}
