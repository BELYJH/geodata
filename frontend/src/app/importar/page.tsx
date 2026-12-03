import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, Clock3 } from "lucide-react";
import { ImportPanel } from "@/components/import/import-panel";
import { ImportReport } from "@/components/import/import-report";
import { getImportsPage } from "@/lib/api";
import { FLOWS, type Flow } from "@/lib/constants";
import { formatNumber } from "@/lib/format";
import { cn } from "@/lib/cn";
import type { BatchView } from "@/types/analytics";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Importar datos · GEODATA",
  description: "Carga de microdatos de comercio exterior del INE con detección automática del flujo.",
};

export default async function ImportarPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const rawFlow = (Array.isArray(params.flow) ? params.flow[0] : params.flow)?.toUpperCase();
  const expectedFlow: Flow | undefined =
    rawFlow === "EXPORT" || rawFlow === "IMPORT" ? rawFlow : undefined;

  const [batches, counts] = await getImportsPage(20).then((data) => [data.batches, data.counts] as const);

  return (
    <div className="pb-12">
      <section className="border-b border-line bg-[linear-gradient(180deg,#f1f6f1_0%,rgba(246,243,234,0)_100%)]">
        <div className="container-page pt-8 sm:pt-10">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-ink-400">
              <Link href="/" className="transition hover:text-ink-800">
                Fuentes
              </Link>
              <span className="text-ink-200">/</span>
              <span className="text-ink-700">Carga de datos</span>
            </div>
            <Link
              href={expectedFlow ? FLOWS[expectedFlow].route : "/"}
              className="inline-flex h-9 items-center gap-2 rounded-xl border border-line bg-card px-3.5 text-[11px] font-bold text-ink-700 shadow-sm transition hover:border-ink-300 hover:bg-white hover:text-ink-950 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500/40"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Atrás
            </Link>
          </div>
          <div className="mt-4 flex flex-wrap items-end justify-between gap-5">
            <div>
              <h1 className="display-title text-[38px] leading-[1.03] sm:text-[46px]">
                Importar archivos del INE
              </h1>
              <p className="mt-2 max-w-2xl text-[12.5px] leading-relaxed text-ink-500">
                El sistema identifica si el archivo corresponde a exportaciones o importaciones a partir de
                sus cabeceras, valida que sea un Excel del INE del flujo seleccionado, lo normaliza y lo
                incorpora al modelo relacional.
              </p>
            </div>
            <ImportReport
              total={counts.total}
              completed={counts.completed}
              failed={counts.failed}
            />
          </div>
        </div>
      </section>

      <section className="container-page grid gap-4 pt-6 lg:grid-cols-[1.15fr_0.85fr]">
        <div className="flex flex-col gap-4">
          <ImportPanel expectedFlow={expectedFlow} />
        </div>

        <div className="surface overflow-hidden">
          <div className="flex items-center justify-between border-b border-line px-5 py-4">
            <div>
              <h2 className="text-[15px] font-extrabold tracking-[-0.02em] text-ink-950">Historial de cargas</h2>
              <p className="mt-1 text-[11px] text-ink-500">Últimos archivos procesados</p>
            </div>
            <Clock3 className="h-4 w-4 text-ink-300" />
          </div>

          {batches.length === 0 ? (
            <div className="px-5 py-14 text-center text-[12px] text-ink-400">
              Aún no se ha importado ningún archivo.
            </div>
          ) : (
            <ul className="divide-y divide-line/70 lg:max-h-[600px] lg:overflow-y-auto">
              {batches.map((batch) => (
                <BatchRow key={batch.id} batch={batch} />
              ))}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
}

function BatchRow({ batch }: { batch: BatchView }) {
  const flow = (batch.flowType as Flow) ?? "EXPORT";
  const config = FLOWS[flow] ?? FLOWS.EXPORT;
  const status = statusStyle(batch.status);
  const when = new Date(batch.createdAt);
  const dateLabel = new Intl.DateTimeFormat("es-BO", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(when);

  return (
    <li className="flex items-start gap-3 px-4 py-3">
      <span
        className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border text-[10px] font-extrabold"
        style={{ borderColor: `${config.color}33`, background: `${config.color}12`, color: config.color }}
      >
        {flow === "EXPORT" ? "EXP" : "IMP"}
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[11.5px] font-bold text-ink-800" title={batch.fileName}>
          {batch.fileName}
        </p>
        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[9.5px] font-medium text-ink-400">
          <span className={cn("inline-flex items-center gap-1 rounded-full border px-1.5 py-0.5 font-bold", status.className)}>
            <span className={cn("h-1 w-1 rounded-full", status.dot)} />
            {status.label}
          </span>
          <span>{dateLabel}</span>
          {batch.status === "COMPLETED" && <span>{formatNumber(batch.rowsImported)} filas</span>}
          {batch.status === "PROCESSING" && <span>{batch.stage?.toLowerCase()}</span>}
        </div>
        {batch.error && (
          <p className="mt-1 line-clamp-2 text-[9.5px] leading-relaxed text-clay/80">{batch.error}</p>
        )}
      </div>
    </li>
  );
}

function statusStyle(status: string) {
  switch (status) {
    case "COMPLETED":
      return { label: "Completada", className: "border-teal-200 bg-teal-50 text-teal-700", dot: "bg-teal-500" };
    case "FAILED":
      return { label: "Fallida", className: "border-clay/25 bg-clay/5 text-clay", dot: "bg-clay" };
    case "PROCESSING":
      return { label: "Procesando", className: "border-amber-200 bg-amber-50 text-amber-700", dot: "bg-amber-500 animate-pulse" };
    default:
      return { label: "En cola", className: "border-line bg-paper text-ink-500", dot: "bg-ink-300" };
  }
}
