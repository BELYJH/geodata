import Link from "next/link";
import { ArrowLeft, ArrowUpRight, UploadCloud } from "lucide-react";
import { FLOWS } from "@/lib/constants";
import type { Analytics, FilterOptions } from "@/types/analytics";
import { MapBoard } from "@/components/analytics/map-board";
import { RecordsTable } from "@/components/analytics/records-table";
import { cn } from "@/lib/cn";

export function FlowDashboard({
  analytics,
  options,
  baseParams,
  recordsOnly = false,
}: {
  analytics: Analytics;
  options: FilterOptions;
  baseParams: string;
  recordsOnly?: boolean;
}) {
  const { flow } = analytics;
  const config = FLOWS[flow];
  const isExport = flow === "EXPORT";
  const other = isExport ? FLOWS.IMPORT : FLOWS.EXPORT;
  const activeFilters = [
    analytics.filters.country,
    analytics.filters.chapter,
    analytics.filters.department,
    analytics.filters.customs,
    analytics.filters.product,
    analytics.filters.month,
  ].filter(Boolean).length;
  const activeYear = analytics.filters.year ?? options.latestYear;
  const partialYear = options.partialYears.includes(activeYear);

  // Registros de todos los socios (sin el filtro de país) en una ventana nueva.
  const recordsParams = new URLSearchParams(baseParams);
  recordsParams.delete("country");
  recordsParams.delete("mapAction");
  recordsParams.delete("page");
  recordsParams.set("records", "1");
  const recordsHref = `${config.route}?${recordsParams.toString()}`;

  if (recordsOnly) {
    return (
      <main className="container-page py-8">
        <Link
          href={`${config.route}${baseParams ? `?${baseParams}` : ""}`}
          className="mb-4 inline-flex h-9 items-center gap-2 rounded-xl border border-line bg-card px-3 text-[11px] font-bold text-ink-700 shadow-sm transition hover:border-ink-300 hover:bg-white hover:text-ink-950 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500/40"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Volver al mapa
        </Link>
        <RecordsTable
          rows={analytics.records}
          flow={flow}
          page={analytics.page}
          pageCount={analytics.pageCount}
          totalRecords={analytics.totalRecords}
          queryBase={baseParams ? `${baseParams}&records=1` : "records=1"}
        />
      </main>
    );
  }

  return (
    <div className="pb-12">
      <section
        className={cn(
          "relative overflow-hidden border-b",
          isExport
            ? "border-teal-100 bg-[linear-gradient(180deg,#eef8f4_0%,rgba(246,243,234,0)_100%)]"
            : "border-amber-100 bg-[linear-gradient(180deg,#fcf4e6_0%,rgba(246,243,234,0)_100%)]",
        )}
      >
        <div className="container-page pt-7 sm:pt-9">
          {/* El contenido se alinea con los extremos de la tarjeta del mapa */}
          <div className="sm:-mx-6 lg:-mx-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-ink-400">
              <Link href="/" className="transition hover:text-ink-800">
                Fuentes
              </Link>
              <span className="text-ink-200">/</span>
              <span className={isExport ? "text-teal-700" : "text-amber-700"}>{config.label}</span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href={`/importar?flow=${flow}`}
                className="inline-flex h-9 items-center gap-2 rounded-xl bg-ink-950 px-3.5 text-[11px] font-bold text-white shadow-sm transition hover:bg-ink-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500/40"
              >
                <UploadCloud className="h-3.5 w-3.5" />
                Importar Excel
              </Link>
              <Link
                href={`${other.route}${baseParams ? `?${baseParams}` : ""}`}
                aria-label={`Cambiar a ${other.label.toLowerCase()}`}
                className={cn(
                  "group inline-flex items-center gap-2 rounded-full border border-transparent p-1 text-[10px] font-bold shadow-sm transition focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500/40",
                  isExport
                    ? "bg-teal-50/80 text-teal-900 hover:bg-teal-100/80"
                    : "bg-amber-50/80 text-amber-900 hover:bg-amber-100/80",
                )}
              >
                <span className={cn("rounded-full px-2 py-1.5 transition", isExport ? "bg-white shadow-sm" : "text-ink-400")}>Exportaciones</span>
                <span className="relative h-6 w-11 rounded-full bg-ink-950/10 p-0.5" aria-hidden="true">
                  <span className={cn("absolute top-0.5 h-5 w-5 rounded-full shadow-sm transition-all duration-200", isExport ? "left-0.5 bg-teal-600" : "left-[22px] bg-amber-600")} />
                </span>
                <span className={cn("rounded-full px-2 py-1.5 transition", !isExport ? "bg-white shadow-sm" : "text-ink-400")}>Importaciones</span>
              </Link>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap items-end justify-between gap-6">
            <div className="animate-fade-up">
              <h1 className="display-title text-[40px] leading-[1.02] sm:text-[52px]">
                {config.label}
              </h1>
              <p className="mt-2 max-w-xl text-[12.5px] leading-relaxed text-ink-500">
                {isExport
                  ? "Origen boliviano, destino internacional: valor, volumen y estructura por partida arancelaria."
                  : "Procedencia internacional, ingreso boliviano: valor CIF, peso bruto y estructura de compras."}
              </p>
            </div>
          </div>

          <div className="mt-7">
            {partialYear && (
              <p className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-[10px] font-semibold text-amber-700">
                Gestión parcial: los valores corresponden a los meses disponibles del archivo.
              </p>
            )}
            {activeFilters > 0 && (
              <p className={cn("text-[10px] font-medium text-ink-400", partialYear && "mt-2")}>
                {activeFilters} filtro{activeFilters > 1 ? "s" : ""} adicional{activeFilters > 1 ? "es" : ""} aplicado
                {activeFilters > 1 ? "s" : ""} sobre la gestión {analytics.filters.year}.
              </p>
            )}
          </div>
          </div>
        </div>
      </section>

      <section className="container-page pt-6">
        {/* La tarjeta del mapa rompe el margen del contenedor para ganar ancho */}
        <div className="surface -mx-4 overflow-hidden p-2 sm:-mx-6 lg:-mx-8">
          <div className="flex flex-wrap items-end justify-between gap-2 px-1.5 pb-3">
            <div>
              <h2 className="text-[15px] font-extrabold tracking-[-0.02em] text-ink-950">
                Geografía del flujo
              </h2>
              <p className="mt-1 text-[11px] text-ink-500">
                {isExport ? "Destinos de exportación" : "Orígenes de importación"} · tamaño por monto
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="chip border-line bg-paper text-ink-500">
                {analytics.map.length} con coordenadas
              </span>
              <a
                href={recordsHref}
                target="_blank"
                rel="noreferrer"
                title="Abrir la tabla de registros de todos los socios en una ventana nueva"
                className="inline-flex h-8 items-center gap-1.5 rounded-xl border border-line bg-white px-3 text-[11px] font-bold text-ink-700 shadow-sm transition hover:border-ink-300 hover:text-ink-950 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500/40"
              >
                Ver todos los registros
                <ArrowUpRight className="h-3.5 w-3.5 text-ink-400" />
              </a>
            </div>
          </div>
          <MapBoard analytics={analytics} flow={flow} queryBase={baseParams} options={options} />
        </div>

      </section>
    </div>
  );
}
