import { disconnectFromMongoDB } from "../src/db/connection.js";
import { searchTests } from "../src/tools/search-tests.js";

async function run() {
  const scenarios = [
    { label: "baseline_no_filters", input: { limit: 3, includeValueColumns: false } },
    { label: "with_property_filter", input: { property: "max_force", limit: 3, includeValueColumns: false } },
    { label: "with_customer_company_1", input: { customer: "Company_1", limit: 3, includeValueColumns: false } },
    { label: "with_test_method_tensile", input: { testMethod: "tensile", limit: 3, includeValueColumns: false } },
  ] as const;

  const results: Array<{
    label: string;
    totalCount: number;
    returnedCount: number;
    limit: number;
    query: unknown;
  }> = [];

  for (const scenario of scenarios) {
    const res = await searchTests(scenario.input);
    results.push({
      label: scenario.label,
      totalCount: res.count,
      returnedCount: res.returnedCount,
      limit: res.limit,
      query: res.query,
    });
  }

  console.log(JSON.stringify(results, null, 2));
  await disconnectFromMongoDB();
}

run().catch(async (err) => {
  console.error(err);
  await disconnectFromMongoDB();
  process.exit(1);
});
