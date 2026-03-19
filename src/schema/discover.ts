/**
 * Schema Discovery Utility
 *
 * Run this against your MongoDB to inspect the actual field names,
 * types, and sample values. Use the output to update the semantic layer.
 *
 * Usage: MONGODB_URI="..." MONGODB_DB_NAME="..." pnpm discover
 */

import dotenv from "dotenv";
dotenv.config();

import { connectToMongoDB, disconnectFromMongoDB, getCollection } from "../db/connection.js";

async function discoverSchema() {
  console.log("🔍 Discovering MongoDB schema...\n");

  const db = await connectToMongoDB();
  const collections = await db.listCollections().toArray();

  console.log(`📦 Database: ${process.env.MONGODB_DB_NAME}`);
  console.log(`📋 Collections found: ${collections.map((c) => c.name).join(", ")}\n`);

  for (const collInfo of collections) {
    console.log(`\n${"=".repeat(60)}`);
    console.log(`📁 Collection: ${collInfo.name}`);
    console.log(`${"=".repeat(60)}`);

    const collection = await getCollection(collInfo.name);
    const count = await collection.countDocuments();
    console.log(`   Documents: ${count}`);

    // Sample a few documents
    const samples = await collection.find().limit(3).toArray();

    if (samples.length === 0) {
      console.log("   (empty collection)");
      continue;
    }

    // Analyze field names and types from samples
    const fieldInfo = new Map<
      string,
      { types: Set<string>; examples: unknown[] }
    >();

    for (const doc of samples) {
      analyzeDocument(doc, "", fieldInfo);
    }

    console.log(`\n   Fields discovered:`);
    for (const [field, info] of [...fieldInfo.entries()].sort()) {
      const types = [...info.types].join(" | ");
      const exampleStrs = info.examples
        .slice(0, 3)
        .map((e) => {
          const s = JSON.stringify(e);
          return s && s.length > 60 ? s.substring(0, 57) + "..." : s;
        })
        .join(", ");
      console.log(`   • ${field} (${types}): ${exampleStrs}`);
    }
  }

  await disconnectFromMongoDB();
  console.log("\n✅ Schema discovery complete.");
}

function analyzeDocument(
  doc: Record<string, unknown>,
  prefix: string,
  fieldInfo: Map<string, { types: Set<string>; examples: unknown[] }>
) {
  for (const [key, value] of Object.entries(doc)) {
    const fullPath = prefix ? `${prefix}.${key}` : key;
    const valueType = value === null ? "null" : typeof value;

    if (!fieldInfo.has(fullPath)) {
      fieldInfo.set(fullPath, { types: new Set(), examples: [] });
    }
    const info = fieldInfo.get(fullPath)!;
    info.types.add(
      Array.isArray(value) ? "array" : value instanceof Date ? "date" : valueType
    );
    if (info.examples.length < 3) {
      info.examples.push(value);
    }

    // Recurse into nested objects (but not arrays or dates)
    if (
      value !== null &&
      typeof value === "object" &&
      !Array.isArray(value) &&
      !(value instanceof Date)
    ) {
      analyzeDocument(
        value as Record<string, unknown>,
        fullPath,
        fieldInfo
      );
    }
  }
}

discoverSchema().catch((err) => {
  console.error("❌ Discovery failed:", err);
  process.exit(1);
});
