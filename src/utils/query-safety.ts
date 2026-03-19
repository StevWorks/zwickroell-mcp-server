/**
 * MongoDB Query Safety
 *
 * Validates aggregation pipelines to ensure only read-safe stages are used.
 * Blocks destructive operations like $out, $merge, $delete.
 */

const ALLOWED_STAGES = new Set([
  "$match",
  "$group",
  "$sort",
  "$project",
  "$limit",
  "$skip",
  "$unwind",
  "$lookup",
  "$count",
  "$addFields",
  "$set",
  "$bucket",
  "$bucketAuto",
  "$facet",
  "$replaceRoot",
  "$replaceWith",
  "$sample",
  "$sortByCount",
  "$unionWith",
]);

const BLOCKED_STAGES = new Set([
  "$out",
  "$merge",
  "$deleteOne",
  "$deleteMany",
  "$updateOne",
  "$updateMany",
  "$insertOne",
  "$insertMany",
  "$drop",
  "$createIndex",
  "$dropIndex",
]);

export interface ValidationResult {
  valid: boolean;
  errors: string[];
  sanitizedPipeline?: Record<string, unknown>[];
}

/**
 * Validate a MongoDB aggregation pipeline for safety.
 */
export function validatePipeline(
  pipeline: unknown[]
): ValidationResult {
  const errors: string[] = [];

  if (!Array.isArray(pipeline)) {
    return { valid: false, errors: ["Pipeline must be an array of stage objects"] };
  }

  if (pipeline.length === 0) {
    return { valid: false, errors: ["Pipeline cannot be empty"] };
  }

  if (pipeline.length > 20) {
    return {
      valid: false,
      errors: ["Pipeline too long (max 20 stages). Simplify your query."],
    };
  }

  const sanitized: Record<string, unknown>[] = [];

  for (let i = 0; i < pipeline.length; i++) {
    const stage = pipeline[i];
    if (typeof stage !== "object" || stage === null || Array.isArray(stage)) {
      errors.push(`Stage ${i}: must be an object`);
      continue;
    }

    const stageKeys = Object.keys(stage as Record<string, unknown>);
    if (stageKeys.length !== 1) {
      errors.push(
        `Stage ${i}: each stage object must have exactly one key (the stage operator)`
      );
      continue;
    }

    const operator = stageKeys[0];

    if (BLOCKED_STAGES.has(operator)) {
      errors.push(
        `Stage ${i}: operator "${operator}" is blocked (destructive operation)`
      );
      continue;
    }

    if (!ALLOWED_STAGES.has(operator)) {
      errors.push(
        `Stage ${i}: operator "${operator}" is not in the allowlist`
      );
      continue;
    }

    sanitized.push(stage as Record<string, unknown>);
  }

  // Ensure a $limit is present to prevent unbounded result sets
  const hasLimit = sanitized.some((s) => "$limit" in s);
  if (!hasLimit) {
    sanitized.push({ $limit: 1000 });
  }

  return {
    valid: errors.length === 0,
    errors,
    sanitizedPipeline: errors.length === 0 ? sanitized : undefined,
  };
}

/**
 * Validate a simple MongoDB find() filter for safety.
 * Blocks query operators that could be dangerous (e.g., $where).
 */
export function validateFilter(
  filter: Record<string, unknown>
): ValidationResult {
  const errors: string[] = [];

  const dangerousOps = ["$where", "$function", "$accumulator", "$expr"];

  const checkForDangerous = (obj: unknown, path: string) => {
    if (typeof obj !== "object" || obj === null) return;

    for (const [key, value] of Object.entries(obj as Record<string, unknown>)) {
      if (dangerousOps.includes(key)) {
        errors.push(`Filter contains blocked operator "${key}" at ${path}.${key}`);
      }
      if (typeof value === "object" && value !== null) {
        checkForDangerous(value, `${path}.${key}`);
      }
    }
  };

  checkForDangerous(filter, "root");

  return {
    valid: errors.length === 0,
    errors,
  };
}
