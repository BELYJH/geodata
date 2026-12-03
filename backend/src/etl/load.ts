import { createReadStream, promises as fs } from "node:fs";
import path from "node:path";
import { pipeline } from "node:stream/promises";
import { Client } from "pg";
import { from as copyFrom } from "pg-copy-streams";
import type { FlowType } from "./headers";
import { IMPORT_COLUMNS, EXPORT_COLUMNS, parseExcelToCsv, previewExcel } from "./parse";
import { prisma } from "../db/prisma";

const SOURCE_CODE = "INE";
const SOURCE_NAME = "Instituto Nacional de Estadística";
const SOURCE_INSTITUTION = "Estado Plurinacional de Bolivia";

const EXPORT_STAGING_DDL = `CREATE TEMP TABLE stg_data (
  year int,
  month int,
  flow_code text,
  flow_name text,
  customs_code text,
  customs_name text,
  country_code text,
  country_name text,
  zone_code text,
  zone_name text,
  bloc_name text,
  transport_code text,
  transport_name text,
  route_code text,
  route_name text,
  department_code text,
  department_name text,
  nandina_code text,
  nandina_description text,
  chapter_code text,
  chapter_description text,
  section_code text,
  section_description text,
  cuci_code text,
  cuci_description text,
  gce_code text,
  gce_description text,
  ciiu_code text,
  ciiu_description text,
  activity_classification text,
  activity_code text,
  activity_description text,
  tnt_code text,
  tnt_description text,
  tnt_group text,
  gross_weight numeric,
  net_weight numeric,
  fine_weight numeric,
  fob_value numeric
) ON COMMIT DROP`;

const IMPORT_STAGING_DDL = `CREATE TEMP TABLE stg_data (
  year int,
  month int,
  customs_code text,
  customs_name text,
  department_code text,
  department_name text,
  route_code text,
  route_name text,
  transport_code text,
  transport_name text,
  country_code text,
  country_name text,
  zone_name text,
  bloc_name text,
  nandina_code text,
  nandina_description text,
  chapter_code text,
  chapter_description text,
  section_code text,
  section_description text,
  gce_code text,
  gce_description text,
  cuode_code text,
  cuode_description text,
  ciiu_code text,
  ciiu_description text,
  cuci_code text,
  cuci_description text,
  gross_weight numeric,
  cif_usd numeric,
  fob_usd numeric,
  cif_bob numeric,
  duties_bob numeric
) ON COMMIT DROP`;

const dimensionSql = (flow: FlowType): string[] => {
  const stg = "stg_data";
  const scope = flow;
  const longestName = (column: string) => `length(COALESCE(${column}, '')) DESC`;

  const sql: string[] = [
    `INSERT INTO period (year, month)
     SELECT DISTINCT year, COALESCE(month, 0) FROM ${stg}
     WHERE year BETWEEN 1900 AND 2100
     ON CONFLICT (year, month) DO NOTHING`,

    `INSERT INTO country (code, name)
     SELECT DISTINCT ON (country_code) country_code, COALESCE(NULLIF(country_name, ''), country_code)
     FROM ${stg} WHERE country_code <> ''
     ORDER BY country_code, ${longestName("country_name")}
     ON CONFLICT (code) DO UPDATE
       SET name = CASE WHEN length(EXCLUDED.name) > length(country.name) THEN EXCLUDED.name ELSE country.name END`,

    `INSERT INTO department (code, name)
     SELECT DISTINCT ON (department_code) department_code, COALESCE(NULLIF(department_name, ''), department_code)
     FROM ${stg} WHERE department_code <> ''
     ORDER BY department_code, ${longestName("department_name")}
     ON CONFLICT (code) DO UPDATE
       SET name = CASE WHEN length(EXCLUDED.name) > length(department.name) THEN EXCLUDED.name ELSE department.name END`,

    `INSERT INTO customs_office (scope, code, name, department_code)
     SELECT DISTINCT ON (customs_code) '${scope}', customs_code,
            COALESCE(NULLIF(customs_name, ''), customs_code),
            NULLIF(department_code, '')
     FROM ${stg} WHERE customs_code <> ''
     ORDER BY customs_code, ${longestName("customs_name")}
     ON CONFLICT (scope, code) DO UPDATE
       SET name = CASE WHEN length(EXCLUDED.name) > length(customs_office.name) THEN EXCLUDED.name ELSE customs_office.name END,
           department_code = COALESCE(EXCLUDED.department_code, customs_office.department_code)`,

    flow === "EXPORT"
      ? `INSERT INTO geoeconomic_zone (code, name)
         SELECT DISTINCT ON (zone_name) NULLIF(zone_code, ''), zone_name
         FROM ${stg} WHERE zone_name <> ''
         ORDER BY zone_name, zone_code NULLS LAST
         ON CONFLICT (name) DO UPDATE
           SET code = COALESCE(geoeconomic_zone.code, EXCLUDED.code)`
      : `INSERT INTO geoeconomic_zone (name)
         SELECT DISTINCT zone_name FROM ${stg} WHERE zone_name <> ''
         ON CONFLICT (name) DO NOTHING`,

    `INSERT INTO trade_bloc (name)
     SELECT DISTINCT bloc_name FROM ${stg} WHERE bloc_name <> ''
     ON CONFLICT (name) DO NOTHING`,

    `INSERT INTO transport_mode (scope, code, name)
     SELECT DISTINCT ON (transport_code) '${scope}', transport_code,
            COALESCE(NULLIF(transport_name, ''), transport_code)
     FROM ${stg} WHERE transport_code <> ''
     ORDER BY transport_code, ${longestName("transport_name")}
     ON CONFLICT (scope, code) DO UPDATE
       SET name = CASE WHEN length(EXCLUDED.name) > length(transport_mode.name) THEN EXCLUDED.name ELSE transport_mode.name END`,

    `INSERT INTO route (scope, code, name)
     SELECT DISTINCT ON (route_code) '${scope}', route_code,
            COALESCE(NULLIF(route_name, ''), route_code)
     FROM ${stg} WHERE route_code <> ''
     ORDER BY route_code, ${longestName("route_name")}
     ON CONFLICT (scope, code) DO UPDATE
       SET name = CASE WHEN length(EXCLUDED.name) > length(route.name) THEN EXCLUDED.name ELSE route.name END`,

    `INSERT INTO nandina_chapter (code, description)
     SELECT DISTINCT ON (chapter_code) chapter_code, COALESCE(NULLIF(chapter_description, ''), chapter_code)
     FROM ${stg} WHERE chapter_code <> ''
     ORDER BY chapter_code, ${longestName("chapter_description")}
     ON CONFLICT (code) DO UPDATE
       SET description = CASE WHEN length(EXCLUDED.description) > length(nandina_chapter.description) THEN EXCLUDED.description ELSE nandina_chapter.description END`,

    `INSERT INTO nandina_section (code, description)
     SELECT DISTINCT ON (section_code) section_code, COALESCE(NULLIF(section_description, ''), section_code)
     FROM ${stg} WHERE section_code <> ''
     ORDER BY section_code, ${longestName("section_description")}
     ON CONFLICT (code) DO UPDATE
       SET description = CASE WHEN length(EXCLUDED.description) > length(nandina_section.description) THEN EXCLUDED.description ELSE nandina_section.description END`,

    `INSERT INTO nandina (code, description, chapter_code, section_code)
     SELECT DISTINCT ON (nandina_code) nandina_code,
            COALESCE(NULLIF(nandina_description, ''), nandina_code),
            NULLIF(chapter_code, ''), NULLIF(section_code, '')
     FROM ${stg} WHERE nandina_code <> ''
     ORDER BY nandina_code, ${longestName("nandina_description")}
     ON CONFLICT (code) DO UPDATE
       SET description = CASE WHEN length(EXCLUDED.description) > length(nandina.description) THEN EXCLUDED.description ELSE nandina.description END,
           chapter_code = COALESCE(EXCLUDED.chapter_code, nandina.chapter_code),
           section_code = COALESCE(EXCLUDED.section_code, nandina.section_code)`,

    `INSERT INTO cuci (code, description)
     SELECT DISTINCT ON (cuci_code) cuci_code, COALESCE(NULLIF(cuci_description, ''), cuci_code)
     FROM ${stg} WHERE cuci_code <> ''
     ORDER BY cuci_code, ${longestName("cuci_description")}
     ON CONFLICT (code) DO UPDATE
       SET description = CASE WHEN length(EXCLUDED.description) > length(cuci.description) THEN EXCLUDED.description ELSE cuci.description END`,

    `INSERT INTO gce (code, description)
     SELECT DISTINCT ON (gce_code) gce_code, COALESCE(NULLIF(gce_description, ''), gce_code)
     FROM ${stg} WHERE gce_code <> ''
     ORDER BY gce_code, ${longestName("gce_description")}
     ON CONFLICT (code) DO UPDATE
       SET description = CASE WHEN length(EXCLUDED.description) > length(gce.description) THEN EXCLUDED.description ELSE gce.description END`,

    `INSERT INTO ciiu (code, description)
     SELECT DISTINCT ON (ciiu_code) ciiu_code, COALESCE(NULLIF(ciiu_description, ''), ciiu_code)
     FROM ${stg} WHERE ciiu_code <> ''
     ORDER BY ciiu_code, ${longestName("ciiu_description")}
     ON CONFLICT (code) DO UPDATE
       SET description = CASE WHEN length(EXCLUDED.description) > length(ciiu.description) THEN EXCLUDED.description ELSE ciiu.description END`,
  ];

  if (flow === "EXPORT") {
    sql.push(
      `INSERT INTO customs_flow (code, name)
       SELECT DISTINCT ON (flow_code) flow_code, COALESCE(NULLIF(flow_name, ''), flow_code)
       FROM ${stg} WHERE flow_code <> ''
       ORDER BY flow_code, ${longestName("flow_name")}
       ON CONFLICT (code) DO UPDATE
         SET name = CASE WHEN length(EXCLUDED.name) > length(customs_flow.name) THEN EXCLUDED.name ELSE customs_flow.name END`,

      `INSERT INTO economic_activity (code, classification, description)
       SELECT DISTINCT ON (activity_code) activity_code,
              NULLIF(activity_classification, ''),
              COALESCE(NULLIF(activity_description, ''), activity_code)
       FROM ${stg} WHERE activity_code <> ''
       ORDER BY activity_code, ${longestName("activity_description")}
       ON CONFLICT (code) DO UPDATE
         SET description = CASE WHEN length(EXCLUDED.description) > length(economic_activity.description) THEN EXCLUDED.description ELSE economic_activity.description END,
             classification = COALESCE(EXCLUDED.classification, economic_activity.classification)`,

      `INSERT INTO trade_category (code, description, group_name)
       SELECT DISTINCT ON (tnt_code) tnt_code,
              COALESCE(NULLIF(tnt_description, ''), tnt_code),
              NULLIF(tnt_group, '')
       FROM ${stg} WHERE tnt_code <> ''
       ORDER BY tnt_code, ${longestName("tnt_description")}
       ON CONFLICT (code) DO UPDATE
         SET description = CASE WHEN length(EXCLUDED.description) > length(trade_category.description) THEN EXCLUDED.description ELSE trade_category.description END,
             group_name = COALESCE(EXCLUDED.group_name, trade_category.group_name)`,
    );
  }

  if (flow === "IMPORT") {
    sql.push(
      `INSERT INTO cuode (code, description)
       SELECT DISTINCT ON (cuode_code) cuode_code, COALESCE(NULLIF(cuode_description, ''), cuode_code)
       FROM ${stg} WHERE cuode_code <> ''
       ORDER BY cuode_code, ${longestName("cuode_description")}
       ON CONFLICT (code) DO UPDATE
         SET description = CASE WHEN length(EXCLUDED.description) > length(cuode.description) THEN EXCLUDED.description ELSE cuode.description END`,
    );
  }

  return sql;
};

const exportFactSql = `INSERT INTO export_record (
  year, month, flow_code, source_id, country_code, customs_office_id, zone_id, bloc_id,
  transport_mode_id, route_id, department_code, nandina_code, cuci_code, gce_code,
  ciiu_code, activity_code, tnt_code, gross_weight_kg, net_weight_kg, fine_weight_kg,
  fob_value_usd, source_batch_id
)
SELECT s.year, COALESCE(s.month, 0), NULLIF(s.flow_code, ''), $1::int, s.country_code,
       co.id, z.id, b.id, tm.id, r.id, NULLIF(s.department_code, ''), s.nandina_code,
       NULLIF(s.cuci_code, ''), NULLIF(s.gce_code, ''), NULLIF(s.ciiu_code, ''),
       NULLIF(s.activity_code, ''), NULLIF(s.tnt_code, ''),
       s.gross_weight, s.net_weight, s.fine_weight, COALESCE(s.fob_value, 0), $2::int
FROM stg_data s
LEFT JOIN customs_office co ON co.scope = 'EXPORT' AND co.code = s.customs_code
LEFT JOIN geoeconomic_zone z ON z.name = s.zone_name
LEFT JOIN trade_bloc b ON b.name = s.bloc_name
LEFT JOIN transport_mode tm ON tm.scope = 'EXPORT' AND tm.code = s.transport_code
LEFT JOIN route r ON r.scope = 'EXPORT' AND r.code = s.route_code
WHERE s.year BETWEEN 1900 AND 2100
  AND s.country_code <> ''
  AND s.nandina_code <> ''`;

const importFactSql = `INSERT INTO import_record (
  year, month, source_id, country_code, customs_office_id, zone_id, bloc_id,
  transport_mode_id, route_id, department_code, nandina_code, cuode_code, cuci_code,
  gce_code, ciiu_code, gross_weight_kg, cif_value_usd, fob_value_usd, cif_value_bob,
  duties_bob, source_batch_id
)
SELECT s.year, COALESCE(s.month, 0), $1::int, s.country_code,
       co.id, z.id, b.id, tm.id, r.id, NULLIF(s.department_code, ''), s.nandina_code,
       NULLIF(s.cuode_code, ''), NULLIF(s.cuci_code, ''), NULLIF(s.gce_code, ''),
       NULLIF(s.ciiu_code, ''), s.gross_weight, COALESCE(s.cif_usd, 0),
       COALESCE(s.fob_usd, 0), COALESCE(s.cif_bob, 0), COALESCE(s.duties_bob, 0), $2::int
FROM stg_data s
LEFT JOIN customs_office co ON co.scope = 'IMPORT' AND co.code = s.customs_code
LEFT JOIN geoeconomic_zone z ON z.name = s.zone_name
LEFT JOIN trade_bloc b ON b.name = s.bloc_name
LEFT JOIN transport_mode tm ON tm.scope = 'IMPORT' AND tm.code = s.transport_code
LEFT JOIN route r ON r.scope = 'IMPORT' AND r.code = s.route_code
WHERE s.year BETWEEN 1900 AND 2100
  AND s.country_code <> ''
  AND s.nandina_code <> ''`;

export const ensureSource = async (): Promise<number> => {
  const source = await prisma.dataSource.upsert({
    where: { code: SOURCE_CODE },
    create: { code: SOURCE_CODE, name: SOURCE_NAME, institution: SOURCE_INSTITUTION },
    update: { name: SOURCE_NAME, institution: SOURCE_INSTITUTION },
  });
  return source.id;
};

export async function processImportBatch({
  filePath,
  fileName,
  flowType: forcedFlow,
  batchId,
  deleteSource = false,
}: {
  filePath: string;
  fileName?: string;
  flowType?: FlowType;
  batchId?: number;
  deleteSource?: boolean;
}): Promise<number> {
  const name = fileName ?? path.basename(filePath);
  const stat = await fs.stat(filePath);
  const sourceId = await ensureSource();

  let detection: Awaited<ReturnType<typeof previewExcel>> | null = null;
  try {
    detection = await previewExcel(filePath);
  } catch {
    detection = null;
  }
  const flowType: FlowType = forcedFlow ?? detection?.flowType ?? "EXPORT";

  let batch = batchId ? await prisma.importBatch.findUnique({ where: { id: batchId } }) : null;

  if (!batch) {
    batch = await prisma.importBatch.create({
      data: {
        fileName: name,
        fileSize: BigInt(stat.size),
        flowType,
        sourceId,
        status: "PENDING",
        stage: "EN COLA",
      },
    });
  }

  const id = batch.id;

  try {
    await prisma.importBatch.update({
      where: { id },
      data: { status: "PROCESSING", stage: "LEYENDO", flowType, error: null },
    });

    let lastProgress = Date.now();
    const parsed = await parseExcelToCsv(filePath, {
      flowType,
      tmpDir: path.join(process.cwd(), ".tmp"),
      onProgress: async (rowsRead, rowsValid) => {
        if (Date.now() - lastProgress < 1200) return;
        lastProgress = Date.now();
        await prisma.importBatch.update({
          where: { id },
          data: { rowsTotal: rowsRead, rowsImported: rowsValid, stage: "LEYENDO" },
        });
      },
    });

    const actualFlow = parsed.flowType;
    await prisma.importBatch.update({
      where: { id },
      data: {
        flowType: actualFlow,
        rowsTotal: parsed.rowsRead,
        rowsSkipped: parsed.rowsSkipped,
        stage: "COPIANDO",
      },
    });

    const client = new Client({ connectionString: process.env.DATABASE_URL });
    await client.connect();

    try {
      await client.query("BEGIN");
      const lock = await client.query<{ locked: boolean }>(
        "SELECT pg_try_advisory_xact_lock(918273645) AS locked",
      );
      if (!lock.rows[0]?.locked) {
        throw new Error("Ya hay una importación en curso. Intenta cuando termine.");
      }

      await client.query(actualFlow === "EXPORT" ? EXPORT_STAGING_DDL : IMPORT_STAGING_DDL);

      const columns = actualFlow === "EXPORT" ? EXPORT_COLUMNS : IMPORT_COLUMNS;
      const copySql = `COPY stg_data (${columns.join(", ")}) FROM STDIN WITH (FORMAT csv, NULL '', ENCODING 'UTF8')`;
      const copyStream = client.query(copyFrom(copySql) as never) as unknown as NodeJS.WritableStream;
      await pipeline(createReadStream(parsed.csvPath), copyStream);

      await prisma.importBatch.update({ where: { id }, data: { stage: "NORMALIZANDO" } });

      for (const statement of dimensionSql(actualFlow)) {
        await client.query(statement);
      }

      await client.query(actualFlow === "EXPORT" ? exportFactSql : importFactSql, [sourceId, id]);

      const countResult = await client.query<{ count: string }>("SELECT count(*) FROM stg_data");
      const imported = Number(countResult.rows[0]?.count ?? 0);

      await client.query("COMMIT");

      await prisma.importBatch.update({
        where: { id },
        data: {
          status: "COMPLETED",
          stage: "COMPLETADO",
          rowsImported: imported,
          rowsSkipped: parsed.rowsRead - imported,
          finishedAt: new Date(),
          error: null,
        },
      });

      await refreshMaterializedViews(client).catch(() => undefined);
      await fs.unlink(parsed.csvPath).catch(() => undefined);
      return id;
    } catch (error) {
      await client.query("ROLLBACK").catch(() => undefined);
      throw error;
    } finally {
      await client.end().catch(() => undefined);
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    await prisma.importBatch.update({
      where: { id },
      data: { status: "FAILED", stage: "ERROR", error: message, finishedAt: new Date() },
    });
    throw error;
  } finally {
    if (deleteSource) await fs.unlink(filePath).catch(() => undefined);
  }
}

export async function runImportFromFile(
  filePath: string,
  options?: { flowType?: FlowType; fileName?: string; deleteSource?: boolean; batchId?: number },
): Promise<number> {
  return processImportBatch({
    filePath,
    flowType: options?.flowType,
    fileName: options?.fileName,
    deleteSource: options?.deleteSource,
    batchId: options?.batchId,
  });
}

export async function refreshMaterializedViews(client?: Client): Promise<void> {
  const ownClient = !client;
  const c = client ?? new Client({ connectionString: process.env.DATABASE_URL });
  if (ownClient) await c.connect();
  try {
    const exists = await c.query<{ exists: boolean }>(
      "SELECT to_regclass('public.mv_flow_year') IS NOT NULL AS exists",
    );
    if (exists.rows[0]?.exists) {
      await c.query("REFRESH MATERIALIZED VIEW CONCURRENTLY mv_flow_year");
    }
  } finally {
    if (ownClient) await c.end().catch(() => undefined);
  }
}
