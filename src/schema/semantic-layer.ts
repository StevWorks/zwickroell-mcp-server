/**
 * Semantic Layer: Maps raw MongoDB field names to business-friendly concepts.
 *
 * The LLM and users interact with business terms (e.g., "material", "machine").
 * This layer translates between those terms and the actual DB field names.
 *
 * Update the FIELD_MAP below once you know your actual MongoDB schema.
 */

import {
  resolveMeasurementUuids,
  resolveTestParameterField,
  toBracedUuid,
} from "./uuid-translations.js";

const RESOLVED_MEASUREMENT_FIELD = "resolved_measurement_value";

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
  /** If this field is computed dynamically via aggregation */
  isCalculated?: boolean;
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
    dbField: "TestParametersFlat.MATERIAL_P",
    description: "The material being tested (e.g., steel S355, aluminum 6061)",
    type: "string",
    examples: ["S355", "S235", "Al 6061", "PA66-GF30"],
  },
  machine: {
    businessName: "machine",
    dbField: "TestParametersFlat.MACHINE_TYPE_STR",
    description:
      "The testing machine identifier (e.g., Z005, Z020, Z100)",
    type: "string",
    examples: ["Z005", "Z020", "Z100"],
  },
  site: {
    businessName: "site",
    dbField: "TestParametersFlat.TYPE_AND_DESTINATION",
    description: "The plant / lab location where the test was performed",
    type: "string",
    examples: ["Munich", "Ulm", "Shanghai"],
  },
  customer: {
    businessName: "customer",
    dbField: "TestParametersFlat.CUSTOMER",
    description: "Customer for whom the test was performed",
    type: "string",
    examples: ["Bosch", "BMW", "Continental"],
  },
  testMethod: {
    businessName: "testMethod",
    dbField: "TestParametersFlat.TYPE_OF_TESTING_STR",
    description:
      "Testing method / standard (e.g., tensile test, compression test)",
    type: "string",
    examples: ["tensile", "compression"],
  },
  testSpeed: {
    businessName: "testSpeed",
    dbField: "TestParametersFlat.TEST_SPEED",
    description: "Configured test speed parameter",
    type: "number",
  },
  standard: {
    businessName: "standard",
    dbField: "TestParametersFlat.STANDARD",
    description:
      "Testing standard reference (e.g., ISO 6892-1, ASTM E8)",
    type: "string",
    examples: ["ISO 6892-1", "ASTM E8", "DIN EN "],
  },
  
  // DYNAMIC CALCULATED RESULTS
  tensile_strength: {
    businessName: "tensile_strength",
    dbField: "tensile_strength",
    description: "Calculated Tensile Strength in MPa (max force / area)",
    type: "number",
    isCalculated: true,
  },
  max_force: {
    businessName: "max_force",
    dbField: "max_force",
    description: "Maximum force recorded during the test in Newtons",
    type: "number",
    isCalculated: true,
  },
  max_strain: {
    businessName: "max_strain",
    dbField: "max_strain",
    description: "Maximum strain / deformation recorded",
    type: "number",
    isCalculated: true,
  },

  testDate: {
    businessName: "testDate",
    dbField: "TestParametersFlat.Date/Clock time",
    description: "Date when the test was performed (ISO string, e.g. '2025-02-21T08:48:07+01:00')",
    type: "string",
  },
  tester: {
    businessName: "tester",
    dbField: "TestParametersFlat.TESTER",
    description: "Name/ID of the person who performed the test (e.g., 'Tester_13')",
    type: "string",
  },
  testId: {
    businessName: "testId",
    dbField: "_id",
    description: "Unique identifier for the test record",
    type: "string",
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
      const resolvedField = resolveTestParameterField(key);
      // Pass through unknown keys as-is if no parameter mapping exists.
      mongoFilter[resolvedField ?? key] = value;
    }
  }

  return mongoFilter;
}

/**
 * Convert a business property name to the raw DB field name.
 */
export function toDbField(businessName: string): string {
  const mapping = FIELD_MAP[businessName];
  if (mapping) return mapping.dbField;

  const resolvedParameterField = resolveTestParameterField(businessName);
  if (resolvedParameterField) return resolvedParameterField;

  const measurementUuids = resolveMeasurementUuids(businessName);
  if (measurementUuids.length > 0) return RESOLVED_MEASUREMENT_FIELD;

  return businessName;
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
 * Cache collection name for pre-computed results.
 * Run `pnpm precompute` to populate this collection.
 */
const CACHE_COLLECTION = "_computed_results";

/**
 * Build a pipeline that joins pre-computed results from the cache.
 * This replaces the old heavy $lookup into valuecolumns_migrated (3.2M docs).
 *
 * The cache stores: { _id: <test_id>, max_force, tensile_strength, max_strain, computed_at }
 */
export function buildDynamicResultPipeline(businessProperty: string): Record<string, unknown>[] {
  const mapping = FIELD_MAP[businessProperty];

  // If this is not a calculated field and not a known measurement, skip entirely
  const isKnownDynamic =
    businessProperty === "max_force" ||
    businessProperty === "tensile_strength" ||
    businessProperty === "max_strain";

  if (!isKnownDynamic && mapping && !mapping.isCalculated) {
    return [];
  }

  // Simple $lookup on _id into the cache — always fast because _id is indexed
  return [
    {
      $lookup: {
        from: CACHE_COLLECTION,
        localField: "_id",
        foreignField: "_id",
        as: "__cache",
      },
    },
    {
      $addFields: {
        __cached: { $arrayElemAt: ["$__cache", 0] },
      },
    },
    {
      $addFields: {
        max_force: "$__cached.max_force",
        tensile_strength: "$__cached.tensile_strength",
        max_strain: "$__cached.max_strain",
      },
    },
    {
      $project: {
        __cache: 0,
        __cached: 0,
      },
    },
  ];
}

/**
 * Get a summary of the semantic layer for LLM context.
 */
export function getSemanticLayerSummary(): string {
  const lines = Object.values(FIELD_MAP).map(
    (m) =>
      `- **${m.businessName}** → \`${m.dbField}\` (${m.type}): ${m.description}${
        m.examples ? ` [e.g. ${m.examples.join(", ")}]` : ""
      }${m.isCalculated ? " (Calculated dynamically)" : ""}`
  );
  return `## Field Mapping\n\n${lines.join("\n")}`;
}
