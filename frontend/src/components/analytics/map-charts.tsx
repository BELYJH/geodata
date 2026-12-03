"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  LabelList,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { BarChart3, Weight } from "lucide-react";
import { FLOWS, type Flow } from "@/lib/constants";
import { formatNumber, formatUsdCompact, formatWeight, truncate } from "@/lib/format";
import type { ChapterRow, PartnerRow, ProductRow, TrendPoint } from "@/types/analytics";
import { cn } from "@/lib/cn";

export function TrendMini({
  data,
  flow,
  mode,
}: {
  data: TrendPoint[];
  flow: Flow;
  mode: "month" | "year";
}) {
  const [metric, setMetric] = useState<"value" | "weight">("value");
  const config = FLOWS[flow];
  const color = metric === "value" ? config.color : flow === "EXPORT" ? "#6fc0ac" : "#e7ab55";
  const gradientId = `mini-trend-${flow}-${metric}`;

  const chartData = useMemo(
    () =>
      data.map((point) => ({
        ...point,
        plotted: metric === "value" ? point.valueUsd : point.weightKg,
      })),
    [data, metric],
  );

  const peak = useMemo(
    () => chartData.reduce((best, point) => (point.plotted > (best?.plotted ?? 0) ? point : best), chartData[0]),
    [chartData],
  );

  const formatAxis = (value: number) =>
    metric === "value" ? formatUsdCompact(value).replace("US$ ", "") : formatWeight(value);

  return (
    <div className="flex h-full min-h-0 flex-col p-3">
      <div className="mb-2 flex items-center justify-between gap-2">
        <p className="text-[10px] font-medium text-ink-400">
          {metric === "value" ? config.valueLabel : config.weightLabel} ·{" "}
          {mode === "month" ? "gestión" : "serie histórica"}
        </p>
        <div className="flex rounded-lg border border-line bg-paper p-0.5">
          <button
            type="button"
            onClick={() => setMetric("value")}
            className={cn(
              "inline-flex h-6 items-center gap-1 rounded-md px-2 text-[9.5px] font-bold transition",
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
              "inline-flex h-6 items-center gap-1 rounded-md px-2 text-[9.5px] font-bold transition",
              metric === "weight" ? "bg-white text-ink-950 shadow-sm" : "text-ink-500 hover:text-ink-800",
            )}
          >
            <Weight className="h-3 w-3" />
            Peso
          </button>
        </div>
      </div>

      <div className="min-h-0 flex-1">
        {chartData.length === 0 ? (
          <div className="flex h-full items-center justify-center rounded-lg border border-dashed border-line text-[11px] text-ink-400">
            Sin datos para los filtros seleccionados
          </div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData} margin={{ top: 6, right: 8, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={color} stopOpacity={0.28} />
                  <stop offset="100%" stopColor={color} stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid stroke="#e3ddcf" strokeDasharray="2 6" vertical={false} />
              <XAxis
                dataKey="label"
                tick={{ fontSize: 9, fill: "#7c9298", fontWeight: 600 }}
                axisLine={false}
                tickLine={false}
                interval="preserveStartEnd"
                minTickGap={12}
              />
              <YAxis
                tick={{ fontSize: 9, fill: "#7c9298", fontWeight: 600 }}
                axisLine={false}
                tickLine={false}
                width={54}
                tickFormatter={formatAxis}
              />
              <Tooltip
                cursor={{ stroke: "#b3c3c5", strokeDasharray: "3 4" }}
                content={({ active, payload }) => {
                  if (!active || !payload?.length) return null;
                  const point = payload[0].payload as TrendPoint & { plotted: number };
                  return (
                    <div className="rounded-lg border border-line bg-card/95 px-2.5 py-1.5 shadow-lift backdrop-blur">
                      <p className="text-[9px] font-bold uppercase tracking-[0.12em] text-ink-400">
                        {mode === "month" ? point.label : `Gestión ${point.label}`}
                      </p>
                      <p className="mt-0.5 text-[12px] font-extrabold text-ink-950">
                        {metric === "value" ? formatUsdCompact(point.valueUsd) : formatWeight(point.weightKg)}
                      </p>
                      <p className="text-[9px] font-medium text-ink-500">
                        {formatNumber(point.records)} registros
                      </p>
                    </div>
                  );
                }}
              />
              <Area
                type="monotone"
                dataKey="plotted"
                stroke={color}
                strokeWidth={2}
                fill={`url(#${gradientId})`}
                activeDot={{ r: 3.5, strokeWidth: 2, stroke: "#fffdf8" }}
                dot={chartData.length <= 14 ? { r: 2.2, fill: color, strokeWidth: 0 } : false}
              />
            </AreaChart>
          </ResponsiveContainer>
        )}
      </div>

      {peak && peak.plotted > 0 && (
        <div className="mt-1.5 flex flex-wrap items-center justify-between gap-1 border-t border-line/70 pt-1.5 text-[9px] font-medium text-ink-400">
          <span>
            Máximo: <span className="font-bold text-ink-700">{peak.label}</span> ·{" "}
            {metric === "value" ? formatUsdCompact(peak.valueUsd) : formatWeight(peak.weightKg)}
          </span>
          <span>
            {chartData.length} {mode === "month" ? "meses" : "años"}
          </span>
        </div>
      )}
    </div>
  );
}

export function PartnersMini({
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

  if (partners.length === 0) {
    return <EmptyMini />;
  }

  return (
    <ul className="flex flex-col gap-0.5 p-2">
      {partners.map((partner, index) => {
        const params = new URLSearchParams(queryBase);
        params.set("country", partner.code);
        params.delete("page");
        return (
          <li key={partner.code}>
            <Link
              href={`?${params.toString()}`}
              className="group relative block overflow-hidden rounded-lg px-2 py-1.5 transition hover:bg-paper/70"
            >
              <span
                className="absolute inset-y-0 left-0 rounded-lg opacity-[0.10] transition-opacity group-hover:opacity-[0.16]"
                style={{ width: `${(partner.valueUsd / max) * 100}%`, background: config.color }}
              />
              <span className="relative flex items-center gap-2">
                <span className="w-4 shrink-0 font-mono text-[9px] font-semibold text-ink-300">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <span className="min-w-0 flex-1 truncate text-[11px] font-semibold text-ink-800 group-hover:text-ink-950">
                  {partner.name}
                </span>
                <span className="shrink-0 text-right">
                  <span className="block text-[10.5px] font-bold text-ink-900">
                    {formatUsdCompact(partner.valueUsd)}
                  </span>
                  <span className="block text-[8.5px] font-medium text-ink-400">
                    {partner.share.toFixed(1)}%
                  </span>
                </span>
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

export function ChaptersMini({ chapters, flow }: { chapters: ChapterRow[]; flow: Flow }) {
  const config = FLOWS[flow];
  const max = Math.max(1, ...chapters.map((c) => c.valueUsd));

  if (chapters.length === 0) {
    return <EmptyMini />;
  }

  return (
    <ul className="flex flex-col gap-2 p-3">
      {chapters.map((chapter) => (
        <li key={chapter.code}>
          <div className="flex items-baseline justify-between gap-2">
            <span className="flex min-w-0 items-baseline gap-1.5">
              <span className="font-mono text-[9px] font-semibold text-ink-400">{chapter.code}</span>
              <span className="truncate text-[10.5px] font-semibold text-ink-700">
                {chapter.description}
              </span>
            </span>
            <span className="shrink-0 text-[9.5px] font-bold text-ink-600">
              {chapter.share.toFixed(1)}%
            </span>
          </div>
          <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-paper">
            <div
              className="h-full rounded-full"
              style={{
                width: `${Math.max(2, (chapter.valueUsd / max) * 100)}%`,
                background: `linear-gradient(90deg, ${config.color}cc, ${config.color})`,
              }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}

export function ProductsMini({ products, flow }: { products: ProductRow[]; flow: Flow }) {
  const config = FLOWS[flow];
  const [metric, setMetric] = useState<"value" | "weight">("value");
  const color = metric === "value" ? config.color : flow === "EXPORT" ? "#6fc0ac" : "#e7ab55";

  const data = useMemo(
    () =>
      products.map((product) => ({
        ...product,
        plotted: metric === "value" ? product.valueUsd : product.weightKg,
        short: truncate(product.description, 24),
      })),
    [products, metric],
  );

  if (products.length === 0) return <EmptyMini />;

  const formatTick = (value: number) =>
    metric === "value" ? formatUsdCompact(value).replace("US$ ", "") : formatWeight(value);

  return (
    <div className="flex h-full min-h-0 flex-col p-3">
      <div className="mb-2 flex items-center justify-between gap-2">
        <p className="text-[10px] font-medium text-ink-400">
          {metric === "value" ? config.valueLabel : config.weightLabel} · top {products.length}
        </p>
        <div className="flex rounded-lg border border-line bg-paper p-0.5">
          <button
            type="button"
            onClick={() => setMetric("value")}
            className={cn(
              "inline-flex h-6 items-center gap-1 rounded-md px-2 text-[9.5px] font-bold transition",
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
              "inline-flex h-6 items-center gap-1 rounded-md px-2 text-[9.5px] font-bold transition",
              metric === "weight" ? "bg-white text-ink-950 shadow-sm" : "text-ink-500 hover:text-ink-800",
            )}
          >
            <Weight className="h-3 w-3" />
            Peso
          </button>
        </div>
      </div>

      <div className="min-h-0 flex-1">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={data}
            layout="vertical"
            margin={{ top: 4, right: 54, left: 2, bottom: 4 }}
            barCategoryGap={5}
          >
            <CartesianGrid stroke="#e3ddcf" strokeDasharray="2 6" horizontal={false} />
            <XAxis type="number" hide />
            <YAxis
              type="category"
              dataKey="short"
              width={126}
              tick={{ fontSize: 8.5, fill: "#7c9298", fontWeight: 600 }}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip
              cursor={{ fill: "rgba(10,28,34,0.05)" }}
              content={({ active, payload }) => {
                if (!active || !payload?.length) return null;
                const product = payload[0].payload as ProductRow & { plotted: number };
                return (
                  <div className="max-w-[240px] rounded-lg border border-line bg-card/95 px-2.5 py-1.5 shadow-lift backdrop-blur">
                    <p className="text-[9px] font-bold uppercase tracking-[0.1em] text-ink-400">
                      {product.code}
                    </p>
                    <p className="mt-0.5 text-[10.5px] font-bold leading-snug text-ink-900">
                      {product.description}
                    </p>
                    <p className="mt-1 text-[12px] font-extrabold text-ink-950">
                      {metric === "value"
                        ? formatUsdCompact(product.valueUsd)
                        : formatWeight(product.weightKg)}
                    </p>
                    <p className="text-[9px] font-medium text-ink-500">
                      {formatNumber(product.records)} registros · {product.share.toFixed(1)}%
                    </p>
                  </div>
                );
              }}
            />
            <Bar dataKey="plotted" fill={color} radius={[0, 6, 6, 0]} barSize={11}>
              <LabelList
                dataKey="plotted"
                position="right"
                formatter={(value) => formatTick(Number(value))}
                style={{ fontSize: 8.5, fontWeight: 700, fill: "#163843" }}
              />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

function EmptyMini() {
  return (
    <div className="flex h-full items-center justify-center p-4 text-center text-[11px] text-ink-400">
      Sin datos para los filtros seleccionados
    </div>
  );
}
