"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Check, ChevronLeft, ChevronRight, Search } from "lucide-react";
import { MONTHS } from "@/lib/format";
import type { Analytics, FilterOptions, Option } from "@/types/analytics";
import { cn } from "@/lib/cn";

type Filters = Analytics["filters"];

export function useFilterNav() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [pending, startTransition] = useTransition();

  const apply = (updates: Record<string, string | null>) => {
    const params = new URLSearchParams(searchParams.toString());
    for (const [key, value] of Object.entries(updates)) {
      if (value) params.set(key, value);
      else params.delete(key);
    }
    params.delete("page");
    startTransition(() => {
      router.replace(`${pathname}?${params.toString()}`, { scroll: false });
    });
  };

  return { apply, pending };
}

function PanelFooter({
  pending,
  accent,
  onClose,
}: {
  pending: boolean;
  accent: string;
  onClose: () => void;
}) {
  return (
    <div className="mt-auto flex shrink-0 items-center justify-between gap-2 border-t border-line/70 bg-paper/60 px-3 py-2">
      <span className="inline-flex items-center gap-1.5 text-[9px] font-semibold text-ink-400">
        <span
          className="h-1.5 w-1.5 rounded-full transition-opacity"
          style={{ background: accent, opacity: pending ? 0.35 : 1 }}
        />
        {pending ? "Actualizando…" : "Cambios en vivo"}
      </span>
      <button
        type="button"
        onClick={onClose}
        className="inline-flex h-7 items-center rounded-lg bg-ink-950 px-4 text-[10.5px] font-bold text-white transition hover:bg-ink-800"
      >
        OK
      </button>
    </div>
  );
}

const optionBase =
  "flex w-full items-center gap-1.5 rounded-lg px-2 py-1.5 text-left text-[10.5px] font-semibold leading-tight transition";

export function YearFilterMini({
  options,
  filters,
  accent,
  onApplied,
}: {
  options: FilterOptions;
  filters: Filters;
  accent: string;
  onApplied: () => void;
}) {
  const { apply, pending } = useFilterNav();
  const years = useMemo(() => [...options.years].sort((a, b) => a - b), [options.years]);
  const minYear = years[0] ?? options.latestYear;
  const maxYear = years[years.length - 1] ?? options.latestYear;
  const [year, setYear] = useState(filters.year ?? options.latestYear);
  const [month, setMonth] = useState(filters.month ? String(filters.month) : "");
  const [yearOpen, setYearOpen] = useState(false);

  useEffect(() => {
    if (filters.year) setYear(filters.year);
    setMonth(filters.month ? String(filters.month) : "");
  }, [filters.year, filters.month]);

  const select = (nextYear: number, nextMonth: string) => {
    setYear(nextYear);
    setMonth(nextMonth);
    apply({ year: String(nextYear), month: nextMonth || null });
  };

  const stepYear = (delta: number) => {
    const next = Math.min(maxYear, Math.max(minYear, year + delta));
    if (next !== year) select(next, month);
  };

  const partial = options.partialYears.includes(year);

  return (
    <div className="flex h-full flex-col">
      <div className="min-h-0 flex-1 overflow-auto p-3">
        <div className="flex items-center justify-between gap-1 rounded-xl border border-line/70 bg-paper/60 px-1.5 py-1.5">
          <button
            type="button"
            onClick={() => stepYear(-1)}
            disabled={year <= minYear}
            aria-label="Gestión anterior"
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-ink-500 transition hover:bg-card hover:text-ink-950 disabled:opacity-30"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setYearOpen((value) => !value)}
            aria-expanded={yearOpen}
            className="min-w-0 flex-1 rounded-lg px-1 py-0.5 text-center transition hover:bg-card/70"
          >
            <span className="numeric block text-[17px] font-extrabold leading-none text-ink-950">
              {year}
            </span>
            <span className="mt-0.5 block truncate text-[8px] font-bold uppercase tracking-[0.12em] text-ink-400">
              {partial ? "gestión parcial" : "gestión"} · {yearOpen ? "elegir" : "cambiar"}
            </span>
          </button>
          <button
            type="button"
            onClick={() => stepYear(1)}
            disabled={year >= maxYear}
            aria-label="Gestión siguiente"
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-ink-500 transition hover:bg-card hover:text-ink-950 disabled:opacity-30"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>

        {yearOpen ? (
          <div className="mt-2 grid grid-cols-6 gap-1">
            {[...years].reverse().map((value) => {
              const active = value === year;
              return (
                <button
                  key={value}
                  type="button"
                  onClick={() => {
                    select(value, month);
                    setYearOpen(false);
                  }}
                  className={cn(
                    "numeric flex h-7 items-center justify-center rounded-lg text-[9.5px] font-bold transition",
                    active ? "text-white" : "bg-paper text-ink-600 hover:bg-white hover:text-ink-950",
                  )}
                  style={active ? { background: accent } : undefined}
                >
                  {value}
                </button>
              );
            })}
          </div>
        ) : (
          <>
            <div className="mt-2 grid grid-cols-4 gap-1">
              {MONTHS.map((name, index) => {
                const value = String(index + 1);
                const active = month === value;
                return (
                  <button
                    key={name}
                    type="button"
                    onClick={() => select(year, value)}
                    className={cn(
                      "flex h-8 items-center justify-center rounded-lg text-[10px] font-bold transition",
                      active ? "text-white" : "bg-paper text-ink-600 hover:bg-white hover:text-ink-950",
                    )}
                    style={active ? { background: accent } : undefined}
                  >
                    {name.slice(0, 3)}
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              onClick={() => select(year, "")}
              className={cn(
                "mt-1 flex h-8 w-full items-center justify-center rounded-lg text-[10px] font-bold transition",
                month === "" ? "text-white" : "bg-paper text-ink-600 hover:bg-white hover:text-ink-950",
              )}
              style={month === "" ? { background: accent } : undefined}
            >
              Todos los meses
            </button>
          </>
        )}
      </div>
      <PanelFooter pending={pending} accent={accent} onClose={onApplied} />
    </div>
  );
}

export function ChapterFilterMini({
  options,
  filters,
  accent,
  onApplied,
}: {
  options: FilterOptions;
  filters: Filters;
  accent: string;
  onApplied: () => void;
}) {
  const { apply, pending } = useFilterNav();
  const [chapter, setChapter] = useState(filters.chapter ?? "");
  const [search, setSearch] = useState("");

  useEffect(() => {
    setChapter(filters.chapter ?? "");
  }, [filters.chapter]);

  const select = (value: string) => {
    setChapter(value);
    apply({ chapter: value || null });
  };

  const rows = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return options.chapters;
    return options.chapters.filter(
      (c) => c.value.toLowerCase().includes(term) || c.label.toLowerCase().includes(term),
    );
  }, [options.chapters, search]);

  return (
    <div className="flex h-full flex-col">
      <div className="shrink-0 border-b border-line/60 p-2.5">
        <label className="relative block">
          <Search className="pointer-events-none absolute left-2 top-1/2 h-3 w-3 -translate-y-1/2 text-ink-300" />
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Buscar capítulo…"
            className="h-7 w-full rounded-lg border border-line bg-paper pl-7 pr-2 text-[10.5px] font-medium text-ink-800 outline-none placeholder:text-ink-300 focus:border-ink-300"
          />
        </label>
      </div>

      <div className="min-h-0 flex-1 space-y-0.5 overflow-auto p-2">
        <button
          type="button"
          onClick={() => select("")}
          className={cn(optionBase, chapter === "" ? "text-white" : "text-ink-700 hover:bg-paper")}
          style={chapter === "" ? { background: accent } : undefined}
        >
          Todos los capítulos
        </button>
        {rows.map((c) => {
          const active = chapter === c.value;
          return (
            <button
              key={c.value}
              type="button"
              onClick={() => select(c.value)}
              className={cn(optionBase, active ? "text-white" : "text-ink-700 hover:bg-paper")}
              style={active ? { background: accent } : undefined}
            >
              <span className="numeric shrink-0 text-[10px] font-bold">{c.value}</span>
              <span className="min-w-0 flex-1 truncate">{c.label}</span>
              {active && <Check className="h-3 w-3 shrink-0" />}
            </button>
          );
        })}
        {rows.length === 0 && (
          <p className="px-2 py-3 text-[10.5px] text-ink-400">Sin coincidencias.</p>
        )}
      </div>

      <PanelFooter pending={pending} accent={accent} onClose={onApplied} />
    </div>
  );
}

export function DepartmentFilterMini({
  options,
  filters,
  accent,
  onApplied,
}: {
  options: FilterOptions;
  filters: Filters;
  accent: string;
  onApplied: () => void;
}) {
  const { apply, pending } = useFilterNav();
  const [department, setDepartment] = useState(filters.department ?? "");

  useEffect(() => {
    setDepartment(filters.department ?? "");
  }, [filters.department]);

  const select = (value: string) => {
    setDepartment(value);
    apply({ department: value || null });
  };

  return (
    <div className="flex h-full flex-col">
      <div className="min-h-0 flex-1 space-y-0.5 overflow-auto p-2">
        <button
          type="button"
          onClick={() => select("")}
          className={cn(
            optionBase,
            department === "" ? "text-white" : "text-ink-700 hover:bg-paper",
          )}
          style={department === "" ? { background: accent } : undefined}
        >
          Todos los departamentos
        </button>
        {options.departments.map((d) => {
          const active = department === d.value;
          return (
            <button
              key={d.value}
              type="button"
              onClick={() => select(d.value)}
              className={cn(optionBase, active ? "text-white" : "text-ink-700 hover:bg-paper")}
              style={active ? { background: accent } : undefined}
            >
              <span className="min-w-0 flex-1 truncate">{d.label}</span>
              {active && <Check className="h-3 w-3 shrink-0" />}
            </button>
          );
        })}
      </div>
      <PanelFooter pending={pending} accent={accent} onClose={onApplied} />
    </div>
  );
}

/**
 * Aduanas disponibles con los filtros activos: si hay un país elegido, la
 * lista muestra solo las aduanas por las que pasa el comercio con ese país.
 */
export function CustomsFilterMini({
  options,
  filters,
  accent,
  onApplied,
}: {
  options: Option[];
  filters: Filters;
  accent: string;
  onApplied: () => void;
}) {
  const { apply, pending } = useFilterNav();
  const [customs, setCustoms] = useState(filters.customs ?? "");
  const [search, setSearch] = useState("");

  useEffect(() => {
    setCustoms(filters.customs ?? "");
  }, [filters.customs]);

  const rows = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return options;
    return options.filter(
      (c) => c.label.toLowerCase().includes(term) || c.value.toLowerCase().includes(term),
    );
  }, [options, search]);

  const select = (value: string) => {
    setCustoms(value);
    apply({ customs: value || null });
  };

  return (
    <div className="flex h-full flex-col">
      <div className="shrink-0 border-b border-line/60 p-2.5">
        <label className="relative block">
          <Search className="pointer-events-none absolute left-2 top-1/2 h-3 w-3 -translate-y-1/2 text-ink-300" />
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Buscar aduana…"
            aria-label="Buscar aduana"
            className="h-7 w-full rounded-lg border border-line bg-paper pl-7 pr-2 text-[10.5px] font-medium text-ink-800 outline-none placeholder:text-ink-300 focus:border-ink-300"
          />
        </label>
      </div>

      <div className="min-h-0 flex-1 space-y-0.5 overflow-auto p-2">
        <button
          type="button"
          onClick={() => select("")}
          className={cn(optionBase, customs === "" ? "text-white" : "text-ink-700 hover:bg-paper")}
          style={customs === "" ? { background: accent } : undefined}
        >
          Todas las aduanas
        </button>
        {rows.map((c) => {
          const active = customs === c.value;
          return (
            <button
              key={c.value}
              type="button"
              onClick={() => select(c.value)}
              className={cn(optionBase, active ? "text-white" : "text-ink-700 hover:bg-paper")}
              style={active ? { background: accent } : undefined}
            >
              <span className="min-w-0 flex-1 truncate">{c.label}</span>
              {active && <Check className="h-3 w-3 shrink-0" />}
            </button>
          );
        })}
        {rows.length === 0 && (
          <p className="px-2 py-3 text-[10.5px] text-ink-400">Sin coincidencias.</p>
        )}
      </div>

      <PanelFooter pending={pending} accent={accent} onClose={onApplied} />
    </div>
  );
}
