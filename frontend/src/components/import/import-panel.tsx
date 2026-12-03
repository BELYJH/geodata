"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  FileSpreadsheet,
  Loader2,
  UploadCloud,
  X,
} from "lucide-react";
import { FLOWS, type Flow } from "@/lib/constants";
import type { BatchView } from "@/types/analytics";
import { cn } from "@/lib/cn";

const STAGES: Array<{ key: string; label: string; pct: number }> = [
  { key: "EN COLA", label: "En cola", pct: 4 },
  { key: "LEYENDO", label: "Leyendo Excel", pct: 28 },
  { key: "COPIANDO", label: "Cargando a PostgreSQL", pct: 58 },
  { key: "NORMALIZANDO", label: "Normalizando dimensiones", pct: 84 },
  { key: "COMPLETADO", label: "Completado", pct: 100 },
];

const formatBytes = (bytes: number): string => {
  if (bytes >= 1024 * 1024 * 1024) return `${(bytes / 1024 / 1024 / 1024).toFixed(1)} GB`;
  if (bytes >= 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
  if (bytes >= 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${bytes} B`;
};

type Phase = "idle" | "uploading" | "processing" | "done" | "error";

export function ImportPanel({ expectedFlow }: { expectedFlow?: Flow }) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const targetConfig = expectedFlow ? FLOWS[expectedFlow] : null;

  const [file, setFile] = useState<File | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [phase, setPhase] = useState<Phase>("idle");
  const [uploadPct, setUploadPct] = useState(0);
  const [batch, setBatch] = useState<BatchView | null>(null);
  const [error, setError] = useState<string | null>(null);

  const stopPolling = useCallback(() => {
    if (pollRef.current) {
      clearInterval(pollRef.current);
      pollRef.current = null;
    }
  }, []);

  useEffect(() => stopPolling, [stopPolling]);

  const pick = (next: File | null) => {
    if (!next) return;
    if (!/\.(xlsx|xlsm)$/i.test(next.name)) {
      setError("Formato no admitido. Usa un archivo .xlsx del INE.");
      return;
    }
    setError(null);
    setBatch(null);
    setPhase("idle");
    setFile(next);
  };

  const reset = () => {
    stopPolling();
    setFile(null);
    setBatch(null);
    setError(null);
    setUploadPct(0);
    setPhase("idle");
    if (inputRef.current) inputRef.current.value = "";
  };

  const startPolling = useCallback(
    (id: number) => {
      stopPolling();
      pollRef.current = setInterval(async () => {
        try {
          const response = await fetch(`/api/imports/${id}`, { cache: "no-store" });
          if (!response.ok) return;
          const data = (await response.json()) as { batch: BatchView };
          setBatch(data.batch);
          if (data.batch.status === "COMPLETED") {
            stopPolling();
            setPhase("done");
            router.refresh();
          } else if (data.batch.status === "FAILED") {
            stopPolling();
            setPhase("error");
            setError(data.batch.error ?? "La importación falló.");
            router.refresh();
          }
        } catch {
          // reintento silencioso en el siguiente tick
        }
      }, 1200);
    },
    [router, stopPolling],
  );

  const upload = () => {
    if (!file) return;
    setPhase("uploading");
    setUploadPct(0);
    setError(null);

    const form = new FormData();
    form.append("file", file);
    if (expectedFlow) form.append("expectedFlow", expectedFlow);

    const xhr = new XMLHttpRequest();
    xhr.open("POST", "/api/imports");
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) {
        setUploadPct(Math.round((event.loaded / event.total) * 100));
      }
    };
    xhr.onload = () => {
      try {
        const payload = JSON.parse(xhr.responseText) as { batch?: BatchView; error?: string };
        if (xhr.status >= 200 && xhr.status < 300 && payload.batch) {
          setBatch(payload.batch);
          setPhase("processing");
          startPolling(payload.batch.id);
          router.refresh();
        } else {
          setPhase("error");
          setError(payload.error ?? "No se pudo iniciar la importación.");
        }
      } catch {
        setPhase("error");
        setError("Respuesta inválida del servidor.");
      }
    };
    xhr.onerror = () => {
      setPhase("error");
      setError("Se interrumpió la conexión durante la carga.");
    };
    xhr.send(form);
  };

  const stage = STAGES.find((s) => s.key === batch?.stage) ?? STAGES[0];
  const flow = (batch?.flowType as Flow | undefined) ?? null;
  const progress =
    phase === "uploading"
      ? Math.max(2, uploadPct * 0.12)
      : phase === "done"
        ? 100
        : batch?.status === "PROCESSING"
          ? stage.pct
          : phase === "processing"
            ? 4
            : 0;

  return (
    <div className="surface overflow-hidden">
      <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-ink-950 text-white">
            <UploadCloud className="h-4 w-4" />
          </span>
          <div>
            <h2 className="text-[15px] font-extrabold tracking-[-0.02em] text-ink-950">Cargar microdatos</h2>
            <p className="text-[11px] text-ink-500">
              {targetConfig
                ? `Excel anual del INE · destino: ${targetConfig.label}`
                : "Excel anual del INE · detección automática del flujo"}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          {targetConfig && (
            <span
              className="chip"
              style={{
                borderColor: `${targetConfig.color}40`,
                background: `${targetConfig.color}12`,
                color: targetConfig.color,
              }}
            >
              Solo {targetConfig.label}
            </span>
          )}
          <span className="chip border-line bg-paper text-ink-500">.xlsx</span>
        </div>
      </div>

      <div className="p-5">
        {phase === "done" && batch ? (
          <ResultPanel batch={batch} onReset={reset} />
        ) : phase === "processing" || phase === "uploading" ? (
          <div>
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-line bg-paper text-ink-600">
                <FileSpreadsheet className="h-5 w-5" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13px] font-bold text-ink-900">{file?.name}</p>
                <p className="mt-0.5 text-[10.5px] font-medium text-ink-400">
                  {file ? formatBytes(file.size) : ""}
                  {flow ? ` · detectado como ${FLOWS[flow].label}` : ""}
                </p>
              </div>
              <Loader2 className="h-4 w-4 shrink-0 animate-spin text-ink-400" />
            </div>

            <div className="mt-5">
              <div className="flex items-baseline justify-between">
                <p className="text-[11px] font-bold text-ink-700">
                  {phase === "uploading" ? "Subiendo archivo" : stage.label}
                </p>
                <p className="font-mono text-[11px] font-semibold text-ink-400">
                  {phase === "uploading" ? `${uploadPct}%` : `${Math.round(progress)}%`}
                </p>
              </div>
              <div className="mt-2 h-2 overflow-hidden rounded-full bg-paper">
                <div
                  className="relative h-full overflow-hidden rounded-full bg-gradient-to-r from-teal-500 to-teal-600 transition-[width] duration-500"
                  style={{ width: `${Math.max(3, progress)}%` }}
                >
                  <span className="absolute inset-0 animate-sweep bg-gradient-to-r from-transparent via-white/40 to-transparent" />
                </div>
              </div>
              <div className="mt-3 grid grid-cols-5 gap-1">
                {STAGES.slice(0, 4).map((item) => {
                  const active = STAGES.findIndex((s) => s.key === stage.key) >= STAGES.indexOf(item);
                  return (
                    <div key={item.key} className="flex flex-col gap-1">
                      <span
                        className={cn("h-0.5 rounded-full transition-colors", active ? "bg-teal-500" : "bg-line")}
                      />
                      <span
                        className={cn(
                          "truncate text-[8.5px] font-semibold uppercase tracking-[0.06em]",
                          active ? "text-ink-600" : "text-ink-300",
                        )}
                      >
                        {item.label}
                      </span>
                    </div>
                  );
                })}
              </div>
              {batch && batch.rowsTotal > 0 && (
                <p className="mt-4 text-[10.5px] font-medium text-ink-400">
                  {batch.rowsImported.toLocaleString("es-BO")} de {batch.rowsTotal.toLocaleString("es-BO")}{" "}
                  filas procesadas
                </p>
              )}
              <p className="mt-3 text-[10px] leading-relaxed text-ink-400">
                Puedes cerrar esta página: la carga continúa en el servidor y queda registrada en el
                historial.
              </p>
            </div>
          </div>
        ) : (
          <>
            <div
              onDragOver={(event) => {
                event.preventDefault();
                setDragOver(true);
              }}
              onDragLeave={() => setDragOver(false)}
              onDrop={(event) => {
                event.preventDefault();
                setDragOver(false);
                pick(event.dataTransfer.files?.[0] ?? null);
              }}
              onClick={() => inputRef.current?.click()}
              role="button"
              tabIndex={0}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") inputRef.current?.click();
              }}
              className={cn(
                "flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-5 py-9 text-center transition",
                dragOver
                  ? "border-teal-400 bg-teal-50/60"
                  : "border-line bg-paper/40 hover:border-ink-300 hover:bg-paper/70",
              )}
            >
              <span
                className={cn(
                  "flex h-12 w-12 items-center justify-center rounded-2xl border shadow-sm transition",
                  dragOver ? "border-teal-300 bg-white text-teal-600" : "border-line bg-card text-ink-500",
                )}
              >
                <UploadCloud className="h-5 w-5" />
              </span>
              {file ? (
                <>
                  <p className="mt-3 max-w-full truncate text-[13px] font-bold text-ink-900">{file.name}</p>
                  <p className="mt-1 text-[10.5px] font-medium text-ink-400">
                    {formatBytes(file.size)} · listo para importar
                  </p>
                </>
              ) : (
                <>
                  <p className="mt-3 text-[13px] font-bold text-ink-800">
                    {targetConfig
                      ? `Arrastra el Excel de ${targetConfig.label.toLowerCase()} del INE o haz clic aquí`
                      : "Arrastra un archivo del INE o haz clic aquí"}
                  </p>
                  <p className="mt-1 text-[10.5px] font-medium text-ink-400">
                    {targetConfig
                      ? "Formato INE .xlsx · se valida el flujo antes de cargar"
                      : "Exportaciones o importaciones · formato .xlsx"}
                  </p>
                </>
              )}
              <input
                ref={inputRef}
                type="file"
                accept=".xlsx,.xlsm"
                className="hidden"
                onChange={(event) => pick(event.target.files?.[0] ?? null)}
              />
            </div>

            {error && (
              <div className="mt-3 flex items-start gap-2 rounded-xl border border-clay/25 bg-clay/5 px-3 py-2.5 text-[11px] font-medium text-clay">
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <div className="mt-4 flex items-center justify-end gap-3">
              <div className="flex gap-2">
                {file && (
                  <button type="button" onClick={reset} className="btn-ghost h-9 px-2.5 text-[11px]">
                    <X className="h-3.5 w-3.5" />
                    Quitar
                  </button>
                )}
                <button
                  type="button"
                  onClick={upload}
                  disabled={!file}
                  className="btn-primary h-9 px-3.5 text-[11.5px]"
                >
                  <UploadCloud className="h-3.5 w-3.5" />
                  Importar archivo
                </button>
              </div>
            </div>
          </>
        )}

        {phase === "error" && batch && (
          <div className="mt-4">
            <div className="flex items-start gap-2 rounded-xl border border-clay/25 bg-clay/5 px-3 py-2.5 text-[11px] font-medium text-clay">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <div>
                <p className="font-bold">La importación no se completó</p>
                <p className="mt-0.5 break-words">{error}</p>
              </div>
            </div>
            <button type="button" onClick={reset} className="btn-ghost mt-3 h-9 text-[11px]">
              Intentar con otro archivo
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

function ResultPanel({ batch, onReset }: { batch: BatchView; onReset: () => void }) {
  const flow = batch.flowType as Flow;
  const config = FLOWS[flow] ?? FLOWS.EXPORT;
  return (
    <div>
      <div className="flex items-start gap-3 rounded-2xl border border-teal-200 bg-teal-50/70 p-4">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-teal-600 text-white">
          <CheckCircle2 className="h-5 w-5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[13px] font-extrabold text-teal-900">Archivo integrado correctamente</p>
          <p className="mt-0.5 truncate text-[10.5px] font-medium text-teal-800/70">{batch.fileName}</p>
          <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[10.5px] font-semibold text-teal-900/80">
            <span>{batch.rowsImported.toLocaleString("es-BO")} filas importadas</span>
            <span>{config.label}</span>
            {batch.rowsSkipped > 0 && <span>{batch.rowsSkipped.toLocaleString("es-BO")} omitidas</span>}
          </div>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <Link href={config.route} className="btn-primary h-9 text-[11.5px]">
          Ver {config.label.toLowerCase()}
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
        <button type="button" onClick={onReset} className="btn-ghost h-9 text-[11.5px]">
          Importar otro archivo
        </button>
      </div>
    </div>
  );
}
