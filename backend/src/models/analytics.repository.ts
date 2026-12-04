import { pool } from "../db/pg";
import { prisma } from "../db/prisma";
import type { Flow } from "../types/analytics";
import type {
  Analytics,
  ChapterRow,
  FilterOptions,
  Kpis,
  MapDatum,
  Overview,
  OverviewFlow,
  PartnerRow,
  ProductRow,
  RecordRow,
  TrendPoint,
} from "../types/analytics";

const FACT: Record<Flow, { table: string; value: string; weight: string }> = {
  EXPORT: { table: "export_record", value: "fob_value_usd", weight: "net_weight_kg" },
  IMPORT: { table: "import_record", value: "cif_value_usd", weight: "gross_weight_kg" },
};

type CacheEntry = { value: unknown; expires: number };
const globalCache = globalThis as unknown as { __comexCache?: Map<string, CacheEntry> };
const cache = (globalCache.__comexCache ??= new Map());

async function cached<T>(key: string, ttlMs: number, fn: () => Promise<T>): Promise<T> {
  const hit = cache.get(key);
  if (hit && hit.expires > Date.now()) return hit.value as T;
  const value = await fn();
  cache.set(key, { value, expires: Date.now() + ttlMs });
  return value;
}

export function clearAnalyticsCache(): void {
  cache.clear();
}

export interface AnalyticsFilters {
  year?: number | null;
  month?: number | null;
  country?: string | null;
  chapter?: string | null;
  department?: string | null;
  customs?: string | null;
  product?: string | null;
  q?: string | null;
  page?: number;
}

function parseFilters(searchParams: Record<string, string | string[] | undefined>): AnalyticsFilters {
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
  const year = Number(one(searchParams.year));
  const month = Number(one(searchParams.month));
  const page = Number(one(searchParams.page));
  const q = (one(searchParams.q) ?? "").trim().slice(0, 80);
  const customsRaw = one(searchParams.customs) ?? "";
  const productRaw = one(searchParams.product) ?? "";
  return {
    year: Number.isFinite(year) && year > 1900 ? year : null,
    month: Number.isFinite(month) && month >= 1 && month <= 12 ? month : null,
    country: one(searchParams.country) || null,
    chapter: one(searchParams.chapter) || null,
    department: one(searchParams.department) || null,
    customs: /^\d+$/.test(customsRaw) ? customsRaw : null,
    product: /^\d{2,14}$/.test(productRaw) ? productRaw : null,
    q: q || null,
    page: Number.isFinite(page) && page > 0 ? Math.floor(page) : 1,
  };
}

export { parseFilters };

interface SqlFilter {
  conditions: string[];
  params: unknown[];
}

function buildWhere(flow: Flow, filters: AnalyticsFilters): SqlFilter {
  const params: unknown[] = [];
  const conditions: string[] = [];
  const add = (value: unknown) => {
    params.push(value);
    return `$${params.length}`;
  };

  if (filters.year) conditions.push(`f.year = ${add(filters.year)}`);
  if (filters.month) conditions.push(`f.month = ${add(filters.month)}`);
  if (filters.country) conditions.push(`f.country_code = ${add(filters.country)}`);
  if (filters.department) conditions.push(`f.department_code = ${add(filters.department)}`);
  if (filters.chapter) conditions.push(`n.chapter_code = ${add(filters.chapter)}`);
  if (filters.customs) conditions.push(`f.customs_office_id = ${add(filters.customs)}`);
  if (filters.product) conditions.push(`f.nandina_code = ${add(filters.product)}`);

  return { conditions, params };
}

const F = (flow: Flow) => FACT[flow];

export async function getLatestYear(flow: Flow): Promise<number> {
  return cached(`latest:${flow}`, 30_000, async () => {
    const result = await pool.query<{ year: number | null }>(
      `SELECT COALESCE(
         (SELECT max(year) FROM mv_flow_year WHERE flow_type = $1 AND months >= 12),
         (SELECT max(year) FROM mv_flow_year WHERE flow_type = $1)
       )::int AS year`,
      [flow],
    );
    return result.rows[0]?.year ?? new Date().getFullYear();
  });
}

export async function getOverview(): Promise<Overview> {
  return cached("overview", 30_000, async () => {
    const yearsResult = await pool.query<{
      flow_type: Flow;
      year: number;
      records: string;
      value_usd: string;
      weight_kg: string;
      countries: number;
      months: number;
    }>("SELECT flow_type, year, records, value_usd, weight_kg, countries, months FROM mv_flow_year ORDER BY year");

    const rows = yearsResult.rows;
    const buildFlow = (flow: Flow): OverviewFlow => {
      const flowRows = rows.filter((r) => r.flow_type === flow);
      const complete = flowRows.filter((r) => Number(r.months) >= 12);
      const series = complete.length ? complete : flowRows;
      const latest = series[series.length - 1];
      const previous = series.length > 1 ? series[series.length - 2] : null;
      return {
        latestYear: latest?.year ?? new Date().getFullYear(),
        records: Number(latest?.records ?? 0),
        valueUsd: Number(latest?.value_usd ?? 0),
        weightKg: Number(latest?.weight_kg ?? 0),
        countries: Number(latest?.countries ?? 0),
        previousValueUsd: Number(previous?.value_usd ?? 0),
        years: flowRows.length,
        topCountries: [],
      };
    };

    const exportFlow = buildFlow("EXPORT");
    const importFlow = buildFlow("IMPORT");

    const [exportTop, importTop] = await Promise.all([
      getTopPartners("EXPORT", exportFlow.latestYear, 3),
      getTopPartners("IMPORT", importFlow.latestYear, 3),
    ]);
    exportFlow.topCountries = exportTop.map((c) => ({ code: c.code, name: c.name, valueUsd: c.valueUsd }));
    importFlow.topCountries = importTop.map((c) => ({ code: c.code, name: c.name, valueUsd: c.valueUsd }));

    const totalRecords = rows.reduce((acc, r) => acc + Number(r.records), 0);
    const allYears = [...new Set(rows.map((r) => r.year))];

    return {
      export: exportFlow,
      import: importFlow,
      totalRecords,
      totalCountries: Math.max(exportFlow.countries, importFlow.countries),
      firstYear: allYears.length ? Math.min(...allYears) : 0,
      lastYear: allYears.length ? Math.max(...allYears) : 0,
      yearCount: allYears.length,
    };
  });
}

export async function getFilterOptions(flow: Flow): Promise<FilterOptions> {
  return cached(`options:${flow}`, 60_000, async () => {
    const { table } = F(flow);
    const [years, countries, chapters, departments] = await Promise.all([
      pool.query<{ year: number; months: number }>(
        "SELECT year::int, months FROM mv_flow_year WHERE flow_type = $1 ORDER BY year",
        [flow],
      ),
      pool.query<{ value: string; label: string }>(
        `SELECT c.code AS value, c.name AS label
         FROM country c
         WHERE EXISTS (SELECT 1 FROM ${table} f WHERE f.country_code = c.code)
         ORDER BY c.name`,
      ),
      pool.query<{ value: string; label: string }>(
        `SELECT ch.code AS value, ch.description AS label
         FROM nandina_chapter ch
         WHERE EXISTS (
           SELECT 1 FROM ${table} f
           JOIN nandina n ON n.code = f.nandina_code
           WHERE n.chapter_code = ch.code
         )
         ORDER BY ch.code`,
      ),
      pool.query<{ value: string; label: string }>(
        `SELECT d.code AS value, d.name AS label
         FROM department d
         WHERE EXISTS (SELECT 1 FROM ${table} f WHERE f.department_code = d.code)
         ORDER BY d.name`,
      ),
    ]);

    const yearList = years.rows.map((r) => r.year);
    const partialYears = years.rows.filter((r) => Number(r.months) < 12).map((r) => r.year);
    return {
      years: yearList,
      partialYears,
      countries: countries.rows,
      chapters: chapters.rows,
      departments: departments.rows,
      latestYear: yearList[yearList.length - 1] ?? new Date().getFullYear(),
    };
  });
}

export async function getTopPartners(flow: Flow, year: number, limit = 3): Promise<PartnerRow[]> {
  const { table, value, weight } = F(flow);
  const result = await pool.query<{
    code: string;
    name: string;
    value: number;
    weight: number;
    records: number;
  }>(
    `SELECT c.code, c.name,
            COALESCE(sum(f.${value}), 0)::float8 AS value,
            COALESCE(sum(f.${weight}), 0)::float8 AS weight,
            count(*)::int AS records
     FROM ${table} f
     JOIN country c ON c.code = f.country_code
     WHERE f.year = $1
     GROUP BY c.code, c.name
     ORDER BY value DESC
     LIMIT $2`,
    [year, limit],
  );
  const total = result.rows.reduce((acc, r) => acc + Number(r.value), 0);
  return result.rows.map((r) => ({
    code: r.code,
    name: r.name,
    valueUsd: Number(r.value),
    weightKg: Number(r.weight),
    records: Number(r.records),
    share: total ? (Number(r.value) / total) * 100 : 0,
  }));
}

export async function getAnalytics(flow: Flow, filters: AnalyticsFilters): Promise<Analytics> {
  const { table, value, weight } = F(flow);
  const latestYear = await getLatestYear(flow);
  const activeYear = filters.year ?? latestYear;
  const activeFilters: AnalyticsFilters = { ...filters, year: filters.year ?? latestYear };
  const { conditions, params } = buildWhere(flow, activeFilters);
  const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";
  const baseJoin = `FROM ${table} f
    JOIN nandina n ON n.code = f.nandina_code`;

  const summarySql = `SELECT
      count(*)::int AS records,
      COALESCE(sum(f.${value}), 0)::float8 AS value,
      COALESCE(sum(f.${weight}), 0)::float8 AS weight,
      count(DISTINCT f.country_code)::int AS countries
    ${baseJoin}
    ${where}`;

  // El KPI de socios comerciales se mantiene estable al elegir un socio
  // (mapa o filtro): se cuenta el universo de países del resto de filtros.
  const countriesScope = activeFilters.country
    ? buildWhere(flow, { ...activeFilters, country: null })
    : null;
  const countriesSql = countriesScope
    ? `SELECT count(DISTINCT f.country_code)::int AS countries
       ${baseJoin}
       ${countriesScope.conditions.length ? `WHERE ${countriesScope.conditions.join(" AND ")}` : ""}`
    : null;

  const trendSql = activeFilters.year
    ? `SELECT f.month AS bucket,
              COALESCE(sum(f.${value}), 0)::float8 AS value,
              COALESCE(sum(f.${weight}), 0)::float8 AS weight,
              count(*)::int AS records
       ${baseJoin}
       ${where}
       GROUP BY f.month
       ORDER BY f.month`
    : `SELECT f.year AS bucket,
              COALESCE(sum(f.${value}), 0)::float8 AS value,
              COALESCE(sum(f.${weight}), 0)::float8 AS weight,
              count(*)::int AS records
       ${baseJoin}
       ${where}
       GROUP BY f.year
       ORDER BY f.year`;

  const partnersSql = `SELECT c.code, c.name,
        COALESCE(sum(f.${value}), 0)::float8 AS value,
        COALESCE(sum(f.${weight}), 0)::float8 AS weight,
        count(*)::int AS records
      ${baseJoin}
      JOIN country c ON c.code = f.country_code
      ${where}
      GROUP BY c.code, c.name
      ORDER BY value DESC
      LIMIT 12`;

  const productsSql = `SELECT n.code, n.description,
        COALESCE(sum(f.${value}), 0)::float8 AS value,
        COALESCE(sum(f.${weight}), 0)::float8 AS weight,
        count(*)::int AS records
      ${baseJoin}
      ${where}
      GROUP BY n.code, n.description
      ORDER BY value DESC
      LIMIT 10`;

  const chaptersSql = `SELECT n.chapter_code AS code,
        COALESCE(ch.description, n.chapter_code, 'Sin capítulo') AS description,
        COALESCE(sum(f.${value}), 0)::float8 AS value
      ${baseJoin}
      LEFT JOIN nandina_chapter ch ON ch.code = n.chapter_code
      ${where}
      GROUP BY n.chapter_code, ch.description
      ORDER BY value DESC
      LIMIT 12`;

  const mapSql = `SELECT c.code, c.name, c.iso_numeric, c.latitude, c.longitude,
        COALESCE(sum(f.${value}), 0)::float8 AS value,
        COALESCE(sum(f.${weight}), 0)::float8 AS weight,
        count(*)::int AS records
      ${baseJoin}
      JOIN country c ON c.code = f.country_code
      WHERE c.latitude IS NOT NULL AND c.longitude IS NOT NULL AND c.name <> 'BOLIVIA'
      ${conditions.length ? `AND (${conditions.join(" AND ")})` : ""}
      GROUP BY c.code, c.name, c.iso_numeric, c.latitude, c.longitude
      ORDER BY value DESC
      LIMIT 60`;

  const pageSize = 10;
  const offset = (Math.max(1, filters.page ?? 1) - 1) * pageSize;

  // Búsqueda libre: solo afecta a la tabla de registros (no a KPIs ni al mapa).
  const search = activeFilters.q?.trim() || null;
  const recordsParams = [...params];
  const recordsConditions = [...conditions];
  if (search) {
    recordsParams.push(search);
    const term = `$${recordsParams.length}`;
    const like = (expr: string) => `${expr} ILIKE '%' || ${term} || '%'`;
    recordsConditions.push(
      `(${like("n.description")} OR ${like("c.name")} OR ${like("f.nandina_code")} OR ${like("ch.description")} OR ${like("d.name")} OR ${like("co.name")})`,
    );
  }
  const recordsWhere = recordsConditions.length ? `WHERE ${recordsConditions.join(" AND ")}` : "";
  const offsetPlaceholder = `$${recordsParams.length + 1}`;

  const recordsSql = `SELECT f.id::text AS id, f.year, f.month,
        c.name AS country, n.code AS nandina_code, n.description AS product,
        ch.description AS chapter, d.name AS department, co.name AS customs,
        COALESCE(f.${value}, 0)::float8 AS value,
        COALESCE(f.${weight}, 0)::float8 AS weight
      ${baseJoin}
      JOIN country c ON c.code = f.country_code
      LEFT JOIN nandina_chapter ch ON ch.code = n.chapter_code
      LEFT JOIN department d ON d.code = f.department_code
      LEFT JOIN customs_office co ON co.id = f.customs_office_id
      ${recordsWhere}
      ORDER BY f.${value} DESC, f.id DESC
      LIMIT ${pageSize} OFFSET ${offsetPlaceholder}`;

  const recordsCountSql = `SELECT count(*)::int AS records
      ${baseJoin}
      JOIN country c ON c.code = f.country_code
      LEFT JOIN nandina_chapter ch ON ch.code = n.chapter_code
      LEFT JOIN department d ON d.code = f.department_code
      LEFT JOIN customs_office co ON co.id = f.customs_office_id
      ${recordsWhere}`;

  // Aduanas disponibles con los filtros activos (sin aplicar el propio filtro
  // de aduana, para poder cambiar de selección): refleja las aduanas por las
  // que pasa el comercio del país/selección actual.
  const customsScope: SqlFilter = activeFilters.customs
    ? buildWhere(flow, { ...activeFilters, customs: null })
    : { conditions, params };
  const customsSql = `SELECT co.id::text AS value, co.name AS label
      FROM customs_office co
      WHERE EXISTS (
        SELECT 1 FROM ${table} f
        JOIN nandina n ON n.code = f.nandina_code
        WHERE f.customs_office_id = co.id
        ${
          customsScope.conditions.length
            ? `AND (${customsScope.conditions.join(" AND ")})`
            : ""
        }
      )
      ORDER BY co.name`;
  const customsParams = customsScope.params;

  // mapSql reuses the same params but appends the WHERE fragment, so it must use
  // the original placeholder numbers (1..n), not new ones.
  const [summary, trend, partners, products, chapters, map, records, recordsCount, customsOptions, countryCount] = await Promise.all([
    pool.query<{ records: number; value: number; weight: number; countries: number }>(summarySql, params),
    pool.query<{ bucket: number; value: number; weight: number; records: number }>(trendSql, params),
    pool.query<{ code: string; name: string; value: number; weight: number; records: number }>(
      partnersSql,
      params,
    ),
    pool.query<{ code: string; description: string; value: number; weight: number; records: number }>(
      productsSql,
      params,
    ),
    pool.query<{ code: string; description: string; value: number }>(chaptersSql, params),
    pool.query<{
      code: string;
      name: string;
      iso_numeric: string | null;
      latitude: number;
      longitude: number;
      value: number;
      weight: number;
      records: number;
    }>(mapSql, params),
    pool.query<{
      id: string;
      year: number;
      month: number;
      country: string;
      nandina_code: string;
      product: string;
      chapter: string | null;
      department: string | null;
      customs: string | null;
      value: number;
      weight: number;
    }>(recordsSql, [...recordsParams, offset]),
    pool.query<{ records: number }>(recordsCountSql, recordsParams),
    pool.query<{ value: string; label: string }>(customsSql, customsParams),
    countriesSql
      ? pool.query<{ countries: number }>(countriesSql, countriesScope!.params)
      : Promise.resolve({ rows: [] as Array<{ countries: number }> }),
  ]);

  const totalValue = Number(summary.rows[0]?.value ?? 0);
  const totalRecords = Number(summary.rows[0]?.records ?? 0);
  const page = Math.max(1, filters.page ?? 1);

  const kpis: Kpis = {
    valueUsd: totalValue,
    weightKg: Number(summary.rows[0]?.weight ?? 0),
    records: totalRecords,
    countries: Number(countryCount.rows[0]?.countries ?? summary.rows[0]?.countries ?? 0),
    topProduct: products.rows[0]?.description ?? null,
    topProductValueUsd: Number(products.rows[0]?.value ?? 0),
  };

  const trendData: TrendPoint[] = trend.rows.map((r) => ({
    key: String(r.bucket),
    label: activeFilters.year
      ? ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"][
          Math.max(0, r.bucket - 1)
        ] ?? String(r.bucket)
      : String(r.bucket),
    valueUsd: Number(r.value),
    weightKg: Number(r.weight),
    records: Number(r.records),
  }));

  const partnerRows: PartnerRow[] = partners.rows.map((r) => ({
    code: r.code,
    name: r.name,
    valueUsd: Number(r.value),
    weightKg: Number(r.weight),
    records: Number(r.records),
    share: totalValue ? (Number(r.value) / totalValue) * 100 : 0,
  }));

  const productRows: ProductRow[] = products.rows.map((r) => ({
    code: r.code,
    description: r.description,
    valueUsd: Number(r.value),
    weightKg: Number(r.weight),
    records: Number(r.records),
    share: totalValue ? (Number(r.value) / totalValue) * 100 : 0,
  }));

  const chapterRows: ChapterRow[] = chapters.rows.map((r) => ({
    code: r.code ?? "—",
    description: r.description ?? "Sin capítulo",
    valueUsd: Number(r.value),
    share: totalValue ? (Number(r.value) / totalValue) * 100 : 0,
  }));

  const mapRows: MapDatum[] = map.rows.map((r) => ({
    code: r.code,
    name: r.name,
    isoNumeric: r.iso_numeric,
    latitude: Number(r.latitude),
    longitude: Number(r.longitude),
    valueUsd: Number(r.value),
    weightKg: Number(r.weight),
    records: Number(r.records),
    share: totalValue ? (Number(r.value) / totalValue) * 100 : 0,
  }));

  const recordRows: RecordRow[] = records.rows.map((r) => ({
    id: r.id,
    year: Number(r.year),
    month: Number(r.month),
    country: r.country,
    product: r.product,
    nandinaCode: r.nandina_code,
    chapter: r.chapter,
    department: r.department,
    customs: r.customs,
    valueUsd: Number(r.value),
    weightKg: Number(r.weight),
  }));

  // Total de la tabla de registros: respeta la búsqueda libre (q) además de los filtros.
  const recordsTotal = Number(recordsCount.rows[0]?.records ?? totalRecords);

  return {
    flow,
    filters: {
      year: activeFilters.year ?? null,
      month: activeFilters.month ?? null,
      country: activeFilters.country ?? null,
      chapter: activeFilters.chapter ?? null,
      department: activeFilters.department ?? null,
      customs: activeFilters.customs ?? null,
      product: activeFilters.product ?? null,
      q: activeFilters.q ?? null,
      page,
    },
    kpis,
    trend: trendData,
    trendMode: activeFilters.year ? "month" : "year",
    partners: partnerRows,
    products: productRows,
    chapters: chapterRows,
    customs: customsOptions.rows.map((r) => ({ value: r.value, label: r.label })),
    map: mapRows,
    records: recordRows.slice(0, pageSize),
    totalRecords: recordsTotal,
    page,
    pageCount: Math.max(1, Math.ceil(recordsTotal / pageSize)),
  };
}

export async function getRecentBatches(limit = 8) {
  return prisma.importBatch.findMany({
    orderBy: { createdAt: "desc" },
    take: limit,
  });
}

export async function getModelStats() {
  return cached("model-stats", 30_000, async () => {
    const result = await pool.query<{
      exports: string;
      imports: string;
      countries: string;
      products: string;
      chapters: string;
      years: string;
    }>(`SELECT
      (SELECT count(*) FROM export_record) AS exports,
      (SELECT count(*) FROM import_record) AS imports,
      (SELECT count(*) FROM country) AS countries,
      (SELECT count(*) FROM nandina) AS products,
      (SELECT count(*) FROM nandina_chapter) AS chapters,
      (SELECT count(DISTINCT year) FROM period) AS years`);
    const row = result.rows[0];
    return {
      exports: Number(row?.exports ?? 0),
      imports: Number(row?.imports ?? 0),
      countries: Number(row?.countries ?? 0),
      products: Number(row?.products ?? 0),
      chapters: Number(row?.chapters ?? 0),
      years: Number(row?.years ?? 0),
    };
  });
}
