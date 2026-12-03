import path from "node:path";
import { Client } from "pg";
import dotenv from "dotenv";

// Las variables de entorno viven en la raíz del repositorio, no en backend/.
dotenv.config({ path: path.resolve(__dirname, "../../.env"), quiet: true });
dotenv.config({ quiet: true });

const VIEW_SQL = `
DROP MATERIALIZED VIEW IF EXISTS mv_flow_year;

CREATE MATERIALIZED VIEW mv_flow_year AS
SELECT
  'EXPORT'::text AS flow_type,
  year,
  count(*)::bigint AS records,
  COALESCE(sum(fob_value_usd), 0)::numeric(20,2) AS value_usd,
  COALESCE(sum(net_weight_kg), 0)::numeric(20,3) AS weight_kg,
  count(DISTINCT country_code)::int AS countries,
  count(DISTINCT month)::int AS months
FROM export_record
GROUP BY year
UNION ALL
SELECT
  'IMPORT'::text AS flow_type,
  year,
  count(*)::bigint AS records,
  COALESCE(sum(cif_value_usd), 0)::numeric(20,2) AS value_usd,
  COALESCE(sum(gross_weight_kg), 0)::numeric(20,3) AS weight_kg,
  count(DISTINCT country_code)::int AS countries,
  count(DISTINCT month)::int AS months
FROM import_record
GROUP BY year;

CREATE UNIQUE INDEX mv_flow_year_pk ON mv_flow_year (flow_type, year);
CREATE INDEX mv_flow_year_year_idx ON mv_flow_year (year);
`;

async function main() {
  const client = new Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  try {
    await client.query("BEGIN");
    await client.query(`
      INSERT INTO data_source (code, name, institution)
      VALUES ('INE', 'Instituto Nacional de Estadística', 'Estado Plurinacional de Bolivia')
      ON CONFLICT (code) DO UPDATE
      SET name = EXCLUDED.name, institution = EXCLUDED.institution
    `);
    await client.query(VIEW_SQL);
    await client.query("COMMIT");

    const counts = await client.query(`
      SELECT
        (SELECT count(*) FROM export_record) AS exports,
        (SELECT count(*) FROM import_record) AS imports,
        (SELECT count(*) FROM country) AS countries,
        (SELECT count(*) FROM nandina) AS products
    `);
    console.log("Base de datos lista.", counts.rows[0]);
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw error;
  } finally {
    await client.end();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
