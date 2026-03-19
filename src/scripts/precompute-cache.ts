#!/usr/bin/env npx tsx
/**
 * precompute-cache.ts
 *
 * Computes max_force, tensile_strength, max_strain for all tests
 * and stores results in _computed_results collection.
 *
 * Strategy: run aggregation pipelines INSIDE MongoDB so data never
 * leaves the cluster. Filters valueColumns by name (not UUID regex).
 *
 * Usage:  pnpm precompute
 */

import { MongoClient } from "mongodb";
import dotenv from "dotenv";

dotenv.config();

const CACHE_COLLECTION = "_computed_results";

async function main() {
  const uri = process.env.MONGODB_URI;
  const dbName = process.env.MONGODB_DB_NAME;
  if (!uri || !dbName) {
    console.error("MONGODB_URI and MONGODB_DB_NAME must be set in .env");
    process.exit(1);
  }

  const client = new MongoClient(uri);
  await client.connect();
  const db = client.db(dbName);

  const totalTests = await db.collection("_tests").countDocuments();
  console.log(`Pre-computing results for ${totalTests} tests...`);
  console.log(`Strategy: server-side aggregation (no data leaves the cluster)`);
  console.log();

  const startTime = Date.now();

  // -------------------------------------------------------------------
  // Step 1: Compute max_force + tensile_strength
  // Filter valueColumns by name="Standard force" and _id ending in _Value
  // -------------------------------------------------------------------
  console.log("Step 1/3: Computing max_force + tensile_strength...");

  await db.collection("_tests").aggregate([
    {
      $project: {
        _id: 1,
        forceColumns: {
          $filter: {
            input: "$valueColumns",
            as: "col",
            cond: {
              $and: [
                { $eq: ["$$col.name", "Standard force"] },
                { $regexMatch: { input: "$$col._id", regex: "_Value$" } },
                // Pick the Force unit table for raw Newtons
                { $regexMatch: { input: "$$col.unitTableId", regex: "Unittable\\.Force$" } },
              ],
            },
          },
        },
        "TestParametersFlat.SPECIMEN_WIDTH": 1,
        "TestParametersFlat.SPECIMEN_THICKNESS": 1,
      },
    },
    { $unwind: { path: "$forceColumns", preserveNullAndEmptyArrays: false } },
    {
      $lookup: {
        from: "valuecolumns_migrated",
        let: {
          refId: "$_id",
          childId: { $concat: ["$forceColumns.valueTableId", ".", "$forceColumns._id"] },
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
          { $project: { _id: 0, maxVal: { $max: "$values" } } },
        ],
        as: "curve",
      },
    },
    { $unwind: { path: "$curve", preserveNullAndEmptyArrays: true } },
    {
      $group: {
        _id: "$_id",
        max_force: { $max: "$curve.maxVal" },
        specimen_width: { $first: "$TestParametersFlat.SPECIMEN_WIDTH" },
        specimen_thickness: { $first: "$TestParametersFlat.SPECIMEN_THICKNESS" },
      },
    },
    {
      $addFields: {
        area: {
          $multiply: [
            { $ifNull: ["$specimen_width", 0] },
            { $ifNull: ["$specimen_thickness", 0] },
          ],
        },
      },
    },
    {
      $addFields: {
        tensile_strength: {
          $cond: [
            { $and: [{ $gt: ["$area", 0] }, { $ne: ["$max_force", null] }] },
            { $divide: [{ $divide: ["$max_force", "$area"] }, 1_000_000] },
            null,
          ],
        },
      },
    },
    {
      $project: {
        max_force: 1,
        tensile_strength: 1,
        computed_at: new Date().toISOString(),
      },
    },
    {
      $merge: {
        into: CACHE_COLLECTION,
        on: "_id",
        whenMatched: "merge",
        whenNotMatched: "insert",
      },
    },
  ], { allowDiskUse: true }).toArray();

  const forceTime = ((Date.now() - startTime) / 1000).toFixed(1);
  console.log(`  Force + tensile_strength done (${forceTime}s)`);

  // -------------------------------------------------------------------
  // Step 2: Compute max_strain
  // Filter valueColumns by name="Strain / Deformation" and _id ending in _Value
  // -------------------------------------------------------------------
  console.log("Step 2/3: Computing max_strain...");
  const strainStart = Date.now();

  await db.collection("_tests").aggregate([
    {
      $project: {
        _id: 1,
        strainColumns: {
          $filter: {
            input: "$valueColumns",
            as: "col",
            cond: {
              $and: [
                { $eq: ["$$col.name", "Strain / Deformation"] },
                { $regexMatch: { input: "$$col._id", regex: "_Value$" } },
                // Pick the Ratio unit table for strain as ratio
                { $regexMatch: { input: "$$col.unitTableId", regex: "Unittable\\.Ratio$" } },
              ],
            },
          },
        },
      },
    },
    { $unwind: { path: "$strainColumns", preserveNullAndEmptyArrays: false } },
    {
      $lookup: {
        from: "valuecolumns_migrated",
        let: {
          refId: "$_id",
          childId: { $concat: ["$strainColumns.valueTableId", ".", "$strainColumns._id"] },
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
          { $project: { _id: 0, maxVal: { $max: "$values" } } },
        ],
        as: "curve",
      },
    },
    { $unwind: { path: "$curve", preserveNullAndEmptyArrays: true } },
    {
      $group: {
        _id: "$_id",
        max_strain_raw: { $max: "$curve.maxVal" },
      },
    },
    {
      $addFields: {
        max_strain: {
          $cond: [
            { $ne: ["$max_strain_raw", null] },
            { $multiply: ["$max_strain_raw", 100] },
            null,
          ],
        },
      },
    },
    {
      $project: {
        max_strain: 1,
        computed_at: new Date().toISOString(),
      },
    },
    {
      $merge: {
        into: CACHE_COLLECTION,
        on: "_id",
        whenMatched: "merge",
        whenNotMatched: "insert",
      },
    },
  ], { allowDiskUse: true }).toArray();

  const strainTime = ((Date.now() - strainStart) / 1000).toFixed(1);
  console.log(`  Strain done (${strainTime}s)`);

  // -------------------------------------------------------------------
  // Step 3: Seed empty entries for tests without curves
  // -------------------------------------------------------------------
  console.log("Step 3/3: Seeding entries for tests without curves...");

  await db.collection("_tests").aggregate([
    {
      $lookup: {
        from: CACHE_COLLECTION,
        localField: "_id",
        foreignField: "_id",
        as: "__existing",
      },
    },
    { $match: { __existing: { $size: 0 } } },
    {
      $project: {
        max_force: { $literal: null },
        tensile_strength: { $literal: null },
        max_strain: { $literal: null },
        computed_at: new Date().toISOString(),
      },
    },
    {
      $merge: {
        into: CACHE_COLLECTION,
        on: "_id",
        whenMatched: "keepExisting",
        whenNotMatched: "insert",
      },
    },
  ], { allowDiskUse: true }).toArray();

  // -------------------------------------------------------------------
  // Report
  // -------------------------------------------------------------------
  const cacheCount = await db.collection(CACHE_COLLECTION).countDocuments();
  const withForce = await db.collection(CACHE_COLLECTION).countDocuments({ max_force: { $ne: null } });
  const withStrain = await db.collection(CACHE_COLLECTION).countDocuments({ max_strain: { $ne: null } });
  const withTensile = await db.collection(CACHE_COLLECTION).countDocuments({ tensile_strength: { $ne: null } });

  const totalTime = ((Date.now() - startTime) / 1000).toFixed(1);
  console.log();
  console.log(`Done! Cache collection: ${CACHE_COLLECTION}`);
  console.log(`  Total cache entries: ${cacheCount}`);
  console.log(`  With max_force:      ${withForce}`);
  console.log(`  With tensile_str:    ${withTensile}`);
  console.log(`  With max_strain:     ${withStrain}`);
  console.log(`  Total time:          ${totalTime}s`);

  await client.close();
}

main().catch((err) => {
  console.error("Pre-computation failed:", err);
  process.exit(1);
});
