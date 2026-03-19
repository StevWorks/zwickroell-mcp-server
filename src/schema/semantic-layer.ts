/**
 * Semantic Layer: Maps raw MongoDB field names to business-friendly concepts.
 *
 * The LLM and users interact with business terms (e.g., "material", "machine").
 * This layer translates between those terms and the actual DB field names.
 *
 * Update the FIELD_MAP below once you know your actual MongoDB schema.
 */

export interface FieldMapping {
  /** The business-friendly name used by the LLM / user */
  businessName: string;
  /** The raw MongoDB field path */
  dbField: string;
  /** Human description for LLM context */
  description: string;
  /** Data type hint */
  type: "string" | "number" | "date" | "boolean" | "array" | "object";
  /** Example values for LLM context */
  examples?: string[];
}

/**
 * Core field mapping. Keys are canonical business names, values describe the DB mapping.
 * -------------------------------------------------------------------------------------
 * ⚠️  UPDATE THESE to match your actual MongoDB document structure.
 *     Run `pnpm discover` to inspect the real schema.
 */
export const FIELD_MAP: Record<string, FieldMapping> = {
  material: {
    businessName: "material",
    dbField: "material_name",
    description: "The material being tested (e.g., steel S355, aluminum 6061)",
    type: "string",
    examples: ["S355", "S235", "Al 6061", "PA66-GF30"],
  },
  machine: {
    businessName: "machine",
    dbField: "machine_id",
    description:
      "The testing machine identifier (e.g., Z005, Z020, Z100)",
    type: "string",
    examples: ["Z005", "Z020", "Z100"],
  },
  site: {
    businessName: "site",
    dbField: "site_name",
    description: "The plant / lab location where the test was performed",
    type: "string",
    examples: ["Munich", "Ulm", "Shanghai"],
  },
  customer: {
    businessName: "customer",
    dbField: "customer_name",
    description: "Customer for whom the test was performed",
    type: "string",
    examples: ["Bosch", "BMW", "Continental"],
  },
  testMethod: {
    businessName: "testMethod",
    dbField: "test_method",
    description:
      "Testing method / standard (e.g., tensile test, compression test)",
    type: "string",
    examples: ["Tensile", "Compression", "Bending", "Hardness"],
  },
  standard: {
    businessName: "standard",
    dbField: "test_standard",
    description:
      "Testing standard reference (e.g., ISO 6892-1, ASTM E8)",
    type: "string",
    examples: ["ISO 6892-1", "ASTM E8", "DIN EN 10002"],
  },
  property: {
    businessName: "property",
    dbField: "property_name",
    description:
      "The measured property (e.g., tensile strength, elongation at break, yield strength)",
    type: "string",
    examples: [
      "Tensile Strength",
      "Yield Strength",
      "Elongation at Break",
      "Hardness",
    ],
  },
  value: {
    businessName: "value",
    dbField: "result_value",
    description: "The numeric measurement result value",
    type: "number",
  },
  unit: {
    businessName: "unit",
    dbField: "result_unit",
    description: "Unit of the measurement (e.g., MPa, %, HRC)",
    type: "string",
    examples: ["MPa", "%", "HRC", "N/mm²"],
  },
  testDate: {
    businessName: "testDate",
    dbField: "test_date",
    description: "Date when the test was performed",
    type: "date",
  },
  tester: {
    businessName: "tester",
    dbField: "tester_name",
    description: "Name of the person who performed the test",
    type: "string",
  },
  testId: {
    businessName: "testId",
    dbField: "_id",
    description: "Unique identifier for the test record",
    type: "string",
  },
  batchId: {
    businessName: "batchId",
    dbField: "batch_id",
    description: "Batch or lot identifier",
    type: "string",
  },
  specimenId: {
    businessName: "specimenId",
    dbField: "specimen_id",
    description: "Specimen / sample identifier within a test",
    type: "string",
  },
  lowerLimit: {
    businessName: "lowerLimit",
    dbField: "lower_limit",
    description: "Lower tolerance / specification limit",
    type: "number",
  },
  upperLimit: {
    businessName: "upperLimit",
    dbField: "upper_limit",
    description: "Upper tolerance / specification limit",
    type: "number",
  },
};

/**
 * Convert a business-name filter object to a MongoDB filter using the semantic layer.
 * e.g. { material: "S355", machine: "Z005" } → { "material_name": "S355", "machine_id": "Z005" }
 */
export function toMongoFilter(
  businessFilters: Record<string, unknown>
): Record<string, unknown> {
  const mongoFilter: Record<string, unknown> = {};

  for (const [key, value] of Object.entries(businessFilters)) {
    const mapping = FIELD_MAP[key];
    if (mapping) {
      mongoFilter[mapping.dbField] = value;
    } else {
      // Pass through unknown keys as-is (may be raw DB fields)
      mongoFilter[key] = value;
    }
  }

  return mongoFilter;
}

/**
 * Convert a business property name to the raw DB field name.
 */
export function toDbField(businessName: string): string {
  const mapping = FIELD_MAP[businessName];
  return mapping ? mapping.dbField : businessName;
}

/**
 * Convert a raw DB field name back to the business name.
 */
export function toBusinessName(dbField: string): string {
  for (const mapping of Object.values(FIELD_MAP)) {
    if (mapping.dbField === dbField) return mapping.businessName;
  }
  return dbField;
}

/**
 * Map a raw MongoDB document to business-friendly field names.
 */
export function toBusinessDocument(
  doc: Record<string, unknown>
): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(doc)) {
    result[toBusinessName(key)] = value;
  }
  return result;
}

/**
 * Get a summary of the semantic layer for LLM context.
 */
export function getSemanticLayerSummary(): string {
  const lines = Object.values(FIELD_MAP).map(
    (m) =>
      `- **${m.businessName}** → \`${m.dbField}\` (${m.type}): ${m.description}${
        m.examples ? ` [e.g. ${m.examples.join(", ")}]` : ""
      }`
  );
  return `## Field Mapping\n\n${lines.join("\n")}`;
}
