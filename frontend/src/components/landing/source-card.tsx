import Link from "next/link";
import { ArrowDownLeft, ArrowRight, ArrowUpRight, Boxes, Globe2 } from "lucide-react";
import { FLOWS, type Flow } from "@/lib/constants";
import { formatDelta, formatNumber, formatUsdCompact } from "@/lib/format";
import type { OverviewFlow } from "@/types/analytics";
import { cn } from "@/lib/cn";

const icons = {
  EXPORT: ArrowUpRight,
  IMPORT: ArrowDownLeft,
};

export function SourceCard({ flow, data }: { flow: Flow; data: OverviewFlow }) {
  const config = FLOWS[flow];
  const Icon = icons[flow];
  const delta = formatDelta(data.valueUsd, data.previousValueUsd);
  const isExport = flow === "EXPORT";

  return (
    <Link
      href={config.route}
      className={cn(
        "group relative flex min-h-[330px] flex-col overflow-hidden rounded-3xl border p-6 shadow-card transition duration-300 hover:-translate-y-1 hover:shadow-lift sm:p-7",
        isExport
          ? "border-teal-200/70 bg-[linear-gradient(135deg,#f2faf7_0%,#fffdf8_48%,#f7f2e4_100%)] hover:border-teal-300"
          : "border-amber-200/70 bg-[linear-gradient(135deg,#fdf6ea_0%,#fffdf8_48%,#f7f1e6_100%)] hover:border-amber-300",
      )}
    >
      <div
        className={cn(
          "pointer-events-none absolute -right-20 -top-24 h-64 w-64 rounded-full blur-2xl",
          isExport ? "bg-teal-300/20" : "bg-amber-300/25",
        )}
      />
      <div className="relative flex items-start justify-between gap-4">
        <div className="flex items-center gap-3">
          <span
            className={cn(
              "flex h-12 w-12 items-center justify-center rounded-2xl border shadow-sm",
              isExport
                ? "border-teal-200 bg-teal-500 text-white"
                : "border-amber-200 bg-amber-500 text-white",
            )}
          >
            <Icon className="h-6 w-6" strokeWidth={2.2} />
          </span>
          <div>
            <p className="eyebrow">{isExport ? "Salida de bienes" : "Ingreso de bienes"}</p>
            <h2 className="mt-0.5 text-[22px] font-extrabold tracking-[-0.02em] text-ink-950">
              {config.label}
            </h2>
          </div>
        </div>
        <span className="chip border-line bg-white/70 text-ink-500">
          {config.valueShort} · {data.latestYear}
        </span>
      </div>

      <div className="relative mt-8">
        <div className="flex flex-wrap items-end gap-x-4 gap-y-1">
          <span className="display-title text-[42px] leading-none sm:text-[48px]">
            {formatUsdCompact(data.valueUsd)}
          </span>
          {delta && (
            <span
              className={cn(
                "mb-1 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold",
                delta.positive ? "bg-teal-100 text-teal-800" : "bg-clay/10 text-clay",
              )}
            >
              {delta.positive ? <ArrowUpRight className="h-3 w-3" /> : <ArrowDownLeft className="h-3 w-3" />}
              {delta.text}
            </span>
          )}
        </div>
        <p className="mt-2 text-[12px] leading-relaxed text-ink-500">{config.description}</p>
      </div>

      <div className="relative mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-line/80 pt-4 text-[12px] text-ink-600">
        <span className="inline-flex items-center gap-1.5 font-semibold text-ink-800">
          <Boxes className="h-3.5 w-3.5 text-ink-400" />
          {formatNumber(data.records)} registros
        </span>
        <span className="inline-flex items-center gap-1.5 font-semibold text-ink-800">
          <Globe2 className="h-3.5 w-3.5 text-ink-400" />
          {formatNumber(data.countries)} socios
        </span>
      </div>

      {data.topCountries.length > 0 && (
        <div className="relative mt-4 flex flex-wrap gap-1.5">
          {data.topCountries.map((country, index) => (
            <span key={country.code} className="chip border-line bg-white/70 text-ink-600">
              <span className="text-[9px] font-bold text-ink-400">0{index + 1}</span>
              {country.name}
            </span>
          ))}
          <span className="chip border-transparent bg-transparent text-ink-400">
            +{Math.max(0, data.countries - data.topCountries.length)} mercados
          </span>
        </div>
      )}

      <div className="relative mt-auto flex items-center gap-2 pt-6">
        <span
          className={cn(
            "inline-flex h-9 items-center gap-2 rounded-xl px-3.5 text-[12px] font-bold text-white transition group-hover:gap-3",
            isExport ? "bg-teal-600 group-hover:bg-teal-700" : "bg-amber-600 group-hover:bg-amber-700",
          )}
        >
          Explorar {config.label.toLowerCase()}
          <ArrowRight className="h-3.5 w-3.5" />
        </span>
        <span className="text-[10px] font-medium uppercase tracking-[0.12em] text-ink-400">
          Serie {data.years} años
        </span>
      </div>
    </Link>
  );
}
