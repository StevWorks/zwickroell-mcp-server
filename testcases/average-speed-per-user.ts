import { disconnectFromMongoDB } from "../src/db/connection.js";
import { groupStatistics } from "../src/tools/group-statistics.js";

async function run() {
  const result = await groupStatistics({
    groupBy: "tester",
    valueField: "testing speed",
    operation: "avg",
    limit: 10,
  });

  console.log(
    JSON.stringify(
      {
        groupBy: result.groupBy,
        valueField: result.valueField,
        operation: result.operation,
        groupCount: result.count,
        topGroups: result.groups.slice(0, 5),
      },
      null,
      2
    )
  );

  await disconnectFromMongoDB();
}

run().catch(async (error) => {
  console.error(error);
  await disconnectFromMongoDB();
  process.exit(1);
});
