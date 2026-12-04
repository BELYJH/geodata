"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { geoGraticule10, geoNaturalEarth1, geoPath } from "d3-geo";
import { feature } from "topojson-client";
import type { FeatureCollection } from "geojson";
import worldData from "world-atlas/countries-110m.json";
import { ArrowUpRight, BarChart3, Maximize2, Minus, Plus, RotateCcw, Weight } from "lucide-react";
import { BOLIVIA_COORDS, FLOWS, type Flow } from "@/lib/constants";
import { usePanels } from "@/components/analytics/panels-context";
import { formatNumber, formatUsdCompact, formatWeight, truncate } from "@/lib/format";
import type { MapDatum } from "@/types/analytics";
import { cn } from "@/lib/cn";

const WIDTH = 1200;
const HEIGHT = 640;
const BOLIVIA_ISO = "068";
const MAX_ZOOM = 6;

type Metric = "value" | "weight";

type View = { k: number; x: number; y: number };

const clampView = (view: View): View => {
  const k = Math.min(MAX_ZOOM, Math.max(1, view.k));
  return {
    k,
    x: Math.min(0, Math.max(WIDTH * (1 - k), view.x)),
    y: Math.min(0, Math.max(HEIGHT * (1 - k), view.y)),
  };
};

export function TradeMap({ data, flow }: { data: MapDatum[]; flow: Flow }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const containerRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const [metric, setMetric] = useState<Metric>("value");
  const [topN, setTopN] = useState(24);
  const [hover, setHover] = useState<{ datum: MapDatum; x: number; y: number } | null>(null);
  const [recordSelection, setRecordSelection] = useState<MapDatum | null>(null);
  const [hoverIso, setHoverIso] = useState<string | null>(null);
  const [view, setView] = useState<View>({ k: 1, x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
    moved: boolean;
  } | null>(null);
  const movedRef = useRef(false);
  const hoverTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const { open: openPanels } = usePanels();
  const config = FLOWS[flow];
  const selectedCountryCode = searchParams.get("mapAction") === "records" ? searchParams.get("country") : null;
  const selectedRecordCountry = selectedCountryCode
    ? data.find((datum) => datum.code === selectedCountryCode) ?? recordSelection
    : recordSelection;

  const zoomAt = useCallback((px: number, py: number, factor: number) => {
    setView((current) => {
      const k = Math.min(MAX_ZOOM, Math.max(1, current.k * factor));
      const ratio = k / current.k;
      return clampView({
        k,
        x: px - (px - current.x) * ratio,
        y: py - (py - current.y) * ratio,
      });
    });
  }, []);

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const handleWheel = (event: WheelEvent) => {
      event.preventDefault();
      const rect = svg.getBoundingClientRect();
      const px = ((event.clientX - rect.left) / rect.width) * WIDTH;
      const py = ((event.clientY - rect.top) / rect.height) * HEIGHT;
      zoomAt(px, py, event.deltaY < 0 ? 1.16 : 1 / 1.16);
    };
    svg.addEventListener("wheel", handleWheel, { passive: false });
    return () => svg.removeEventListener("wheel", handleWheel);
  }, [zoomAt]);

  const topology = worldData as unknown as {
    objects: { countries: unknown };
  };
  const countries = useMemo(
    () => feature(topology as never, topology.objects.countries as never) as unknown as FeatureCollection,
    [topology],
  );

  const projection = useMemo(
    () => geoNaturalEarth1().fitExtent([[10, 10], [WIDTH - 10, HEIGHT - 12]], { type: "Sphere" } as never),
    [],
  );
  const path = useMemo(() => geoPath(projection), [projection]);
  const graticule = useMemo(() => path(geoGraticule10()) ?? "", [path]);
  const sphere = useMemo(() => path({ type: "Sphere" } as never) ?? "", [path]);

  const countryShapes = useMemo(
    () =>
      countries.features.map((f) => ({
        id: String(f.id ?? ""),
        name: String((f.properties as { name?: string } | null)?.name ?? ""),
        d: path(f as never) ?? "",
      })),
    [countries, path],
  );

  const boliviaPoint = useMemo(
    () => projection(BOLIVIA_COORDS) ?? [WIDTH / 2, HEIGHT / 2],
    [projection],
  );

  const partnerByIso = useMemo(() => {
    const map = new Map<string, MapDatum>();
    for (const d of data) {
      if (d.isoNumeric) map.set(d.isoNumeric.padStart(3, "0"), d);
    }
    return map;
  }, [data]);

  const totalValue = useMemo(() => data.reduce((acc, d) => acc + d.valueUsd, 0), [data]);
  const totalWeight = useMemo(() => data.reduce((acc, d) => acc + d.weightKg, 0), [data]);

  const visible = useMemo(() => {
    const key = metric === "value" ? "valueUsd" : "weightKg";
    return [...data].sort((a, b) => b[key] - a[key]).slice(0, topN);
  }, [data, metric, topN]);

  const maxMetric = useMemo(() => {
    const key = metric === "value" ? "valueUsd" : "weightKg";
    return Math.max(1, ...visible.map((d) => d[key]));
  }, [visible, metric]);

  const points = useMemo(() => {
    return visible
      .map((d) => {
        const projected = projection([d.longitude, d.latitude]);
        if (!projected) return null;
        const [x, y] = projected;
        const metricValue = metric === "value" ? d.valueUsd : d.weightKg;
        const ratio = metricValue / maxMetric;
        const totalMetric = metric === "value" ? totalValue : totalWeight;
        const share = totalMetric ? (metricValue / totalMetric) * 100 : 0;
        const [bx, by] = boliviaPoint;
        const midX = (bx + x) / 2 + (y - by) * 0.14;
        const midY = (by + y) / 2 - (x - bx) * 0.14;
        // Exportación: Bolivia → socio. Importación: socio → Bolivia.
        const startX = flow === "EXPORT" ? bx : x;
        const startY = flow === "EXPORT" ? by : y;
        const endX = flow === "EXPORT" ? x : bx;
        const endY = flow === "EXPORT" ? y : by;
        return {
          datum: d,
          x,
          y,
          radius: 2.4 + Math.sqrt(ratio) * 10,
          arc: `M ${startX.toFixed(1)} ${startY.toFixed(1)} Q ${midX.toFixed(1)} ${midY.toFixed(1)} ${endX.toFixed(1)} ${endY.toFixed(1)}`,
          opacity: 0.28 + ratio * 0.55,
          metricValue,
          share,
        };
      })
      .filter((p): p is NonNullable<typeof p> => p !== null);
  }, [visible, projection, boliviaPoint, metric, maxMetric, totalValue, totalWeight, flow]);

  const moveTooltip = (datum: MapDatum, event: React.MouseEvent | React.FocusEvent) => {
    if (hoverTimeoutRef.current) clearTimeout(hoverTimeoutRef.current);
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;
    const clientX = "clientX" in event ? event.clientX : rect.left + WIDTH / 2;
    const clientY = "clientY" in event ? event.clientY : rect.top + 40;
    setHover({
      datum,
      x: Math.min(Math.max(clientX - rect.left, 100), rect.width - 100),
      y: Math.max(clientY - rect.top, 70),
    });
  };

  const dismissTooltip = () => {
    if (hoverTimeoutRef.current) clearTimeout(hoverTimeoutRef.current);
    hoverTimeoutRef.current = setTimeout(() => setHover(null), 180);
  };

  const keepTooltip = () => {
    if (hoverTimeoutRef.current) clearTimeout(hoverTimeoutRef.current);
  };

  const openCountry = (datum: MapDatum) => {
    if (movedRef.current) return;
    setRecordSelection(datum);
    if (hoverTimeoutRef.current) clearTimeout(hoverTimeoutRef.current);
    setHover(null);
    const params = new URLSearchParams(searchParams.toString());
    params.set("country", datum.code);
    params.set("mapAction", "records");
    params.delete("page");
    router.push(`${pathname}?${params.toString()}`, { scroll: false });
  };

  const topLabelCount = 7;

  return (
    <div
      ref={containerRef}
      className="relative h-full w-full overflow-hidden rounded-2xl border border-line bg-[#edf2ed]"
    >
      {!searchParams.get("country") && (
      <div className="absolute right-3 top-3 z-20 flex flex-wrap items-center gap-2 rounded-xl border border-line/80 bg-card/90 p-1.5 shadow-sm backdrop-blur">
        <div className="flex rounded-lg bg-paper p-0.5">
          <button
            type="button"
            onClick={() => setMetric("value")}
            className={cn(
              "inline-flex h-7 items-center gap-1 rounded-md px-2 text-[10px] font-bold transition",
              metric === "value" ? "bg-white text-ink-950 shadow-sm" : "text-ink-500 hover:text-ink-800",
            )}
          >
            <BarChart3 className="h-3 w-3" />
            Valor
          </button>
          <button
            type="button"
            onClick={() => setMetric("weight")}
            className={cn(
              "inline-flex h-7 items-center gap-1 rounded-md px-2 text-[10px] font-bold transition",
              metric === "weight" ? "bg-white text-ink-950 shadow-sm" : "text-ink-500 hover:text-ink-800",
            )}
          >
            <Weight className="h-3 w-3" />
            Peso
          </button>
        </div>
        <select
          value={topN}
          onChange={(e) => setTopN(Number(e.target.value))}
          className="h-7 rounded-md border border-line bg-card px-1.5 text-[10px] font-bold text-ink-700 outline-none"
          aria-label="Cantidad de socios en el mapa"
        >
          <option value={10}>Top 10</option>
          <option value={24}>Top 24</option>
          <option value={40}>Top 40</option>
        </select>
      </div>
      )}

      <div className="absolute left-3 top-3 z-20 flex flex-col overflow-hidden rounded-xl border border-line/80 bg-card/90 shadow-sm backdrop-blur">
        <button
          type="button"
          onClick={() => zoomAt(WIDTH / 2, HEIGHT / 2, 1.4)}
          className="flex h-7 w-7 items-center justify-center text-ink-600 transition hover:bg-paper hover:text-ink-950"
          aria-label="Acercar mapa"
          title="Acercar"
        >
          <Plus className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => zoomAt(WIDTH / 2, HEIGHT / 2, 1 / 1.4)}
          className="flex h-7 w-7 items-center justify-center border-t border-line/70 text-ink-600 transition hover:bg-paper hover:text-ink-950"
          aria-label="Alejar mapa"
          title="Alejar"
        >
          <Minus className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => setView({ k: 1, x: 0, y: 0 })}
          className="flex h-7 w-7 items-center justify-center border-t border-line/70 text-ink-600 transition hover:bg-paper hover:text-ink-950"
          aria-label="Restablecer vista del mapa"
          title="Vista completa"
        >
          <Maximize2 className="h-3 w-3" />
        </button>
      </div>

      {searchParams.get("country") && (
        <button
          type="button"
          onClick={() => {
            setRecordSelection(null);
            const params = new URLSearchParams(searchParams.toString());
            params.delete("country");
            params.delete("mapAction");
            params.delete("page");
            router.push(`${pathname}?${params.toString()}`, { scroll: false });
          }}
          className="absolute left-[52px] top-3 z-20 inline-flex h-8 items-center gap-1.5 rounded-xl border border-line/80 bg-card/90 px-2.5 text-[9.5px] font-extrabold text-ink-700 shadow-sm backdrop-blur transition hover:border-ink-300 hover:bg-white hover:text-ink-950 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500/40"
          title="Restablecer todos los socios comerciales"
        >
          <RotateCcw className="h-3 w-3" />
          Todos los socios
        </button>
      )}

      <svg
        ref={svgRef}
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        preserveAspectRatio="xMidYMid slice"
        className={cn(
          "absolute inset-0 block h-full w-full",
          view.k > 1 ? "cursor-grab" : undefined,
          dragging && "cursor-grabbing",
        )}
        style={{ touchAction: view.k > 1 ? "none" : "auto" }}
        role="img"
        aria-label={`Mapa de flujos de ${config.label.toLowerCase()} de Bolivia`}
        onPointerDown={(event) => {
          if (event.button !== 0) return;
          movedRef.current = false;
          if (view.k <= 1) return;
          dragRef.current = {
            pointerId: event.pointerId,
            startX: event.clientX,
            startY: event.clientY,
            originX: view.x,
            originY: view.y,
            moved: false,
          };
        }}
        onPointerMove={(event) => {
          const drag = dragRef.current;
          if (!drag || drag.pointerId !== event.pointerId) return;
          const dx = event.clientX - drag.startX;
          const dy = event.clientY - drag.startY;
          if (!drag.moved && Math.abs(dx) + Math.abs(dy) < 5) return;
          drag.moved = true;
          movedRef.current = true;
          setDragging(true);
          const rect = event.currentTarget.getBoundingClientRect();
          setView(
            clampView({
              k: view.k,
              x: drag.originX + (dx * WIDTH) / rect.width,
              y: drag.originY + (dy * HEIGHT) / rect.height,
            }),
          );
        }}
        onPointerUp={(event) => {
          const drag = dragRef.current;
          if (!drag || drag.pointerId !== event.pointerId) return;
          movedRef.current = drag.moved;
          dragRef.current = null;
          setDragging(false);
        }}
        onPointerCancel={() => {
          dragRef.current = null;
          setDragging(false);
        }}
        onPointerLeave={() => {
          if (!dragRef.current) return;
          dragRef.current = null;
          setDragging(false);
        }}
      >
        <defs>
          <radialGradient id="ocean" cx="48%" cy="42%" r="68%">
            <stop offset="0%" stopColor="#f7faf6" />
            <stop offset="100%" stopColor="#e4ece6" />
          </radialGradient>
          <linearGradient id="bolivia-fill" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#f0ca8f" />
            <stop offset="45%" stopColor="#d6a33b" />
            <stop offset="100%" stopColor="#148873" />
          </linearGradient>
        </defs>

        <g transform={`translate(${view.x} ${view.y}) scale(${view.k})`}>
          <path d={sphere} fill="url(#ocean)" />
          <path d={graticule} fill="none" stroke="#9fb7ae" strokeWidth="0.55" opacity="0.35" />

        {countryShapes.map((shape) => {
          const partner = partnerByIso.get(shape.id);
          const isBolivia = shape.id === BOLIVIA_ISO;
          const metricValue = partner ? (metric === "value" ? partner.valueUsd : partner.weightKg) : 0;
          const ratio = partner ? metricValue / maxMetric : 0;
          const isHovered = hoverIso === shape.id;
          return (
            <path
              key={shape.id + shape.name}
              d={shape.d}
              className="map-country"
              fill={isBolivia ? "url(#bolivia-fill)" : partner ? config.color : isHovered ? "#d7cdb9" : "#e2dbc9"}
              fillOpacity={partner && !isBolivia ? 0.24 + ratio * 0.58 : 1}
              stroke={isBolivia ? "#0a1c22" : "#f8f5ec"}
              strokeWidth={isBolivia ? 1.3 : 0.7}
              strokeOpacity={isBolivia ? 0.8 : 0.9}
              onMouseEnter={(e) => {
                setHoverIso(shape.id);
                if (partner) moveTooltip(partner, e);
              }}
              onMouseMove={(e) => {
                if (partner) moveTooltip(partner, e);
              }}
              onMouseLeave={() => {
                setHoverIso(null);
                dismissTooltip();
              }}
              onClick={() => partner && openCountry(partner)}
              style={{ cursor: partner ? "pointer" : "default" }}
            />
          );
        })}

        {points.map((point, index) => (
          <path
            key={`arc-${point.datum.code}`}
            d={point.arc}
            fill="none"
            stroke={config.color}
            strokeWidth={1.15}
            strokeOpacity={point.opacity}
            className="map-arc"
            style={{ animationDelay: `${index * 90}ms` }}
          />
        ))}

        {points.slice(0, 16).map((point, index) => (
          <g key={`flow-arrow-${point.datum.code}`} className="map-flow-arrow">
            <polygon
              points="-5.4,-3.4 5.4,0 -5.4,3.4"
              fill={config.color}
              stroke="#fffdf8"
              strokeWidth="0.8"
            />
            <animateMotion
              dur={`${2.7 + (index % 5) * 0.22}s`}
              begin={`${-(index % 7) * 0.4}s`}
              repeatCount="indefinite"
              rotate="auto"
              path={point.arc}
            />
          </g>
        ))}

        {points.map((point) => (
          <g
            key={`bubble-${point.datum.code}`}
            className="map-bubble"
            role="button"
            tabIndex={0}
            aria-label={`${point.datum.name}: ${formatUsdCompact(point.datum.valueUsd)}`}
            onClick={() => openCountry(point.datum)}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                openCountry(point.datum);
              }
            }}
            onMouseEnter={(e) => moveTooltip(point.datum, e)}
            onMouseMove={(e) => moveTooltip(point.datum, e)}
            onFocus={(e) => moveTooltip(point.datum, e)}
            onMouseLeave={dismissTooltip}
            onBlur={dismissTooltip}
          >
            <circle
              cx={point.x}
              cy={point.y}
              r={point.radius + 3}
              fill={config.color}
              opacity={0.18}
              className="animate-pulse-ring"
              style={{ transformOrigin: `${point.x}px ${point.y}px` }}
            />
            <circle
              cx={point.x}
              cy={point.y}
              r={point.radius}
              fill={config.color}
              stroke="#fffdf8"
              strokeWidth={1.6}
            />
            <circle cx={point.x} cy={point.y} r={Math.max(1.1, point.radius * 0.22)} fill="#fffdf8" opacity={0.9} />
          </g>
        ))}

        {points.slice(0, topLabelCount).map((point) => {
          const anchorEnd = point.x > WIDTH * 0.63;
          return (
            <text
              key={`label-${point.datum.code}`}
              x={point.x + (anchorEnd ? -point.radius - 6 : point.radius + 6)}
              y={point.y - 5}
              textAnchor={anchorEnd ? "end" : "start"}
              fontSize="9.5"
              fontWeight="700"
              fill="#163843"
              stroke="#f6f3ea"
              strokeWidth="3"
              paintOrder="stroke"
              style={{ pointerEvents: "none" }}
            >
              {truncate(point.datum.name, 18)}
            </text>
          );
        })}

        <g style={{ pointerEvents: "none" }}>
          <circle cx={boliviaPoint[0]} cy={boliviaPoint[1]} r={5.5} fill="#0a1c22" stroke="#f6f3ea" strokeWidth="2" />
          <circle cx={boliviaPoint[0]} cy={boliviaPoint[1]} r={2} fill="#d6a33b" />
          <text
            x={boliviaPoint[0] + 9}
            y={boliviaPoint[1] + 4}
            fontSize="10"
            fontWeight="800"
            fill="#0a1c22"
            stroke="#f6f3ea"
            strokeWidth="3.2"
            paintOrder="stroke"
          >
            Bolivia
          </text>
        </g>
        </g>
      </svg>

      <div className="pointer-events-none absolute bottom-3 left-3 z-10 flex flex-wrap items-center gap-3 rounded-lg border border-line/70 bg-card/85 px-2.5 py-1.5 text-[9px] font-semibold text-ink-500 backdrop-blur">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-ink-950" />
          Origen
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full" style={{ background: config.color }} />
          {flow === "EXPORT" ? "Destino" : "Proveedor"}
        </span>
        <span className="hidden items-center gap-1.5 sm:inline-flex">
          <span className="relative flex h-3 w-7 items-center" aria-hidden="true">
            <span
              className="absolute inset-x-0 top-1/2 border-t border-dashed"
              style={{ borderColor: config.color }}
            />
            <span
              className="absolute right-0 top-1/2 -translate-y-1/2 text-[13px] leading-none"
              style={{ color: config.color }}
            >
              ›
            </span>
          </span>
          {flow === "EXPORT" ? "Salida de Bolivia" : "Entrada a Bolivia"}
        </span>
      </div>

      <div className="pointer-events-none absolute bottom-3 right-3 z-10 hidden rounded-lg bg-card/80 px-2.5 py-1.5 text-[9px] font-medium text-ink-400 backdrop-blur sm:block">
        Clic en el país para filtrar
      </div>

      {hover && (
        <div
          className="pointer-events-auto absolute z-30 w-[210px] -translate-x-1/2 -translate-y-full rounded-xl border border-line bg-card/95 p-2.5 shadow-lift backdrop-blur"
          style={{ left: hover.x, top: hover.y - 10 }}
          onMouseEnter={keepTooltip}
          onMouseLeave={dismissTooltip}
        >
          <p className="text-[11px] font-extrabold leading-tight text-ink-950">{hover.datum.name}</p>
          <div className="mt-1.5 grid grid-cols-2 gap-x-2 gap-y-1 text-[9px]">
            <span className="text-ink-400">Valor</span>
            <span className="text-right font-bold text-ink-800">{formatUsdCompact(hover.datum.valueUsd)}</span>
            <span className="text-ink-400">Peso</span>
            <span className="text-right font-bold text-ink-800">{formatWeight(hover.datum.weightKg)}</span>
            <span className="text-ink-400">Registros</span>
            <span className="text-right font-bold text-ink-800">{formatNumber(hover.datum.records)}</span>
            <span className="text-ink-400">Participación</span>
            <span className="text-right font-bold" style={{ color: config.color }}>
              {hover.datum.share.toFixed(1)}%
            </span>
          </div>
        </div>
      )}

      {selectedRecordCountry && (
        <a
          href={(() => {
            const params = new URLSearchParams(searchParams.toString());
            params.set("country", selectedRecordCountry.code);
            params.set("records", "1");
            params.delete("mapAction");
            params.delete("page");
            // Lleva los modales abiertos para que al volver sigan en el mapa.
            if (openPanels.length) params.set("panels", openPanels.join(","));
            else params.delete("panels");
            return `${pathname}?${params.toString()}`;
          })()}
          target="_blank"
          rel="noreferrer"
          onClick={(event) => event.stopPropagation()}
          className="absolute bottom-[104px] left-1/2 z-30 inline-flex h-9 -translate-x-1/2 items-center gap-2 rounded-xl border border-white/70 px-3.5 text-[10px] font-extrabold text-white shadow-[0_12px_28px_-10px_rgba(10,28,34,0.7)] transition hover:-translate-y-0.5 hover:brightness-110 focus:outline-none focus-visible:ring-2 focus-visible:ring-white/80"
          style={{ background: config.color }}
        >
          Ver Registro de {selectedRecordCountry.name}
          <ArrowUpRight className="h-3 w-3" />
        </a>
      )}

      {data.length === 0 && (
        <div className="absolute inset-0 flex items-center justify-center bg-paper/60 backdrop-blur-sm">
          <p className="max-w-xs text-center text-[12px] font-medium text-ink-500">
            Sin datos geográficos para los filtros seleccionados.
          </p>
        </div>
      )}
    </div>
  );
}
