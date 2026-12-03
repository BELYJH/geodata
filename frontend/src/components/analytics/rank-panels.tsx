import Link from "next/link";
import { ArrowUpRight, Globe2 } from "lucide-react";
import { FLOWS, type Flow } from "@/lib/constants";
import { formatNumber, formatUsdCompact } from "@/lib/format";
import type { PartnerRow } from "@/types/analytics";
import { cn } from "@/lib/cn";

export function PartnersPanel({
  partners,
  flow,
  queryBase,
}: {
  partners: PartnerRow[];
  flow: Flow;
  queryBase: string;
}) {
  const config = FLOWS[flow];
  const max = Math.max(1, ...partners.map((p) => p.valueUsd));

  return (
    <div className="surface flex flex-col p-5 sm:p-6">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-[15px] font-extrabold tracking-[-0.02em] text-ink-950">
            {flow === "EXPORT" ? "Mercados de destino" : "Mercados de origen"}
          </h2>
          <p className="mt-1 text-[11px] text-ink-500">Socios ordenados por {config.valueShort}</p>
        </div>
        <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-line bg-paper text-ink-500">
          <Globe2 className="h-4 w-4" />
        </span>
      </div>

      {partners.length === 0 ? (
        <Empty />
      ) : (
        <ul className="mt-4 flex flex-1 flex-col gap-0.5">
          {partners.map((partner, index) => {
            const params = new URLSearchParams(queryBase);
            params.set("country", partner.code);
            params.delete("page");
            return (
              <li key={partner.code}>
                <Link
                  href={`?${params.toString()}`}
                  className="group relative block overflow-hidden rounded-lg px-2 py-2 transition hover:bg-paper/70"
                >
                  <span
                    className="absolute inset-y-0 left-0 rounded-lg opacity-[0.10] transition-opacity group-hover:opacity-[0.16]"
                    style={{ width: `${(partner.valueUsd / max) * 100}%`, background: config.color }}
                  />
                  <span className="relative flex items-center gap-3">
                    <span className="w-5 shrink-0 font-mono text-[10px] font-semibold text-ink-300">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    <span className="min-w-0 flex-1 truncate text-[12.5px] font-semibold text-ink-800 group-hover:text-ink-950">
                      {partner.name}
                    </span>
                    <span className="shrink-0 text-right">
                      <span className="block text-[12px] font-bold text-ink-900">
                        {formatUsdCompact(partner.valueUsd)}
                      </span>
                      <span className="block text-[9.5px] font-medium text-ink-400">
                        {partner.share.toFixed(1)}% · {formatNumber(partner.records)} reg.
                      </span>
                    </span>
                    <ArrowUpRight className="h-3 w-3 shrink-0 text-ink-300 opacity-0 transition group-hover:opacity-100" />
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

export function ProductsPanel({
  products,
  flow,
}: {
  products: Array<{
    code: string;
    description: string;
    valueUsd: number;
    weightKg: number;
    records: number;
    share: number;
  }>;
  flow: Flow;
}) {
  const config = FLOWS[flow];
  return (
    <div className="surface p-5 sm:p-6">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-[15px] font-extrabold tracking-[-0.02em] text-ink-950">Productos principales</h2>
          <p className="mt-1 text-[11px] text-ink-500">Partidas NANDINA con mayor {config.valueShort}</p>
        </div>
        <span className="chip border-line bg-paper text-ink-500">Top {products.length}</span>
      </div>

      {products.length === 0 ? (
        <Empty />
      ) : (
        <div className="mt-3 overflow-x-auto">
          <table className="data-table">
            <thead>
              <tr>
                <th className="w-[104px]">NANDINA</th>
                <th>Descripción</th>
                <th className="text-right">Valor</th>
                <th className="w-[86px] text-right">Part.</th>
              </tr>
            </thead>
            <tbody>
              {products.map((product) => (
                <tr key={product.code}>
                  <td className="font-mono text-[11px] font-medium text-ink-500">{product.code}</td>
                  <td>
                    <p className="max-w-[380px] text-[12px] font-semibold leading-snug text-ink-800">
                      {product.description}
                    </p>
                    <p className="mt-0.5 text-[9.5px] text-ink-400">
                      {formatNumber(product.records)} registros
                    </p>
                  </td>
                  <td className="whitespace-nowrap text-right text-[12px] font-bold text-ink-900">
                    {formatUsdCompact(product.valueUsd)}
                  </td>
                  <td className="text-right">
                    <span
                      className={cn("inline-flex min-w-[52px] justify-center rounded-md px-1.5 py-0.5 text-[10px] font-bold", {
                        "bg-teal-50 text-teal-700": flow === "EXPORT",
                        "bg-amber-50 text-amber-700": flow === "IMPORT",
                      })}
                    >
                      {product.share.toFixed(1)}%
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export function ChaptersPanel({
  chapters,
  flow,
}: {
  chapters: Array<{ code: string; description: string; valueUsd: number; share: number }>;
  flow: Flow;
}) {
  const config = FLOWS[flow];
  const max = Math.max(1, ...chapters.map((c) => c.valueUsd));
  return (
    <div className="surface p-5 sm:p-6">
      <h2 className="text-[15px] font-extrabold tracking-[-0.02em] text-ink-950">Capítulos arancelarios</h2>
      <p className="mt-1 text-[11px] text-ink-500">Concentración por capítulo del sistema armonizado</p>

      {chapters.length === 0 ? (
        <Empty />
      ) : (
        <ul className="mt-4 flex flex-col gap-2.5">
          {chapters.map((chapter) => (
            <li key={chapter.code} className="group">
              <div className="flex items-baseline justify-between gap-3">
                <span className="flex min-w-0 items-baseline gap-2">
                  <span className="font-mono text-[10px] font-semibold text-ink-400">{chapter.code}</span>
                  <span className="truncate text-[11.5px] font-semibold text-ink-700">{chapter.description}</span>
                </span>
                <span className="shrink-0 text-[10.5px] font-bold text-ink-600">{chapter.share.toFixed(1)}%</span>
              </div>
              <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-paper">
                <div
                  className="h-full rounded-full transition-all duration-500"
                  style={{
                    width: `${Math.max(2, (chapter.valueUsd / max) * 100)}%`,
                    background: `linear-gradient(90deg, ${config.color}cc, ${config.color})`,
                  }}
                />
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Empty() {
  return (
    <div className="mt-4 flex flex-1 items-center justify-center rounded-xl border border-dashed border-line py-10 text-[12px] text-ink-400">
      Sin datos para los filtros seleccionados
    </div>
  );
}
