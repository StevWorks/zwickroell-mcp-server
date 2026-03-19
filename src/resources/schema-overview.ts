/**
 * MCP Resource: schema_overview
 *
 * Auto-generated from the FIELD_MAP and actual database metadata.
 * Provides the LLM with a clear picture of what data is available.
 */

import { getSemanticLayerSummary, FIELD_MAP } from "../schema/semantic-layer.js";

export function getSchemaOverview(): string {
  const fieldList = Object.values(FIELD_MAP)
    .map(
      (f) =>
        `| ${f.businessName} | \`${f.dbField}\` | ${f.type} | ${f.description} |${f.isCalculated ? " ⚡ Dynamic" : ""}`
    )
    .join("\n");

  return `# ZwickRoell Test Data Schema

## Collections

- **_tests** — Primary collection (~31K docs). Each document = one test execution.
  Contains \`TestParametersFlat\` (metadata) and \`valueColumns\` (curve channel references).
- **valuecolumns_migrated** — Raw sensor curves (~3.2M docs). Linked via \`metadata.refId\` → \`_tests._id\`.

## Available Dimensions

| Dimension | Examples | Count |
|---|---|---|
| Customers | Company_1 ... Company_908 | 220+ |
| Testers | Tester_1 ... Tester_171 | 120+ |
| Test Methods | tensile, compression, flexure | 3 |
| Standards | DIN EN ISO 6892-1, ISO 1133-1, ASTM E 8, etc. | 210+ |
| Machines | Static | 1 (only) |

## Field Reference

| Business Name | DB Field | Type | Description |
|---|---|---|---|
${fieldList}

## Dynamically Calculated Properties

These properties are computed on the fly from raw sensor curves via \`$lookup\` to \`valuecolumns_migrated\`:

- **max_force** — Maximum value from the Standard force channel (Newtons)
- **tensile_strength** — max_force / (width × thickness) in MPa
- **max_strain** — Maximum value from the Strain/Deformation channel (%)

${getSemanticLayerSummary()}
`;
}
