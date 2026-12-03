/**
 * Detección y mapeo de cabeceras del INE.
 *
 * Los archivos del INE no son homogéneos: entre 1992 y 2024 cambian
 * títulos, se agregan columnas (aduana, tratado de comercio) y se
 * renombran campos. El mapeo se hace por significado, nunca por posición.
 */

export type FlowType = "EXPORT" | "IMPORT";

export type HeaderMap = Record<string, number>;

const clean = (value: unknown): string =>
  String(value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

const has = (h: string, ...parts: string[]) => parts.every((p) => h.includes(p));

const EXPORT_EXPORT_PATTERNS: Array<[string, (h: string) => boolean]> = [
  ["year", (h) => h === "GESTION" || h.startsWith("GESTION DE REFERENCIA") || h === "ANIO" || h === "ANO"],
  ["month", (h) => h.startsWith("MES DE REFERENCIA") || h === "MES"],
  ["customsCode", (h) => h === "ADUANA DE DESTINO" || h === "ADUANA"],
  ["customsName", (h) => h.includes("DESPACHANTE DE ADUANA")],
  ["flowRaw", (h) => h.includes("FLUJO QUE DESCRIBE") || h === "FLUJO"],
  [
    "countryCode",
    (h) => !h.includes("DESCRIPCION") && (h.includes("CODIGO PAIS DE DESTINO") || h === "CODIGO PAIS" || h === "PAIS"),
  ],
  [
    "countryName",
    (h) => h.includes("DESCRIPCION CODIGO PAIS DE DESTINO") || h === "DESPAIS" || h === "DESPAI",
  ],
  ["zoneCode", (h) => h.includes("CODIGO DE ZONA GEOECONOMICA") || h === "CODIGO ZONA"],
  [
    "zoneName",
    (h) =>
      h.includes("DESCRIPCION DE ZONA GEOECONOMICA") ||
      h.includes("DESCRIPCION ZONAS GEOECONOMICAS") ||
      h === "DESZON",
  ],
  ["blocName", (h) => h.includes("OTRAS ZONAS")],
  ["transportCode", (h) => !h.includes("DESCRIPCION") && (h.includes("CODIGO MEDIO") || h === "MEDIO" || h === "MEDI")],
  [
    "transportName",
    (h) => h.includes("DESCRIPCION CODIDO MEDIO") || h.includes("DESCRIPCION CODIGO MEDIO") || h === "DESMED" || h === "DESMEDI",
  ],
  ["routeCode", (h) => !h.includes("DESCRIPCION") && (h.includes("CODIGO VIA") || h === "VIA" || h === "VIASAL")],
  ["routeName", (h) => h.includes("DESCRIPCION CODIGO VIA") || h === "DESVIA"],
  [
    "departmentCode",
    (h) => !h.includes("DESCRIPCION") && (h.includes("CODIGO DEPARTAMENTO") || h.includes("CODIGO DEPTAMENTO") || h === "DEPTO"),
  ],
  [
    "departmentName",
    (h) =>
      h.includes("DESCRIPCION CODIGO DEPARTAMENTO") ||
      h.includes("DESCRIPCION CODIGO DEPTAMENTO") ||
      h === "DESDEPTO" ||
      h === "DESDEP",
  ],
  [
    "nandinaCode",
    (h) => h.includes("NANDINA") && !h.includes("DESCRIPCION") && !h.includes("DESCRICION"),
  ],
  ["nandinaDescription", (h) => h === "DESNAN" || (h.includes("DESCRIPCION") && h.includes("NANDINA"))],
  [
    "chapterCode",
    (h) => (h.includes("CAPITULO") && !h.includes("DESCRIPCION") && !h.includes("DESCRICION")) || h === "CAP",
  ],
  ["chapterDescription", (h) => h.includes("DESCRICION DEL CAPITULO") || h.includes("DESCRIPCION DEL CAPITULO")],
  [
    "sectionCode",
    (h) => (h.includes("SECCION") && !h.includes("DESCRIPCION")) || h === "SECC",
  ],
  ["sectionDescription", (h) => h.includes("DESCRIPCION SECCION")],
  [
    "cuciCode",
    (h) => (h.includes("CUCI") && !h.includes("DESCRIPCION") && !h.includes("DESCRICION")) || h === "CUCIR3",
  ],
  ["cuciDescription", (h) => (h.includes("CUCI") && h.includes("DESCRIPCION")) || h === "DESCUCI"],
  [
    "gceCode",
    (h) => (h.includes("GRANDES CATEGORIAS") && !h.includes("DESCRIPCION")) || h === "GCER3",
  ],
  ["gceDescription", (h) => (h.includes("GRANDES CATEGORIAS") && h.includes("DESCRIPCION")) || h === "DESGCE"],
  [
    "ciiuCode",
    (h) => (h.includes("CIIU") && !h.includes("DESCRIPCION") && !h.includes("DESCRICION")) || h === "CIIUR3",
  ],
  ["ciiuDescription", (h) => (h.includes("CIIU") && h.includes("DESCRIPCION")) || h === "DESCIIU"],
  ["activityClassification", (h) => h.includes("CLASIFICACION POR ACTIVIDAD")],
  ["activityCode", (h) => !h.includes("DESCRIPCION") && h.includes("CODIGO DEL PRODUCTO DE LA ACTIVIDAD")],
  ["activityDescription", (h) => h.includes("DESCRIPCION CODIGO DEL PRODUCTO DE LA ACTIVIDAD")],
  [
    "tntCode",
    (h) => !h.includes("DESCRIPCION") && h.includes("TRADICIONALES NO TRADICIONALES") && h.includes("CODIGO"),
  ],
  ["tntDescription", (h) => h.includes("DESCRIPCION") && h.includes("TNT")],
  ["tntGroup", (h) => h.includes("CLASIFICACION DE PRODUCTOS TNT")],
  ["grossWeight", (h) => h.includes("PESO BRUTO") || h === "KILBRU" || h === "KILOS" || h === "KILO"],
  ["netWeight", (h) => h.includes("PESO NETO")],
  ["fineWeight", (h) => h.includes("PESO FINO")],
  ["fobValue", (h) => h.includes("VALOR FOB") || h === "FOB"],
];

const IMPORT_PATTERNS: Array<[string, (h: string) => boolean]> = [
  ["year", (h) => h === "GESTION" || h.startsWith("GESTION DE REFERENCIA") || h === "ANIO" || h === "ANO"],
  ["month", (h) => h.startsWith("MES DE REFERENCIA") || h === "MES"],
  [
    "customsCode",
    (h) => !h.includes("DESCRIPCION") && (h === "ADUANA" || h.includes("CODIGO DE ADUANA") || h.includes("CODIGO ADUANA")),
  ],
  [
    "customsName",
    (h) => h === "DESADU" || h.includes("DESCRIPCION CODIGO ADUANA") || h.includes("DESCRIPCION ADUANA"),
  ],
  [
    "departmentCode",
    (h) => !h.includes("DESCRIPCION") && (h === "DEPTO" || h.includes("CODIGO DEPARTAMENTO") || h.includes("CODIGO DEPTAMENTO")),
  ],
  [
    "departmentName",
    (h) => h === "DESDEPTO" || h === "DESDEP" || h.includes("DESCRIPCION CODIGO DEPARTAMENTO") || h.includes("DESCRIPCION CODIGO DEPTAMENTO"),
  ],
  ["routeCode", (h) => !h.includes("DESCRIPCION") && (h === "VIA" || h.includes("CODIGO VIA") || h.includes("CODIGO DE VIA"))],
  ["routeName", (h) => h === "DESVIA" || h.includes("DESCRIPCION CODIGO VIA") || h.includes("DESCRIPCION VIA")],
  ["transportCode", (h) => !h.includes("DESCRIPCION") && (h === "MEDIO" || h.includes("CODIGO MEDIO") || h.includes("CODIGO DE MEDIO"))],
  ["transportName", (h) => h === "DESMED" || h.includes("DESCRIPCION CODIGO MEDIO") || h.includes("DESCRIPCION MEDIO")],
  [
    "countryCode",
    (h) => !h.includes("DESCRIPCION") && (h === "PAIS" || h.includes("CODIGO PAIS DE ORIGEN") || h.includes("CODIGO PAIS")),
  ],
  ["countryName", (h) => h === "DESPAI" || h === "DESPAIS" || h.includes("DESCRIPCION CODIGO PAIS")],
  ["zoneName", (h) => h === "DESZON" || h.includes("DESCRIPCION ZONAS GEOECONOMICAS")],
  ["blocName", (h) => h.includes("OTRAS ZONAS")],
  [
    "nandinaCode",
    (h) => h.includes("NANDINA") && !h.includes("DESCRIPCION") && !h.includes("DESCRICION"),
  ],
  ["nandinaDescription", (h) => h === "DESNAN" || (h.includes("DESCRIPCION") && h.includes("NANDINA"))],
  [
    "gceCode",
    (h) => (h.includes("GRANDES CATEGORIAS") && !h.includes("DESCRIPCION")) || h === "GCER3",
  ],
  ["gceDescription", (h) => (h.includes("GRANDES CATEGORIAS") && h.includes("DESCRIPCION")) || h === "DESGCE"],
  ["cuodeCode", (h) => !h.includes("DESCRIPCION") && (h === "CUODE" || (h.includes("USO O DESTINO") && h.includes("CODIGO")))],
  ["cuodeDescription", (h) => h === "DESCUO" || (h.includes("DESCRIPCION") && h.includes("CUODE"))],
  [
    "ciiuCode",
    (h) => (h.includes("CIIU") && !h.includes("DESCRIPCION") && !h.includes("DESCRICION")) || h === "CIIUR3",
  ],
  ["ciiuDescription", (h) => (h.includes("CIIU") && h.includes("DESCRIPCION")) || h === "DESCIIU"],
  [
    "cuciCode",
    (h) => (h.includes("CUCI") && !h.includes("DESCRIPCION") && !h.includes("DESCRICION")) || h === "CUCIR3",
  ],
  ["cuciDescription", (h) => (h.includes("CUCI") && h.includes("DESCRIPCION")) || h === "DESCUCI"],
  ["grossWeight", (h) => h.includes("PESO BRUTO") || h === "KILBRU" || h === "KILOS" || h === "KILO"],
  ["cifUsd", (h) => h === "FRO" || h.includes("CIF FRONTERA DOLARES")],
  ["fobUsd", (h) => h === "FOB" || (h.includes("VALOR FOB") && h.includes("DOLARES"))],
  ["cifBob", (h) => h === "ADU" || h.includes("CIF FRONTERA BOLIVIANOS")],
  ["dutiesBob", (h) => h === "PAG" || h.includes("GRAVAMENES PAGADOS")],
];

export const EXPORT_FIELDS = EXPORT_EXPORT_PATTERNS.map(([field]) => field);
export const IMPORT_FIELDS = IMPORT_PATTERNS.map(([field]) => field);

/** Columnas mínimas que debe reconocer un Excel del INE para cada flujo. */
export const REQUIRED_FIELDS: Record<FlowType, string[]> = {
  EXPORT: ["year", "month", "nandinaCode", "countryCode", "fobValue"],
  IMPORT: ["year", "month", "nandinaCode", "countryCode", "cifUsd"],
};

const FIELD_LABELS: Record<string, string> = {
  year: "gestión",
  month: "mes",
  nandinaCode: "partida NANDINA",
  countryCode: "país",
  fobValue: "valor FOB",
  cifUsd: "valor CIF",
};

/** Devuelve las columnas obligatorias que no se reconocieron en el archivo. */
export function missingRequiredFields(flowType: FlowType, map: HeaderMap): string[] {
  return REQUIRED_FIELDS[flowType].filter((field) => map[field] === undefined);
}

export function describeMissingFields(missing: string[]): string {
  return missing.map((field) => FIELD_LABELS[field] ?? field).join(", ");
}

export function mapHeaders(rawHeaders: unknown[], flowType: FlowType): HeaderMap {
  const patterns = flowType === "EXPORT" ? EXPORT_EXPORT_PATTERNS : IMPORT_PATTERNS;
  const normalized = Array.from(rawHeaders, (h) => clean(h));
  const map: HeaderMap = {};

  for (const [field, test] of patterns) {
    if (map[field] !== undefined) continue;
    const index = normalized.findIndex((h, i) => h.length > 0 && !Object.values(map).includes(i) && test(h));
    if (index !== -1) map[field] = index;
  }
  return map;
}

export function scoreHeaders(rawHeaders: unknown[], flowType: FlowType): number {
  const required =
    flowType === "EXPORT"
      ? ["year", "month", "nandinaCode", "countryCode", "fobValue"]
      : ["year", "month", "nandinaCode", "countryCode", "cifUsd"];
  const map = mapHeaders(rawHeaders, flowType);
  let score = required.filter((f) => map[f] !== undefined).length * 2;

  const normalized = Array.from(rawHeaders, (h) => clean(h)).join(" ");
  if (flowType === "EXPORT") {
    if (normalized.includes("FLUJO QUE DESCRIBE")) score += 3;
    if (normalized.includes("PESO NETO")) score += 1;
    if (normalized.includes("ADUANA DE DESTINO")) score += 1;
  } else {
    if (normalized.includes("CUODE")) score += 2;
    if (normalized.includes("FRO")) score += 1;
    if (normalized.includes("KILBRU")) score += 1;
    if (normalized.includes("PAG")) score += 1;
  }
  return score;
}

export interface Detection {
  flowType: FlowType;
  confidence: "high" | "medium" | "low";
  exportScore: number;
  importScore: number;
  headerRow: number;
  headers: string[];
  map: HeaderMap;
  sheetName: string;
}

export function detectFromHeaders(
  headers: unknown[],
  hint?: FlowType,
  meta?: { headerRow?: number; sheetName?: string },
): Detection {
  const exportScore = scoreHeaders(headers, "EXPORT");
  const importScore = scoreHeaders(headers, "IMPORT");
  let flowType: FlowType;
  if (Math.abs(exportScore - importScore) < 2 && hint) {
    flowType = hint;
  } else {
    flowType = exportScore >= importScore ? "EXPORT" : "IMPORT";
  }
  const best = Math.max(exportScore, importScore);
  const gap = Math.abs(exportScore - importScore);
  const confidence = best >= 12 && gap >= 4 ? "high" : best >= 8 ? "medium" : "low";
  return {
    flowType,
    confidence,
    exportScore,
    importScore,
    headerRow: meta?.headerRow ?? 1,
    headers: headers.map((h) => String(h ?? "")),
    map: mapHeaders(headers, flowType),
    sheetName: meta?.sheetName ?? "",
  };
}

export function hintFromFileName(fileName: string): FlowType | undefined {
  const name = clean(fileName);
  if (name.includes("EXPORT")) return "EXPORT";
  if (name.includes("IMPORT")) return "IMPORT";
  return undefined;
}

export function isLikelyHeader(row: unknown[]): boolean {
  const nonEmpty = row.filter((v) => String(v ?? "").trim().length > 0).length;
  if (nonEmpty < 8) return false;
  const e = scoreHeaders(row, "EXPORT");
  const i = scoreHeaders(row, "IMPORT");
  return Math.max(e, i) >= 8;
}
