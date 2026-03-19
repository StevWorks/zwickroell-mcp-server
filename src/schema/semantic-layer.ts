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

  property: {
    businessName: "property",
    dbField: "property_name",
    description:
      "The measured property name parameter (for filtering generic properties)",
    type: "string",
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
    dbField: "TestParametersFlat.Date/Clock time",
    description: "Date when the test was performed",
    type: "string",
  },
  tester: {
    businessName: "tester",
    dbField: "TestParametersFlat.TESTER",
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
 * Generates appropriate MongoDB aggregation stages to calculate dynamic results
 * if the requested property is one of the dynamically calculated fields (e.g. max_force, tensile_strength)
 */
function buildValueColumnLookupPipeline(
  measurementUuids: string[],
  outputField: string
): Record<string, unknown>[] {
  if (measurementUuids.length === 0) {
    return [];
  }

  const valueColumnIdPatterns = measurementUuids.map(
    (uuid) => `^${toBracedUuid(uuid).replace(/[{}]/g, "\\$&")}-.*_Value$`
  );

  return [
    {
      $addFields: {
        __matchingColumns: {
          $filter: {
            input: "$valueColumns",
            as: "col",
            cond: {
              $or: valueColumnIdPatterns.map((pattern) => ({
                $regexMatch: {
                  input: "$$col._id",
                  regex: pattern,
                  options: "i",
                },
              })),
            },
          },
        },
      },
    },
    {
      $unwind: {
        path: "$__matchingColumns",
        preserveNullAndEmptyArrays: false,
      },
    },
    {
      $addFields: {
        __childId: "$__matchingColumns.valueTableId",
      },
    },
    {
      $lookup: {
        from: "valuecolumns_migrated",
        let: {
          refId: "$_id",
          childId: "$__childId",
        },
        pipeline: [
          {
            $match: {
              $expr: {
                $and: [
                  { $eq: ["$metadata.refId", "$$refId"] },
                  { $eq: ["$metadata.childId", "$$childId"] },
                ],
              },
            },
          },
          {
            $project: {
              _id: 0,
              values: 1,
            },
          },
        ],
        as: "__curve",
      },
    },
    {
      $unwind: {
        path: "$__curve",
        preserveNullAndEmptyArrays: true,
      },
    },
    {
      $addFields: {
        [outputField]: {
          $max: "$__curve.values",
        },
      },
    },
    {
      $group: {
        _id: "$_id",
        __root: { $first: "$$ROOT" },
        [outputField]: { $max: `$${outputField}` },
      },
    },
    {
      $replaceRoot: {
        newRoot: {
          $mergeObjects: ["$__root", { [outputField]: `$${outputField}` }],
        },
      },
    },
    {
      $project: {
        __matchingColumns: 0,
        __childId: 0,
        __curve: 0,
      },
    },
  ];
}

export function buildDynamicResultPipeline(businessProperty: string): Record<string, unknown>[] {
  const mapping = FIELD_MAP[businessProperty];
  const pipeline: Record<string, unknown>[] = [];

  const shouldResolveMeasurement =
    businessProperty === "max_force" ||
    businessProperty === "tensile_strength" ||
    businessProperty === "max_strain" ||
    (!mapping || !mapping.isCalculated);

  if (shouldResolveMeasurement) {
    const targetUuids =
      businessProperty === "max_force" || businessProperty === "tensile_strength"
        ? resolveMeasurementUuids("max_force")
        : businessProperty === "max_strain"
          ? resolveMeasurementUuids("max_strain")
          : resolveMeasurementUuids(businessProperty);

    const outputField =
      businessProperty === "max_force" || businessProperty === "tensile_strength"
        ? "max_force"
        : businessProperty === "max_strain"
          ? "max_strain"
          : RESOLVED_MEASUREMENT_FIELD;

    pipeline.push(...buildValueColumnLookupPipeline(targetUuids, outputField));
  }

  if (!mapping || !mapping.isCalculated) {
    return pipeline;
  }

  // Need max_force for both max_force and tensile_strength
  // Calculate tensile strength using max_force and specimen dimensions
  if (businessProperty === "tensile_strength") {
    pipeline.push(
      {
        $addFields: {
          area_m2: {
            $multiply: [
              { $ifNull: ["$TestParametersFlat.SPECIMEN_WIDTH", 0] },
              { $ifNull: ["$TestParametersFlat.SPECIMEN_THICKNESS", 0] }
            ]
          }
        }
      },
      {
        $addFields: {
          tensile_strength: {
            $cond: [
              { $gt: ["$area_m2", 0] },
              { $divide: [{ $divide: ["$max_force", "$area_m2"] }, 1000000] }, // Convert N/m^2 to MPa
              null
            ]
          }
        }
      }
    );
  }

  if (businessProperty === "max_strain") {
    pipeline.push(
      {
        $addFields: {
          // Typically ratio, convert to %
          max_strain: {
            $cond: [
              { $eq: [{ $type: "$max_strain" }, "number"] },
              { $multiply: ["$max_strain", 100] },
              null,
            ],
          },
        }
      }
    );
  }

  return pipeline;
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
