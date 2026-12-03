import "./env";
import express, { type NextFunction, type Request, type RequestHandler, type Response } from "express";
import cors from "cors";
import { existsSync, mkdirSync } from "node:fs";
import path from "node:path";
import multer from "multer";
import { getModelStats, getOverview } from "./models/analytics.repository";
import { loadAnalyticsPage } from "./controllers/analytics.controller";
import {
  countBatches,
  getBatch,
  listBatches,
  registerUpload,
  UploadError,
} from "./controllers/imports.controller";
import { prisma } from "./db/prisma";
import { pool } from "./db/pg";
import type { Flow } from "./types/analytics";

const PORT = Number(process.env.BACKEND_PORT ?? 4000);
const UPLOAD_DIR = path.resolve(__dirname, "../../.tmp/uploads");
const MAX_BYTES = 600 * 1024 * 1024;
const CORS_ORIGINS = (process.env.CORS_ORIGIN ?? "http://localhost:3000")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

if (!existsSync(UPLOAD_DIR)) mkdirSync(UPLOAD_DIR, { recursive: true });

const app = express();
app.disable("x-powered-by");
app.use(cors({ origin: CORS_ORIGINS }));
app.use(express.json({ limit: "1mb" }));

const asyncHandler =
  (handler: (req: Request, res: Response) => Promise<unknown>): RequestHandler =>
  (req, res, next) => {
    Promise.resolve(handler(req, res)).catch(next);
  };

const asFlow = (value: string): Flow | null => {
  const flow = value.toUpperCase();
  return flow === "EXPORT" || flow === "IMPORT" ? flow : null;
};

const upload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, done) => done(null, UPLOAD_DIR),
    filename: (_req, file, done) => {
      const safe = file.originalname
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-zA-Z0-9._ -]+/g, "_")
        .replace(/\s+/g, "_")
        .slice(-140);
      done(null, `${Date.now()}-${safe || "archivo.xlsx"}`);
    },
  }),
  limits: { fileSize: MAX_BYTES, files: 1 },
  fileFilter: (_req, file, done) => {
    if (!/\.(xlsx|xlsm)$/i.test(file.originalname)) {
      done(new UploadError("El archivo debe ser un Excel .xlsx del INE."));
      return;
    }
    done(null, true);
  },
});

app.get("/api/health", (_req, res) => {
  res.json({ status: "ok", service: "comex-backend" });
});

app.get(
  "/api/overview",
  asyncHandler(async (_req, res) => {
    res.json(await getOverview());
  }),
);

app.get(
  "/api/analytics/:flow",
  asyncHandler(async (req, res) => {
    const flow = asFlow(String(req.params.flow));
    if (!flow) {
      res.status(400).json({ error: "Flujo no válido. Usa EXPORT o IMPORT." });
      return;
    }
    const filters = req.query as Record<string, string | string[] | undefined>;
    const { analytics, options } = await loadAnalyticsPage(flow, filters);
    res.json({ analytics, options });
  }),
);

app.get(
  "/api/model/stats",
  asyncHandler(async (_req, res) => {
    res.json(await getModelStats());
  }),
);

app.get(
  "/api/imports",
  asyncHandler(async (req, res) => {
    const limit = Number(req.query.limit ?? 20);
    const [batches, counts] = await Promise.all([
      listBatches(Number.isFinite(limit) && limit > 0 ? Math.min(limit, 100) : 20),
      countBatches(),
    ]);
    res.json({ batches, counts });
  }),
);

app.post(
  "/api/imports",
  upload.single("file"),
  asyncHandler(async (req, res) => {
    if (!req.file) {
      res.status(400).json({ error: "Adjunta un archivo Excel en el campo «file»." });
      return;
    }
    const rawFlow = typeof req.body?.expectedFlow === "string" ? req.body.expectedFlow.toUpperCase() : "";
    const expectedFlow = rawFlow === "EXPORT" || rawFlow === "IMPORT" ? rawFlow : undefined;
    const batch = await registerUpload(
      {
        storedPath: req.file.path,
        originalName: req.file.originalname,
        size: req.file.size,
      },
      { expectedFlow },
    );
    res.status(202).json({ batch });
  }),
);

app.get(
  "/api/imports/:id",
  asyncHandler(async (req, res) => {
    const batch = await getBatch(Number(req.params.id));
    if (!batch) {
      res.status(404).json({ error: "Carga no encontrada." });
      return;
    }
    res.json({ batch });
  }),
);

app.use((error: unknown, _req: Request, res: Response, _next: NextFunction) => {
  if (error instanceof UploadError) {
    res.status(422).json({ error: error.message });
    return;
  }
  if (error instanceof multer.MulterError) {
    const message =
      error.code === "LIMIT_FILE_SIZE"
        ? "El archivo supera el límite de 600 MB."
        : "No se pudo recibir el archivo.";
    res.status(422).json({ error: message });
    return;
  }
  const message = error instanceof Error ? error.message : "Error inesperado del servidor.";
  console.error("[api]", error);
  res.status(500).json({ error: message });
});

const server = app.listen(PORT, () => {
  console.log(`[api] GEODATA backend en http://localhost:${PORT}`);
});

const shutdown = async () => {
  server.close();
  await Promise.allSettled([pool.end(), prisma.$disconnect()]);
  process.exit(0);
};

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
