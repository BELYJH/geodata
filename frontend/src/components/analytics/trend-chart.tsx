"use client";

import { useMemo, useState } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { BarChart3, Weight } from "lucide-react";
import { FLOWS, type Flow } from "@/lib/constants";
import { formatNumber, formatUsdCompact, formatWeight } from "@/lib/format";
import type { TrendPoint } from "@/types/analytics";
import { cn } from "@/lib/cn";

type Metric = "value" | "weight";

export function TrendChart({
  data,
  flow,
  mode,
}: {
  data: TrendPoint[];
  flow: Flow;
  mode: "month" | "year";
}) {
  const [metric, setMetric] = useState<Metric>("value");
  const config = FLOWS[flow];
  const color = metric === "value" ? config.color : flow === "EXPORT" ? "#6fc0ac" : "#e7ab55";
  const gradientId = `trend-${flow}-${metric}`;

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
    <div className="surface p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-[15px] font-extrabold tracking-[-0.02em] text-ink-950">
            {mode === "month" ? "Evolución mensual" : "Evolución anual"}
          </h2>
          <p className="mt-1 text-[11px] leading-relaxed text-ink-500">
            {metric === "value" ? config.valueLabel : config.weightLabel} ·{" "}
            {mode === "month" ? "gestión seleccionada" : "serie histórica completa"}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex rounded-xl border border-line bg-paper p-0.5">
            <button
              type="button"
              onClick={() => setMetric("value")}
              className={cn(
                "inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-[11px] font-bold transition",
                metric === "value" ? "bg-white text-ink-950 shadow-sm" : "text-ink-500 hover:text-ink-800",
              )}
            >
              <BarChart3 className="h-3.5 w-3.5" />
              Valor
            </button>
            <button
              type="button"
              onClick={() => setMetric("weight")}
              className={cn(
                "inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-[11px] font-bold transition",
                metric === "weight" ? "bg-white text-ink-950 shadow-sm" : "text-ink-500 hover:text-ink-800",
              )}
            >
              <Weight className="h-3.5 w-3.5" />
              Peso
            </button>
          </div>
        </div>
      </div>

      <div className="mt-5 h-[290px] w-full">
        {chartData.length === 0 ? (
          <div className="flex h-full items-center justify-center rounded-xl border border-dashed border-line text-[12px] text-ink-400">
            Sin datos para los filtros seleccionados
          </div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData} margin={{ top: 8, right: 10, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={color} stopOpacity={0.28} />
                  <stop offset="100%" stopColor={color} stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid stroke="#e3ddcf" strokeDasharray="2 6" vertical={false} />
              <XAxis
                dataKey="label"
                tick={{ fontSize: 10, fill: "#7c9298", fontWeight: 600 }}
                axisLine={false}
                tickLine={false}
                interval="preserveStartEnd"
                minTickGap={16}
              />
              <YAxis
                tick={{ fontSize: 10, fill: "#7c9298", fontWeight: 600 }}
                axisLine={false}
                tickLine={false}
                width={66}
                tickFormatter={formatAxis}
              />
              <Tooltip
                cursor={{ stroke: "#b3c3c5", strokeDasharray: "3 4" }}
                content={({ active, payload }) => {
                  if (!active || !payload?.length) return null;
                  const point = payload[0].payload as TrendPoint & { plotted: number };
                  return (
                    <div className="rounded-xl border border-line bg-card/95 px-3 py-2 shadow-lift backdrop-blur">
                      <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-ink-400">
                        {mode === "month" ? point.label : `Gestión ${point.label}`}
                      </p>
                      <p className="mt-1 text-[14px] font-extrabold text-ink-950">
                        {metric === "value" ? formatUsdCompact(point.valueUsd) : formatWeight(point.weightKg)}
                      </p>
                      <p className="mt-0.5 text-[10px] font-medium text-ink-500">
                        {formatNumber(point.records)} registros ·{" "}
                        {metric === "value"
                          ? formatWeight(point.weightKg)
                          : formatUsdCompact(point.valueUsd)}
                      </p>
                    </div>
                  );
                }}
              />
              <Area
                type="monotone"
                dataKey="plotted"
                stroke={color}
                strokeWidth={2.2}
                fill={`url(#${gradientId})`}
                activeDot={{ r: 4, strokeWidth: 2, stroke: "#fffdf8" }}
                dot={chartData.length <= 14 ? { r: 2.6, fill: color, strokeWidth: 0 } : false}
              />
            </AreaChart>
          </ResponsiveContainer>
        )}
      </div>

      {peak && peak.plotted > 0 && (
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-line/70 pt-3 text-[10px] font-medium text-ink-400">
          <span>
            Máximo: <span className="font-bold text-ink-700">{peak.label}</span> ·{" "}
            {metric === "value" ? formatUsdCompact(peak.valueUsd) : formatWeight(peak.weightKg)}
          </span>
          <span>{chartData.length} puntos · {mode === "month" ? "meses" : "años"}</span>
        </div>
      )}
    </div>
  );
}
