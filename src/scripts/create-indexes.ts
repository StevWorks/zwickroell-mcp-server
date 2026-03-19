#!/usr/bin/env npx tsx
/**
 * create-indexes.ts
 *
 * One-time script to create MongoDB indexes on the most frequently queried fields.
 * This ensures that standard filtering (e.g. by customer, material, or date)
 * executes in milliseconds without scanning the entire 31,000 document collection.
 */

import { MongoClient } from "mongodb";
import dotenv from "dotenv";

dotenv.config();

async function main() {
  const uri = process.env.MONGODB_URI;
  const dbName = process.env.MONGODB_DB_NAME;
  
  if (!uri || !dbName) {
    console.error("❌ MONGODB_URI and MONGODB_DB_NAME must be set in .env");
    process.exit(1);
  }

  const client = new MongoClient(uri);
  await client.connect();
  const db = client.db(dbName);
  const testsColl = db.collection("_tests");
  const cacheColl = db.collection("_computed_results");

  console.log("🛠️  Creating performance indexes...");

  const testIndexes: { key: any; name: string }[] = [
    { key: { "TestParametersFlat.CUSTOMER": 1 }, name: "idx_customer" },
    { key: { "TestParametersFlat.MATERIAL_P": 1 }, name: "idx_material" },
    { key: { "TestParametersFlat.MACHINE_TYPE_STR": 1 }, name: "idx_machine" },
    { key: { "modifiedOn.ts": -1 }, name: "idx_testDate_desc" },
    // A compound index for customer + material is also very helpful for combined searches
    { key: { "TestParametersFlat.CUSTOMER": 1, "TestParametersFlat.MATERIAL_P": 1 }, name: "idx_customer_material" }
  ];

  for (const idx of testIndexes) {
    process.stdout.write(`   Creating index ${idx.name} on _tests... `);
    await testsColl.createIndex(idx.key, { name: idx.name });
    console.log("✅");
  }

  const cacheIndexes: { key: any; name: string }[] = [
    { key: { max_force: -1 }, name: "idx_max_force" },
    { key: { tensile_strength: -1 }, name: "idx_tensile_strength" },
    { key: { max_strain: -1 }, name: "idx_max_strain" }
  ];

  for (const idx of cacheIndexes) {
    process.stdout.write(`   Creating index ${idx.name} on _computed_results... `);
    await cacheColl.createIndex(idx.key, { name: idx.name });
    console.log("✅");
  }

  console.log("\n🎉 All indexes created successfully!");
  
  await client.close();
}

main().catch((err) => {
  console.error("❌ Index creation failed:", err);
  process.exit(1);
});
