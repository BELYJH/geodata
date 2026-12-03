import { promises as fs } from "node:fs";
import { prisma } from "../db/prisma";
import { previewExcel } from "../etl/parse";
import { ensureSource, runImportFromFile } from "../etl/load";
import {
  describeMissingFields,
  missingRequiredFields,
  type Detection,
  type FlowType,
} from "../etl/headers";
import { clearAnalyticsCache } from "../models/analytics.repository";
import type { BatchView } from "../types/analytics";

const MAX_BYTES = 600 * 1024 * 1024;

export class UploadError extends Error {}

const toView = (batch: {
  id: number;
  fileName: string;
  flowType: string;
  status: string;
  stage: string | null;
  rowsTotal: number;
  rowsImported: number;
  rowsSkipped: number;
  error: string | null;
  createdAt: Date;
  finishedAt: Date | null;
}): BatchView => ({
  id: batch.id,
  fileName: batch.fileName,
  flowType: batch.flowType,
  status: batch.status,
  stage: batch.stage,
  rowsTotal: batch.rowsTotal,
  rowsImported: batch.rowsImported,
  rowsSkipped: batch.rowsSkipped,
  error: batch.error,
  createdAt: batch.createdAt.toISOString(),
  finishedAt: batch.finishedAt?.toISOString() ?? null,
});

export interface StoredUpload {
  storedPath: string;
  originalName: string;
  size: number;
}

/**
 * Registra un archivo ya almacenado por multer. El controlador valida el
 * formato, detecta el flujo leyendo las cabeceras y lanza el ETL en segundo
 * plano; la interfaz consulta el estado del lote por id.
 *
 * `expectedFlow` es el flujo de la página desde la que se cargó: si el
 * archivo corresponde a otro flujo, o si no reconoce el formato del INE,
 * se rechaza antes de crear el lote.
 */
export async function registerUpload(
  file: StoredUpload,
  options?: { expectedFlow?: FlowType },
): Promise<BatchView> {
  const original = file.originalName?.trim() || "archivo.xlsx";
  const cleanup = () => fs.unlink(file.storedPath).catch(() => undefined);

  if (!/\.(xlsx|xlsm)$/i.test(original)) {
    await cleanup();
    throw new UploadError("El archivo debe ser un Excel .xlsx del INE.");
  }
  if (file.size === 0) {
    await cleanup();
    throw new UploadError("El archivo está vacío.");
  }
  if (file.size > MAX_BYTES) {
    await cleanup();
    throw new UploadError("El archivo supera el límite de 600 MB.");
  }

  const previous = await prisma.importBatch.findFirst({
    where: {
      fileName: original,
      fileSize: BigInt(file.size),
      status: "COMPLETED",
    },
    select: { id: true },
  });
  if (previous) {
    await cleanup();
    throw new UploadError("Este archivo ya fue importado. El historial conserva la carga anterior.");
  }

  let detection: Detection;
  try {
    detection = await previewExcel(file.storedPath);
  } catch (error) {
    await cleanup();
    const detail = error instanceof Error ? error.message : String(error);
    throw new UploadError(`No se pudo leer la estructura del archivo: ${detail}`);
  }

  const flowType: FlowType = detection.flowType;

  // 1) El archivo debe corresponder al flujo de la página de origen.
  if (options?.expectedFlow && flowType !== options.expectedFlow) {
    await cleanup();
    const found = flowType === "EXPORT" ? "exportaciones" : "importaciones";
    const target = options.expectedFlow === "EXPORT" ? "exportaciones" : "importaciones";
    throw new UploadError(
      `Este archivo corresponde a ${found}, pero lo estás cargando en ${target}. Usa el Excel del INE correspondiente a este flujo.`,
    );
  }

  // 2) Solo se admiten archivos con el formato de columnas del INE.
  if (detection.confidence === "low") {
    await cleanup();
    throw new UploadError(
      "El archivo no coincide con el formato del INE: no se reconocieron las cabeceras de gestión, mes, país, NANDINA y valor.",
    );
  }
  const missing = missingRequiredFields(flowType, detection.map);
  if (missing.length > 0) {
    await cleanup();
    throw new UploadError(
      `El archivo no tiene el formato del INE: faltan columnas obligatorias (${describeMissingFields(missing)}).`,
    );
  }

  const sourceId = await ensureSource();
  const batch = await prisma.importBatch.create({
    data: {
      fileName: original,
      fileSize: BigInt(file.size),
      flowType,
      sourceId,
      status: "PENDING",
      stage: "EN COLA",
    },
  });

  void runImportFromFile(file.storedPath, {
    flowType,
    fileName: original,
    batchId: batch.id,
    deleteSource: true,
  })
    .then(() => clearAnalyticsCache())
    .catch(() => clearAnalyticsCache());

  return toView(batch);
}

export async function listBatches(limit = 14): Promise<BatchView[]> {
  // Los intentos fallidos de un archivo que luego se cargó con éxito quedan
  // fuera del historial visible: no aportan información al usuario.
  const completed = await prisma.importBatch.findMany({
    where: { status: "COMPLETED" },
    select: { fileName: true },
    distinct: ["fileName"],
  });
  const completedNames = completed.map((row) => row.fileName);

  const batches = await prisma.importBatch.findMany({
    where: {
      NOT: {
        status: "FAILED",
        fileName: { in: completedNames },
      },
    },
    orderBy: { createdAt: "desc" },
    take: limit,
  });
  return batches.map(toView);
}

export async function getBatch(id: number): Promise<BatchView | null> {
  if (!Number.isFinite(id) || id <= 0) return null;
  const batch = await prisma.importBatch.findUnique({ where: { id } });
  return batch ? toView(batch) : null;
}

export async function countBatches(): Promise<{ total: number; completed: number; failed: number }> {
  const [total, completed, failed] = await Promise.all([
    prisma.importBatch.count(),
    prisma.importBatch.count({ where: { status: "COMPLETED" } }),
    prisma.$queryRaw<Array<{ count: bigint }>>`
      SELECT count(*)::bigint AS count
      FROM import_batch b
      WHERE b.status = 'FAILED'
        AND NOT EXISTS (
          SELECT 1 FROM import_batch c
          WHERE c.file_name = b.file_name AND c.status = 'COMPLETED'
        )`,
  ]);
  return { total, completed, failed: Number(failed[0]?.count ?? 0) };
}
