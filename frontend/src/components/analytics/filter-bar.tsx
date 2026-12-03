"use client";

import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { useTransition } from "react";
import { RotateCcw, SlidersHorizontal } from "lucide-react";
import { MONTHS } from "@/lib/format";
import type { FilterOptions } from "@/types/analytics";
import { cn } from "@/lib/cn";

interface Props {
  options: FilterOptions;
  filters: {
    year: number | null;
    month: number | null;
    country: string | null;
    chapter: string | null;
    department: string | null;
  };
}

export function FilterBar({ options, filters }: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [pending, startTransition] = useTransition();

  const apply = (key: string, value: string) => {
    const params = new URLSearchParams(searchParams.toString());
    if (value) params.set(key, value);
    else params.delete(key);
    params.delete("page");
    startTransition(() => {
      router.push(`${pathname}?${params.toString()}`, { scroll: false });
    });
  };

  const reset = () => {
    const params = new URLSearchParams();
    if (filters.year) params.set("year", String(filters.year));
    startTransition(() => router.push(`${pathname}?${params.toString()}`, { scroll: false }));
  };

  const activeCount = [filters.month, filters.country, filters.chapter, filters.department].filter(Boolean)
    .length;

  return (
    <div
      className={cn(
        "surface relative flex flex-wrap items-end gap-2.5 p-3.5 transition-opacity",
        pending && "opacity-70",
      )}
    >
      <div className="mr-1 hidden h-9 items-center gap-1.5 pr-2 text-ink-400 lg:flex">
        <SlidersHorizontal className="h-3.5 w-3.5" />
        <span className="text-[10px] font-semibold uppercase tracking-[0.12em]">Filtros</span>
      </div>

      <Select
        label="Gestión"
        value={filters.year ? String(filters.year) : ""}
        onChange={(v) => apply("year", v)}
        options={[...options.years]
          .reverse()
          .map((y) => ({
            value: String(y),
            label: options.partialYears?.includes(y) ? `${y} · parcial` : String(y),
          }))}
        width="w-[138px]"
      />
      <Select
        label="Mes"
        value={filters.month ? String(filters.month) : ""}
        onChange={(v) => apply("month", v)}
        options={MONTHS.map((m, i) => ({ value: String(i + 1), label: m }))}
        allLabel="Todos"
        width="w-[132px]"
      />
      <Select
        label="Socio comercial"
        value={filters.country ?? ""}
        onChange={(v) => apply("country", v)}
        options={options.countries}
        allLabel="Todos"
        width="w-[172px]"
      />
      <Select
        label="Capítulo"
        value={filters.chapter ?? ""}
        onChange={(v) => apply("chapter", v)}
        options={options.chapters.map((c) => ({ value: c.value, label: `${c.value} · ${c.label}` }))}
        allLabel="Todos"
        width="w-[220px]"
      />
      <Select
        label="Departamento"
        value={filters.department ?? ""}
        onChange={(v) => apply("department", v)}
        options={options.departments}
        allLabel="Todos"
        width="w-[146px]"
      />

      <button
        type="button"
        onClick={reset}
        disabled={activeCount === 0}
        className="btn-ghost h-10 shrink-0 px-2.5 text-[11px] disabled:opacity-40"
        title="Limpiar filtros"
      >
        <RotateCcw className="h-3.5 w-3.5" />
        <span className="hidden xl:inline">Limpiar</span>
      </button>
    </div>
  );
}

function Select({
  label,
  value,
  onChange,
  options,
  allLabel,
  width,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: Array<{ value: string; label: string }>;
  allLabel?: string;
  width?: string;
}) {
  return (
    <label className={cn("block shrink-0", width)}>
      <span className="field-label">{label}</span>
      <select className="field-select" value={value} onChange={(e) => onChange(e.target.value)}>
        {allLabel && <option value="">{allLabel}</option>}
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}
