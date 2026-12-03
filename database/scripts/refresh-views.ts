import path from "node:path";
import { Client } from "pg";
import dotenv from "dotenv";

dotenv.config({ path: path.resolve(__dirname, "../../.env"), quiet: true });
dotenv.config({ quiet: true });

async function main() {
  const client = new Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  try {
    await client.query("REFRESH MATERIALIZED VIEW CONCURRENTLY mv_flow_year");
    const result = await client.query(
      "SELECT flow_type, year, records, value_usd FROM mv_flow_year ORDER BY flow_type, year",
    );
    console.table(result.rows);
  } finally {
    await client.end();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
