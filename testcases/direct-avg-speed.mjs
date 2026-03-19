import dotenv from "dotenv";
import { MongoClient } from "mongodb";

dotenv.config();

const client = new MongoClient(process.env.MONGODB_URI || "");
await client.connect();

const db = client.db(process.env.MONGODB_DB_NAME);
const docs = await db.collection("_tests").aggregate([
  {
    $match: {
      "TestParametersFlat.TEST_SPEED": { $type: "number" },
      "TestParametersFlat.TESTER": { $ne: null },
    },
  },
  {
    $group: {
      _id: "$TestParametersFlat.TESTER",
      avgSpeed: { $avg: "$TestParametersFlat.TEST_SPEED" },
      sampleSize: { $sum: 1 },
    },
  },
  { $sort: { avgSpeed: -1 } },
  { $limit: 5 },
]).toArray();

console.log(JSON.stringify({ groupCount: docs.length, docs }, null, 2));
await client.close();
