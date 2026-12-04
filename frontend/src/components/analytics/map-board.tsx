"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { CalendarRange, ChartLine, Globe2, Landmark, Layers, MapPin, PackageSearch } from "lucide-react";
import { ChartWindow, type Rect } from "@/components/analytics/chart-window";
import { usePanels } from "@/components/analytics/panels-context";
import {
  ChapterFilterMini,
  CustomsFilterMini,
  DepartmentFilterMini,
  YearFilterMini,
} from "@/components/analytics/map-filters";
import { ChaptersMini, PartnersMini, ProductsMini, TrendMini } from "@/components/analytics/map-charts";
import { TradeMap } from "@/components/analytics/trade-map";
import { FLOWS, type Flow } from "@/lib/constants";
import { formatNumber, formatPercent, formatUsd, formatUsdCompact, formatWeight, monthShort, truncate } from "@/lib/format";
import type { Analytics, FilterOptions } from "@/types/analytics";
import { cn } from "@/lib/cn";

type ChartKey = "trend" | "partners" | "chapters" | "products";
type FilterKey = "year" | "chapter" | "department" | "customs";
type PanelKey = ChartKey | FilterKey;

type BoardState = {
  open: PanelKey[];
  rects: Partial<Record<PanelKey, Rect>>;
  stack: PanelKey[];
};

const PANEL_KEYS: readonly PanelKey[] = [
  "trend",
  "partners",
  "chapters",
  "products",
  "year",
  "chapter",
  "department",
  "customs",
];

/** Lee de la URL los modales abiertos (viajan en los enlaces de registros). */
function parsePanels(raw: string | null): PanelKey[] {
  if (!raw) return [];
  return raw.split(",").filter((key): key is PanelKey => (PANEL_KEYS as readonly string[]).includes(key));
}

const PAD = 12;
const GAP = 10;
const TOP = 136;
const BOTTOM = 56;
const MIN_W = 260;
const MIN_H = 200;
const TARGET_W = 360;
const TARGET_H = 250;

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

const collides = (a: Rect, others: Rect[]) =>
  others.some(
    (b) =>
      a.x < b.x + b.w + GAP &&
      a.x + a.w + GAP > b.x &&
      a.y < b.y + b.h + GAP &&
      a.y + a.h + GAP > b.y,
  );

function computeLayout(width: number) {
  const cols = width >= 1120 ? 3 : width >= 760 ? 2 : 1;
  // El alto NO crece con la cantidad de ventanas: si una no encuentra
  // espacio libre se superpone parcialmente y el usuario la acomoda.
  const height = clamp(width * 0.6, 400, 780);
  return { cols, height: Math.round(height) };
}

function findSpot(others: Rect[], width: number, height: number, cols: number): Rect {
  const w = Math.floor(Math.min(TARGET_W, (width - PAD * 2 - GAP * (cols - 1)) / cols));
  const h = Math.floor(Math.min(TARGET_H, height - TOP - BOTTOM));
  const panelW = Math.max(MIN_W, w);
  const panelH = Math.max(MIN_H, h);

  const free = (rect: Rect) =>
    rect.x >= PAD &&
    rect.y >= PAD &&
    rect.x + rect.w <= width - PAD &&
    rect.y + rect.h <= height - PAD &&
    !collides(rect, others);

  if (others.length === 0) {
    // Columna inicial según el ancho: izquierda con 2 columnas (para que
    // quepa una segunda), centrada con 1, columna media con 3.
    const preferred =
      cols >= 3 ? PAD + panelW + GAP : cols === 1 ? (width - panelW) / 2 : PAD;
    const rect = {
      x: Math.round(clamp(preferred, PAD, Math.max(PAD, width - PAD - panelW))),
      y: TOP,
      w: panelW,
      h: panelH,
    };
    if (free(rect)) return rect;
  }

  for (let y = TOP; y + panelH <= height - PAD; y += panelH + GAP) {
    for (let x = PAD; x + panelW <= width - PAD; x += panelW + GAP) {
      const rect = { x, y, w: panelW, h: panelH };
      if (free(rect)) return rect;
    }
  }

  // Barrido fino: cubre el caso en que el usuario movió las ventanas.
  for (let y = PAD; y + panelH <= height - PAD; y += 16) {
    for (let x = PAD; x + panelW <= width - PAD; x += 16) {
      const rect = { x, y, w: panelW, h: panelH };
      if (free(rect)) return rect;
    }
  }

  // Sin espacio libre: se apilan escalonadas para que cada cabecera siga
  // visible; el usuario luego las separa arrastrándolas a su gusto.
  const offset = others.length * 18;
  return {
    x: Math.round(clamp(PAD + offset, PAD, Math.max(PAD, width - PAD - panelW))),
    y: Math.round(clamp(TOP + offset, PAD, Math.max(PAD, height - PAD - panelH))),
    w: panelW,
    h: panelH,
  };
}

const isChartKey = (key: PanelKey): key is ChartKey =>
  key === "trend" || key === "partners" || key === "chapters" || key === "products";

const isFilterKey = (key: PanelKey): key is FilterKey =>
  key === "year" || key === "chapter" || key === "department" || key === "customs";

export function MapBoard({
  analytics,
  flow,
  queryBase,
  options,
}: {
  analytics: Analytics;
  flow: Flow;
  queryBase: string;
  options: FilterOptions;
}) {
  const config = FLOWS[flow];
  const filters = analytics.filters;
  const rootRef = useRef<HTMLDivElement>(null);
  const searchParams = useSearchParams();
  const { setOpen: reportPanels } = usePanels();
  const [width, setWidth] = useState(0);
  // Los modales abiertos arrancan desde la URL: así regresan desde el
  // visor de registros ("Volver al mapa") tal como se dejaron.
  const [board, setBoard] = useState<BoardState>(() => {
    const open = parsePanels(searchParams.get("panels"));
    return { open, rects: {}, stack: [...open] };
  });
  const { open, rects, stack } = board;

  // Comparte los modales abiertos con los enlaces de registros.
  useEffect(() => {
    reportPanels(open);
  }, [open, reportPanels]);

  // Mantiene la URL en sintonía con los modales (sin recargar la página).
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const current = params.get("panels") ?? "";
    const next = open.join(",");
    if (current === next) return;
    if (next) params.set("panels", next);
    else params.delete("panels");
    const query = params.toString();
    window.history.replaceState(
      window.history.state,
      "",
      `${window.location.pathname}${query ? `?${query}` : ""}${window.location.hash}`,
    );
  }, [open]);

  useEffect(() => {
    const element = rootRef.current;
    if (!element) return;
    const observer = new ResizeObserver((entries) => {
      const next = entries[0]?.contentRect.width ?? 0;
      if (next > 0) setWidth(next);
    });
    observer.observe(element);
    setWidth(element.getBoundingClientRect().width);
    return () => observer.disconnect();
  }, []);

  const layout = useMemo(() => computeLayout(width || 1200), [width]);

  // Recompone la disposición al cambiar el tamaño del tablero para que las
  // ventanas sigan dentro del mapa y sin superponerse.
  useEffect(() => {
    if (!width) return;
    setBoard((prev) => {
      if (!prev.open.length) return prev;
      const nextLayout = computeLayout(width);
      const placed: Rect[] = [];
      const nextRects: Partial<Record<PanelKey, Rect>> = {};
      for (const key of prev.open) {
        const rect = findSpot(placed, width, nextLayout.height, nextLayout.cols);
        nextRects[key] = rect;
        placed.push(rect);
      }
      return { ...prev, rects: nextRects };
    });
  }, [width]);

  const closePanel = (key: PanelKey) => {
    setBoard((prev) => {
      const nextRects = { ...prev.rects };
      delete nextRects[key];
      return {
        open: prev.open.filter((k) => k !== key),
        rects: nextRects,
        stack: prev.stack.filter((k) => k !== key),
      };
    });
  };

  const togglePanel = (key: PanelKey) => {
    setBoard((prev) => {
      if (prev.open.includes(key)) {
        const nextRects = { ...prev.rects };
        delete nextRects[key];
        return {
          open: prev.open.filter((k) => k !== key),
          rects: nextRects,
          stack: prev.stack.filter((k) => k !== key),
        };
      }
      const boardWidth = width || 1200;
      const nextLayout = computeLayout(boardWidth);
      const others = prev.open
        .map((k) => prev.rects[k])
        .filter((rect): rect is Rect => Boolean(rect));
      const rect = findSpot(others, boardWidth, nextLayout.height, nextLayout.cols);
      return {
        open: [...prev.open, key],
        rects: { ...prev.rects, [key]: rect },
        stack: [...prev.stack.filter((k) => k !== key), key],
      };
    });
  };

  const focusPanel = (key: PanelKey) => {
    setBoard((prev) =>
      prev.stack[prev.stack.length - 1] === key
        ? prev
        : { ...prev, stack: [...prev.stack.filter((k) => k !== key), key] },
    );
  };

  const charts: Array<{ key: ChartKey; label: string; icon: typeof ChartLine }> = [
    {
      key: "trend",
      label: analytics.trendMode === "month" ? "Evolución mensual" : "Evolución anual",
      icon: ChartLine,
    },
    {
      key: "partners",
      label: flow === "EXPORT" ? "Mercados de destino" : "Mercados de origen",
      icon: Globe2,
    },
    { key: "chapters", label: "Capítulos arancelarios", icon: Layers },
    { key: "products", label: "Productos NANDINA", icon: PackageSearch },
  ];

  const subtitles: Record<ChartKey, string> = {
    trend: `${config.valueLabel} · ${filters.year ?? ""}`,
    partners: `${analytics.partners.length} socios · ordenados por ${config.valueShort}`,
    chapters: "Clic en un capítulo para explorarlo en todo el tablero",
    products: `Clic en la fila del producto para explorarlo · ${config.valueShort}`,
  };

  const filterMeta: Record<FilterKey, { title: string; subtitle: string }> = {
    year: { title: "Año y mes", subtitle: "Gestión y periodo" },
    chapter: { title: "Capítulo arancelario", subtitle: "Sistema armonizado" },
    department: { title: "Departamento de origen", subtitle: "Filtro departamental" },
    customs: { title: "Aduana", subtitle: "Oficinas aduaneras del flujo" },
  };

  const activeYear = filters.year ?? options.latestYear;
  const selectedChapter = options.chapters.find((c) => c.value === filters.chapter);
  const selectedDepartment = options.departments.find((d) => d.value === filters.department);
  const selectedCustoms = analytics.customs.find((c) => c.value === filters.customs);

  const filterButtons: Array<{
    key: FilterKey;
    label: string;
    icon: typeof CalendarRange;
    value: string;
    active: boolean;
  }> = [
    {
      key: "year",
      label: "Año",
      icon: CalendarRange,
      value: `${activeYear}${filters.month ? ` · ${monthShort(filters.month)}` : ""}`,
      active: Boolean(filters.month),
    },
    {
      key: "chapter",
      label: "Capítulo",
      icon: Layers,
      value: selectedChapter
        ? truncate(`${selectedChapter.value} · ${selectedChapter.label}`, 20)
        : "Todos",
      active: Boolean(filters.chapter),
    },
    {
      key: "department",
      label: "Departamento de origen",
      icon: MapPin,
      value: selectedDepartment?.label ?? "Todos",
      active: Boolean(filters.department),
    },
    {
      key: "customs",
      label: "Aduana",
      icon: Landmark,
      value: selectedCustoms ? truncate(selectedCustoms.label, 22) : "Todas",
      active: Boolean(filters.customs),
    },
  ];

  const kpis = analytics.kpis;
  const kpiItems = [
    {
      label: config.valueLabel,
      value: formatUsdCompact(kpis.valueUsd),
      hint: `${formatNumber(kpis.records)} operaciones registradas`,
    },
    {
      label: config.weightLabel,
      value: formatWeight(kpis.weightKg),
      hint: `Valor por kg: ${formatUsd(
        kpis.weightKg ? kpis.valueUsd / kpis.weightKg : 0,
      )}`,
    },
    {
      label: "Principal producto",
      value: kpis.topProduct ? truncate(kpis.topProduct, 24) : "—",
      hint: kpis.topProduct
        ? `${kpis.topProduct} · ${formatUsdCompact(kpis.topProductValueUsd)} · ${formatPercent(
            kpis.valueUsd ? (kpis.topProductValueUsd / kpis.valueUsd) * 100 : 0,
          )} del total`
        : "Sin datos",
    },
    {
      label: "Socios comerciales",
      value: formatNumber(kpis.countries),
      hint: "Con operaciones en la gestión",
    },
  ];

  return (
    <div
      ref={rootRef}
      className="relative w-full overflow-hidden rounded-2xl"
      style={{ height: layout.height }}
    >
      <TradeMap data={analytics.map} flow={flow} />

      {/* KPIs compactos, parte superior central del mapa */}
      <div className="pointer-events-none absolute inset-x-0 top-12 z-20 flex justify-center px-12 sm:px-2 xl:top-2">
        <div className="grid w-full max-w-[480px] grid-cols-2 gap-1 sm:grid-cols-4">
          {kpiItems.map((item) => (
            <div
              key={item.label}
              title={item.hint}
              className="pointer-events-auto rounded-lg border border-line/80 bg-card/90 px-2 py-1 shadow-sm backdrop-blur"
            >
              <p className="truncate text-[7.5px] font-bold uppercase tracking-[0.1em] text-ink-400">
                {item.label}
              </p>
              <p className="numeric mt-0.5 truncate text-[12px] font-semibold leading-tight text-ink-950">
                {item.value}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Filtros verticales, lado izquierdo del mapa */}
      <div className="pointer-events-none absolute left-3 top-1/2 z-20 flex -translate-y-1/2 flex-col gap-1.5">
        {filterButtons.map((filter) => {
          const Icon = filter.icon;
          const isOpen = open.includes(filter.key);
          return (
            <button
              key={filter.key}
              type="button"
              onClick={() => togglePanel(filter.key)}
              aria-pressed={isOpen}
              className="pointer-events-auto flex w-[180px] items-center gap-2 rounded-xl border border-line/80 bg-card/90 px-2.5 py-2 text-left shadow-sm backdrop-blur transition hover:bg-card"
            >
              <span
                className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg"
                style={{ background: `${config.color}18`, color: config.color }}
              >
                <Icon className="h-3 w-3" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[7.5px] font-bold uppercase tracking-[0.08em] text-ink-400">
                  {filter.label}
                </span>
                <span className="block truncate text-[10.5px] font-bold text-ink-800">
                  {filter.value}
                </span>
              </span>
              {filter.active && (
                <span
                  className="h-1.5 w-1.5 shrink-0 rounded-full"
                  style={{ background: config.color }}
                />
              )}
            </button>
          );
        })}
      </div>

      <div className="pointer-events-none absolute inset-x-3 bottom-12 z-30 flex justify-center">
        <div className="pointer-events-auto flex max-w-full flex-wrap items-center justify-center gap-1.5 rounded-2xl border border-line/80 bg-card/90 p-1.5 shadow-sm backdrop-blur">
          {charts.map((chart) => {
            const Icon = chart.icon;
            const active = open.includes(chart.key);
            return (
              <button
                key={chart.key}
                type="button"
                onClick={() => togglePanel(chart.key)}
                aria-pressed={active}
                className={cn(
                  "inline-flex h-8 items-center gap-1.5 rounded-xl border px-2.5 text-[10.5px] font-bold transition",
                  active
                    ? "border-transparent text-white shadow-sm"
                    : "border-transparent bg-paper text-ink-600 hover:bg-white hover:text-ink-950",
                )}
                style={active ? { background: config.color } : undefined}
              >
                <Icon className="h-3.5 w-3.5" />
                {chart.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="pointer-events-none absolute inset-0 z-40">
        {open.map((key) => {
          const rect = rects[key];
          if (!rect) return null;
          const title = isChartKey(key)
            ? (charts.find((chart) => chart.key === key)?.label ?? "")
            : filterMeta[key].title;
          const subtitle = isChartKey(key) ? subtitles[key] : filterMeta[key].subtitle;
          return (
            <ChartWindow
              key={key}
              title={title}
              subtitle={subtitle}
              accent={config.color}
              rect={rect}
              bounds={{ w: width || 1200, h: layout.height }}
              zIndex={40 + stack.indexOf(key) + 1}
              onRectChange={(next) =>
                setBoard((prev) => ({ ...prev, rects: { ...prev.rects, [key]: next } }))
              }
              onClose={() => closePanel(key)}
              onFocus={() => focusPanel(key)}
            >
              {key === "trend" && (
                <TrendMini data={analytics.trend} flow={flow} mode={analytics.trendMode} />
              )}
              {key === "partners" && (
                <PartnersMini partners={analytics.partners} flow={flow} queryBase={queryBase} />
              )}
              {key === "chapters" && (
                <ChaptersMini chapters={analytics.chapters} flow={flow} filters={filters} />
              )}
              {key === "products" && (
                <ProductsMini products={analytics.products} flow={flow} filters={filters} />
              )}
              {key === "year" && (
                <YearFilterMini
                  options={options}
                  filters={filters}
                  accent={config.color}
                  onApplied={() => closePanel("year")}
                />
              )}
              {key === "chapter" && (
                <ChapterFilterMini
                  options={options}
                  filters={filters}
                  accent={config.color}
                  onApplied={() => closePanel("chapter")}
                />
              )}
              {key === "department" && (
                <DepartmentFilterMini
                  options={options}
                  filters={filters}
                  accent={config.color}
                  onApplied={() => closePanel("department")}
                />
              )}
              {key === "customs" && (
                <CustomsFilterMini
                  options={analytics.customs}
                  filters={filters}
                  accent={config.color}
                  onApplied={() => closePanel("customs")}
                />
              )}
            </ChartWindow>
          );
        })}
      </div>
    </div>
  );
}
