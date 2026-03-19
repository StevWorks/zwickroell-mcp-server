import { MongoClient, Db, Collection, Document } from "mongodb";
import dotenv from "dotenv";

dotenv.config();

let client: MongoClient | null = null;
let db: Db | null = null;

export async function connectToMongoDB(): Promise<Db> {
  if (db) return db;

  const uri = process.env.MONGODB_URI;
  const dbName = process.env.MONGODB_DB_NAME;

  if (!uri) throw new Error("MONGODB_URI environment variable is not set");
  if (!dbName)
    throw new Error("MONGODB_DB_NAME environment variable is not set");

  client = new MongoClient(uri);
  await client.connect();
  db = client.db(dbName);
  console.error(`[MongoDB] Connected to database: ${dbName}`);
  return db;
}

export async function getCollection(
  name?: string
): Promise<Collection<Document>> {
  const database = await connectToMongoDB();
  const collectionName =
    name || process.env.MONGODB_COLLECTION || "_tests";
  return database.collection(collectionName);
}

export async function disconnectFromMongoDB(): Promise<void> {
  if (client) {
    await client.close();
    client = null;
    db = null;
    console.error("[MongoDB] Disconnected");
  }
}

export async function getDb(): Promise<Db> {
  if (!db) return connectToMongoDB();
  return db;
}
