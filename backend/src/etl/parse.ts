import ExcelJS from "exceljs";
import { createWriteStream, promises as fs } from "node:fs";
import path from "node:path";
import type { HeaderMap } from "./headers";
import {
  detectFromHeaders,
  hintFromFileName,
  isLikelyHeader,
  type Detection,
  type FlowType,
} from "./headers";

export const EXPORT_COLUMNS = [
  "year",
  "month",
  "flow_code",
  "flow_name",
  "customs_code",
  "customs_name",
  "country_code",
  "country_name",
  "zone_code",
  "zone_name",
  "bloc_name",
  "transport_code",
  "transport_name",
  "route_code",
  "route_name",
  "department_code",
  "department_name",
  "nandina_code",
  "nandina_description",
  "chapter_code",
  "chapter_description",
  "section_code",
  "section_description",
  "cuci_code",
  "cuci_description",
  "gce_code",
  "gce_description",
  "ciiu_code",
  "ciiu_description",
  "activity_classification",
  "activity_code",
  "activity_description",
  "tnt_code",
  "tnt_description",
  "tnt_group",
  "gross_weight",
  "net_weight",
  "fine_weight",
  "fob_value",
] as const;

export const IMPORT_COLUMNS = [
  "year",
  "month",
  "customs_code",
  "customs_name",
  "department_code",
  "department_name",
  "route_code",
  "route_name",
  "transport_code",
  "transport_name",
  "country_code",
  "country_name",
  "zone_name",
  "bloc_name",
  "nandina_code",
  "nandina_description",
  "chapter_code",
  "chapter_description",
  "section_code",
  "section_description",
  "gce_code",
  "gce_description",
  "cuode_code",
  "cuode_description",
  "ciiu_code",
  "ciiu_description",
  "cuci_code",
  "cuci_description",
  "gross_weight",
  "cif_usd",
  "fob_usd",
  "cif_bob",
  "duties_bob",
] as const;

export interface ParseResult {
  flowType: FlowType;
  detection: Detection;
  csvPath: string;
  headers: string[];
  rowsRead: number;
  rowsValid: number;
  rowsSkipped: number;
  sample: unknown[][];
}

const text = (value: unknown): string | null => {
  if (value === null || value === undefined) return null;
  if (typeof value === "object") {
    const v = value as Record<string, unknown>;
    if (Array.isArray(v.richText)) {
      return v.richText.map((r: { text?: string }) => r.text ?? "").join("").trim() || null;
    }
    if ("text" in v) return String(v.text ?? "").trim() || null;
    if ("result" in v) return text(v.result);
    if (value instanceof Date) return value.toISOString();
  }
  const s = String(value).replace(/\u00a0/g, " ").replace(/\s+/g, " ").trim();
  return s.length ? s : null;
};

const code = (value: unknown, width?: number): string | null => {
  let s = text(value);
  if (!s) return null;
  s = s.replace(/\.0+$/, "");
  if (/^\d+$/.test(s) && width) s = s.padStart(width, "0");
  return s;
};

const numeric = (value: unknown): number | null => {
  if (value === null || value === undefined || value === "") return null;
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  let s = String(value).replace(/\u00a0/g, " ").replace(/\s/g, "").trim();
  if (!s) return null;
  if (/^\(.*\)$/.test(s)) s = `-${s.slice(1, -1)}`;
  // Formato 1.234,56 → 1234.56
  if (/^-?\d{1,3}(\.\d{3})+(,\d+)?$/.test(s)) {
    s = s.replace(/\./g, "").replace(",", ".");
  } else {
    s = s.replace(/,/g, ".");
  }
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
};

const int = (value: unknown): number | null => {
  const n = numeric(value);
  return n === null ? null : Math.trunc(n);
};

const csv = (value: unknown): string => {
  if (value === null || value === undefined || value === "") return "";
  const s = String(value);
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

const flowParts = (value: unknown): { code: string | null; name: string | null } => {
  const raw = text(value);
  if (!raw) return { code: null, name: null };
  const m = raw.match(/^(\d+)\s*(.*)$/);
  if (!m) return { code: null, name: raw };
  return { code: m[1], name: m[2].trim() || m[1] };
};

const yearFromFile = (filePath: string): number | null => {
  const m = path.basename(filePath).match(/(19|20)\d{2}/);
  return m ? Number(m[0]) : null;
};

interface SheetHeader {
  headerRow: number;
  headers: unknown[];
  detection: Detection;
}

type SheetLike = AsyncIterable<ExcelJS.Row> & { name?: string };

async function findHeader(
  worksheet: SheetLike,
  fileName: string,
): Promise<{ header: SheetHeader; iterator: AsyncIterator<ExcelJS.Row> } | null> {
  const hint = hintFromFileName(fileName);
  const iterator = worksheet[Symbol.asyncIterator]();
  const buffered: ExcelJS.Row[] = [];

  for (let i = 0; i < 15; i++) {
    const next = await iterator.next();
    if (next.done) break;
    buffered.push(next.value);
    const values = (next.value.values as unknown[]).slice(1);
    if (!isLikelyHeader(values)) continue;
    const detection = detectFromHeaders(values, hint, {
      headerRow: next.value.number,
      sheetName: worksheet.name ?? "Hoja",
    });
    // Un encabezado INE real debe mapear al menos 6 campos canónicos.
    if (Object.keys(detection.map).length < 6) continue;
    return {
      header: {
        headerRow: next.value.number,
        headers: values,
        detection,
      },
      iterator,
    };
  }
  return null;
}

export async function parseExcelToCsv(
  filePath: string,
  options?: {
    flowType?: FlowType;
    tmpDir?: string;
    onProgress?: (rowsRead: number, rowsValid: number) => void;
    maxRows?: number;
  },
): Promise<ParseResult> {
  const fileName = path.basename(filePath);
  const yearFallback = yearFromFile(filePath);
  const reader = new ExcelJS.stream.xlsx.WorkbookReader(filePath, {
    sharedStrings: "cache",
    hyperlinks: "ignore",
    styles: "ignore",
    worksheets: "emit",
  });

  let selected: { worksheet: SheetLike; header: SheetHeader; iterator: AsyncIterator<ExcelJS.Row> } | null = null;

  for await (const worksheet of reader) {
    const found = await findHeader(worksheet, fileName);
    if (found) {
      selected = { worksheet, header: found.header, iterator: found.iterator };
      break;
    }
  }

  if (!selected) {
    throw new Error(
      "No se reconoce la estructura del archivo. Debe ser un archivo INE de exportaciones o importaciones.",
    );
  }

  let detection = selected.header.detection;
  if (options?.flowType && options.flowType !== detection.flowType) {
    // El usuario forzó el flujo: re-mapear las columnas con ese flujo.
    detection = detectFromHeaders(selected.header.headers, options.flowType, {
      headerRow: selected.header.headerRow,
      sheetName: selected.worksheet.name ?? "Hoja",
    });
    if (Object.keys(detection.map).length < 6) {
      throw new Error("El archivo no contiene las columnas necesarias para el flujo seleccionado.");
    }
  }

  const flowType = detection.flowType;
  const map: HeaderMap = detection.map;
  const tmpDir = options?.tmpDir ?? path.join(process.cwd(), ".tmp");
  await fs.mkdir(tmpDir, { recursive: true });
  const csvPath = path.join(
    tmpDir,
    `${flowType.toLowerCase()}-${Date.now()}-${Math.random().toString(36).slice(2)}.csv`,
  );
  const out = createWriteStream(csvPath, { encoding: "utf8" });

  let rowsRead = 0;
  let rowsValid = 0;
  let rowsSkipped = 0;
  const sample: unknown[][] = [];

  const get = (rowValues: unknown[], field: string): unknown => {
    const idx = map[field];
    return idx === undefined ? null : rowValues[idx];
  };

  const write = async (fields: Array<string | number | null>) => {
    if (!out.write(fields.map(csv).join(",") + "\n")) {
      await new Promise<void>((resolve) => out.once("drain", () => resolve()));
    }
  };

  for await (const row of { [Symbol.asyncIterator]: () => selected!.iterator }) {
    if (row.number <= selected.header.headerRow) continue;
    const values = (row.values as unknown[]).slice(1);
    if (!values.some((v) => text(v) !== null)) continue;
    if (isLikelyHeader(values)) continue;

    rowsRead++;
    const year = int(get(values, "year")) ?? yearFallback;
    const month = int(get(values, "month")) ?? 0;
    const countryCode = code(get(values, "countryCode"), 3);
    const nandinaCode = code(get(values, "nandinaCode"), 10);
    const countryName = text(get(values, "countryName")) ?? countryCode;
    const nandinaDescription = text(get(values, "nandinaDescription")) ?? nandinaCode;

    if (!year || year < 1900 || year > 2100 || !countryCode || !nandinaCode || nandinaCode.length < 2) {
      rowsSkipped++;
      continue;
    }

    const chapterCode =
      code(get(values, "chapterCode"), 2) ?? (nandinaCode.length >= 2 ? nandinaCode.slice(0, 2) : null);

    if (flowType === "EXPORT") {
      const flow = flowParts(get(values, "flowRaw"));
      const deptCode = code(get(values, "departmentCode"), 2);
      const fields: Array<string | number | null> = [
        year,
        month < 0 || month > 12 ? 0 : month,
        flow.code,
        flow.name,
        code(get(values, "customsCode"), 3),
        text(get(values, "customsName")),
        countryCode,
        countryName,
        code(get(values, "zoneCode")),
        text(get(values, "zoneName")),
        text(get(values, "blocName")),
        code(get(values, "transportCode"), 2),
        text(get(values, "transportName")),
        code(get(values, "routeCode"), 3),
        text(get(values, "routeName")),
        deptCode,
        text(get(values, "departmentName")),
        nandinaCode,
        nandinaDescription,
        chapterCode,
        text(get(values, "chapterDescription")),
        code(get(values, "sectionCode"), 2),
        text(get(values, "sectionDescription")),
        code(get(values, "cuciCode")),
        text(get(values, "cuciDescription")),
        code(get(values, "gceCode")),
        text(get(values, "gceDescription")),
        code(get(values, "ciiuCode")),
        text(get(values, "ciiuDescription")),
        text(get(values, "activityClassification")),
        code(get(values, "activityCode")),
        text(get(values, "activityDescription")),
        code(get(values, "tntCode")),
        text(get(values, "tntDescription")),
        text(get(values, "tntGroup")),
        numeric(get(values, "grossWeight")),
        numeric(get(values, "netWeight")),
        numeric(get(values, "fineWeight")),
        numeric(get(values, "fobValue")) ?? 0,
      ];
      await write(fields);
    } else {
      const deptCode = code(get(values, "departmentCode"), 2);
      const fields: Array<string | number | null> = [
        year,
        month < 0 || month > 12 ? 0 : month,
        code(get(values, "customsCode"), 3),
        text(get(values, "customsName")),
        deptCode,
        text(get(values, "departmentName")),
        code(get(values, "routeCode"), 3),
        text(get(values, "routeName")),
        code(get(values, "transportCode"), 2),
        text(get(values, "transportName")),
        countryCode,
        countryName,
        text(get(values, "zoneName")),
        text(get(values, "blocName")),
        nandinaCode,
        nandinaDescription,
        chapterCode,
        null,
        null,
        null,
        code(get(values, "gceCode")),
        text(get(values, "gceDescription")),
        code(get(values, "cuodeCode"), 3),
        text(get(values, "cuodeDescription")),
        code(get(values, "ciiuCode")),
        text(get(values, "ciiuDescription")),
        code(get(values, "cuciCode")),
        text(get(values, "cuciDescription")),
        numeric(get(values, "grossWeight")),
        numeric(get(values, "cifUsd")) ?? 0,
        numeric(get(values, "fobUsd")) ?? 0,
        numeric(get(values, "cifBob")) ?? 0,
        numeric(get(values, "dutiesBob")) ?? 0,
      ];
      await write(fields);
    }

    rowsValid++;
    if (sample.length < 5) sample.push(values);
    if (rowsValid % 5000 === 0) options?.onProgress?.(rowsRead, rowsValid);
    if (options?.maxRows && rowsValid >= options.maxRows) break;
  }

  out.end();
  await new Promise<void>((resolve, reject) => {
    out.once("finish", () => resolve());
    out.once("error", reject);
  });

  return {
    flowType,
    detection: { ...detection, confidence: detection.confidence },
    csvPath,
    headers: selected.header.headers.map((h) => String(h ?? "")),
    rowsRead,
    rowsValid,
    rowsSkipped,
    sample,
  };
}

/** Lee solo el encabezado para previsualizar/detectar sin procesar todo el archivo. */
export async function previewExcel(filePath: string): Promise<Detection> {
  const fileName = path.basename(filePath);
  const hint = hintFromFileName(fileName);
  const reader = new ExcelJS.stream.xlsx.WorkbookReader(filePath, {
    sharedStrings: "cache",
    hyperlinks: "ignore",
    styles: "ignore",
    worksheets: "emit",
  });

  // Recorre TODAS las hojas: algunos libros del INE traen primero un
  // diccionario o un resumen pivotado y los microdatos en la segunda hoja
  // (p. ej. "exp_1993" o "exp_2020"). Solo se recurre a la pista del nombre
  // cuando ninguna hoja contiene una cabecera reconocible.
  let firstSheet = "";
  for await (const worksheet of reader) {
    if (!firstSheet) firstSheet = (worksheet as SheetLike).name ?? "Hoja";
    const found = await findHeader(worksheet, fileName);
    if (found) return { ...found.header.detection, confidence: found.header.detection.confidence };
  }

  if (hint) {
    return detectFromHeaders([], hint, { headerRow: 0, sheetName: firstSheet });
  }
  throw new Error("El archivo no contiene hojas legibles.");
}
