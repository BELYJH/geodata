"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, ClipboardList, Layers3, TriangleAlert } from "lucide-react";
import { ChartWindow, type Rect } from "@/components/analytics/chart-window";
import { formatNumber } from "@/lib/format";
import { cn } from "@/lib/cn";

const START_W = 360;
const START_H = 216;
const MIN_W = 280;
const MIN_H = 180;
const PAD = 12;

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/**
 * Botón «Informe» de la ventana Carga de datos: muestra las estadísticas
 * de cargas (total, completas, con error) en una ventana flotante que se
 * arrastra, se redimensiona y puede superponerse a la página.
 */
export function ImportReport({
  total,
  completed,
  failed,
}: {
  total: number;
  completed: number;
  failed: number;
}) {
  const [open, setOpen] = useState(false);
  const [rect, setRect] = useState<Rect>({ x: 80, y: 96, w: START_W, h: START_H });
  const [zIndex, setZIndex] = useState(60);
  const [viewport, setViewport] = useState({ w: 1280, h: 800 });

  useEffect(() => {
    const update = () => setViewport({ w: window.innerWidth, h: window.innerHeight });
    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, []);

  const items = [
    { label: "Cargas", value: formatNumber(total), icon: Layers3 },
    { label: "Completas", value: formatNumber(completed), icon: CheckCircle2 },
    { label: "Con error", value: formatNumber(failed), icon: TriangleAlert },
  ];

  const toggle = () => {
    if (open) {
      setOpen(false);
      return;
    }
    const w = Math.min(START_W, Math.max(MIN_W, viewport.w - PAD * 2));
    const h = Math.min(START_H, Math.max(MIN_H, viewport.h - PAD * 2));
    setRect({
      x: Math.round(clamp((viewport.w - w) / 2, PAD, viewport.w - PAD - w)),
      y: Math.round(clamp((viewport.h - h) / 2 - 48, PAD, viewport.h - PAD - h)),
      w,
      h,
    });
    setZIndex(60);
    setOpen(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={toggle}
        aria-pressed={open}
        className={cn(
          "inline-flex h-10 items-center gap-2 rounded-xl border px-3.5 text-[11px] font-bold shadow-sm transition focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500/40",
          open
            ? "border-transparent bg-ink-950 text-white"
            : "border-line bg-card text-ink-700 hover:border-ink-300 hover:bg-white hover:text-ink-950",
        )}
      >
        <ClipboardList className="h-3.5 w-3.5" />
        Informe
      </button>

      {open && (
        <div className="pointer-events-none fixed inset-0 z-50">
          <ChartWindow
            title="Informe de cargas"
            subtitle="Cargas, completas y con error"
            accent="#163843"
            rect={rect}
            bounds={viewport}
            zIndex={zIndex}
            onRectChange={setRect}
            onClose={() => setOpen(false)}
            onFocus={() => setZIndex((value) => value + 1)}
          >
            <div className="grid grid-cols-3 gap-2 p-3">
              {items.map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.label}
                    className="rounded-xl border border-line bg-paper/60 p-3 text-center"
                  >
                    <span className="mx-auto flex h-7 w-7 items-center justify-center rounded-lg border border-line bg-card text-ink-500">
                      <Icon className="h-3.5 w-3.5" />
                    </span>
                    <p className="mt-2 text-[8.5px] font-bold uppercase tracking-[0.12em] text-ink-400">
                      {item.label}
                    </p>
                    <p className="numeric mt-1 text-[18px] font-semibold leading-none text-ink-950">
                      {item.value}
                    </p>
                  </div>
                );
              })}
            </div>
          </ChartWindow>
        </div>
      )}
    </>
  );
}
