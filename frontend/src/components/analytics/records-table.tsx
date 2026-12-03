"use client";

import { useEffect, useState, useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Search, X } from "lucide-react";
import { FLOWS, type Flow } from "@/lib/constants";
import { formatNumber, formatUsd, monthShort } from "@/lib/format";
import type { RecordRow } from "@/types/analytics";
import { cn } from "@/lib/cn";

export function RecordsTable({
  rows,
  flow,
  page,
  pageCount,
  totalRecords,
  queryBase,
}: {
  rows: RecordRow[];
  flow: Flow;
  page: number;
  pageCount: number;
  totalRecords: number;
  queryBase: string;
}) {
  const config = FLOWS[flow];
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [pending, startTransition] = useTransition();
  const initial = searchParams.get("q") ?? "";
  const [term, setTerm] = useState(initial);

  const apply = (value: string) => {
    const params = new URLSearchParams(searchParams.toString());
    const clean = value.trim();
    if (clean) params.set("q", clean);
    else params.delete("q");
    params.delete("page");
    startTransition(() => {
      router.replace(`${pathname}?${params.toString()}`, { scroll: false });
    });
  };

  // Busca mientras el usuario escribe (con una pequeña pausa).
  useEffect(() => {
    const clean = term.trim();
    if (clean === initial) return;
    const timer = setTimeout(() => apply(clean), 400);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [term, initial]);

  return (
    <div className="surface overflow-hidden">
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-line px-5 py-4 sm:px-6">
        <div>
          <h2 className="text-[15px] font-extrabold tracking-[-0.02em] text-ink-950">Registros</h2>
          <p className="mt-1 text-[11px] text-ink-500">
            {formatNumber(totalRecords)} operaciones · página {page} de {pageCount}
            {initial && (
              <span className="ml-1 font-semibold text-ink-700">
                · buscando «{initial}»
              </span>
            )}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <label
            className={cn(
              "relative block transition-opacity",
              pending && "opacity-70",
            )}
          >
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-300" />
            <input
              value={term}
              onChange={(event) => setTerm(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  apply(term);
                }
                if (event.key === "Escape") {
                  event.preventDefault();
                  setTerm("");
                  apply("");
                }
              }}
              placeholder="Buscar producto, país o NANDINA…"
              aria-label="Buscar en los registros"
              className="h-9 w-full rounded-xl border border-line bg-paper pl-8 pr-8 text-[11.5px] font-medium text-ink-800 outline-none transition placeholder:text-ink-300 focus:border-ink-300 focus:bg-white sm:w-[270px]"
            />
            {term && (
              <button
                type="button"
                onClick={() => {
                  setTerm("");
                  apply("");
                }}
                aria-label="Limpiar búsqueda"
                className="absolute right-2 top-1/2 flex h-5 w-5 -translate-y-1/2 items-center justify-center rounded-md text-ink-400 transition hover:bg-card hover:text-ink-900"
              >
                <X className="h-3 w-3" />
              </button>
            )}
          </label>
          <span className="chip border-line bg-paper text-ink-500">{config.valueShort} descendente</span>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="data-table min-w-[860px]">
          <thead>
            <tr>
              <th className="w-[92px]">Periodo</th>
              <th>Socio</th>
              <th>Producto</th>
              <th className="w-[92px]">NANDINA</th>
              <th className="hidden lg:table-cell">Capítulo</th>
              <th className="hidden xl:table-cell">Aduana</th>
              <th className="text-right">Valor</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr>
                <td colSpan={7} className="py-12 text-center text-[12px] text-ink-400">
                  {initial
                    ? `Sin registros que coincidan con «${initial}».`
                    : "No hay registros para los filtros seleccionados."}
                </td>
              </tr>
            )}
            {rows.map((row) => (
              <tr key={row.id}>
                <td className="whitespace-nowrap">
                  <span className="block text-[11.5px] font-bold text-ink-800">{row.year}</span>
                  <span className="block text-[10px] font-medium text-ink-400">{monthShort(row.month)}</span>
                </td>
                <td>
                  <span className="text-[12px] font-semibold text-ink-800">{row.country}</span>
                </td>
                <td>
                  <p className="max-w-[320px] truncate text-[12px] text-ink-700" title={row.product}>
                    {row.product}
                  </p>
                </td>
                <td className="font-mono text-[10.5px] text-ink-500">{row.nandinaCode}</td>
                <td className="hidden max-w-[190px] lg:table-cell">
                  <span className="block truncate text-[11px] text-ink-500" title={row.chapter ?? undefined}>
                    {row.chapter ?? "—"}
                  </span>
                </td>
                <td className="hidden max-w-[170px] xl:table-cell">
                  <span className="block truncate text-[11px] text-ink-500" title={row.customs ?? undefined}>
                    {row.customs ?? "—"}
                  </span>
                </td>
                <td className="whitespace-nowrap text-right text-[12px] font-bold text-ink-950">
                  {formatUsd(row.valueUsd)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {pageCount > 1 && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-4 py-3 sm:px-5">
          <p className="text-[10px] font-medium uppercase tracking-[0.1em] text-ink-400">
            {formatNumber((page - 1) * 10 + 1)}–{formatNumber(Math.min(page * 10, totalRecords))} de{" "}
            {formatNumber(totalRecords)}
          </p>
          <div className="flex items-center gap-1">
            <PageLink queryBase={queryBase} page={page - 1} disabled={page <= 1}>
              <ChevronLeft className="h-3.5 w-3.5" />
            </PageLink>
            {pageWindow(page, pageCount).map((item, index) =>
              item === "…" ? (
                <span key={`gap-${index}`} className="px-1 text-[11px] text-ink-300">
                  …
                </span>
              ) : (
                <PageLink key={item} queryBase={queryBase} page={item} active={item === page}>
                  {item}
                </PageLink>
              ),
            )}
            <PageLink queryBase={queryBase} page={page + 1} disabled={page >= pageCount}>
              <ChevronRight className="h-3.5 w-3.5" />
            </PageLink>
          </div>
        </div>
      )}
    </div>
  );
}

function PageLink({
  queryBase,
  page,
  active,
  disabled,
  children,
}: {
  queryBase: string;
  page: number;
  active?: boolean;
  disabled?: boolean;
  children: React.ReactNode;
}) {
  if (disabled) {
    return (
      <span className="inline-flex h-7 min-w-7 items-center justify-center rounded-lg px-1.5 text-[11px] font-semibold text-ink-200">
        {children}
      </span>
    );
  }
  const params = new URLSearchParams(queryBase);
  params.set("page", String(page));
  return (
    <Link
      href={`?${params.toString()}`}
      className={cn(
        "inline-flex h-7 min-w-7 items-center justify-center rounded-lg px-1.5 text-[11px] font-bold transition",
        active
          ? "bg-ink-950 text-white"
          : "border border-line bg-card text-ink-600 hover:border-ink-300 hover:text-ink-950",
      )}
      aria-current={active ? "page" : undefined}
    >
      {children}
    </Link>
  );
}

function pageWindow(page: number, pageCount: number): Array<number | "…"> {
  if (pageCount <= 7) return Array.from({ length: pageCount }, (_, i) => i + 1);
  const items: Array<number | "…"> = [1];
  const start = Math.max(2, page - 1);
  const end = Math.min(pageCount - 1, page + 1);
  if (start > 2) items.push("…");
  for (let i = start; i <= end; i++) items.push(i);
  if (end < pageCount - 1) items.push("…");
  items.push(pageCount);
  return items;
}
