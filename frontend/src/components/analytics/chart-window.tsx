"use client";

import { useRef } from "react";
import { X } from "lucide-react";

export type Rect = { x: number; y: number; w: number; h: number };

const PAD = 12;
const MIN_W = 280;
const MIN_H = 220;

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/**
 * Ventana flotante dentro del mapa: se arrastra desde la cabecera y se
 * redimensiona desde la esquina. Nunca sale del tablero, pero puede
 * superponerse a otras ventanas; el usuario decide cómo acomodarlas.
 */
export function ChartWindow({
  title,
  subtitle,
  accent,
  rect,
  bounds,
  zIndex,
  onRectChange,
  onClose,
  onFocus,
  children,
}: {
  title: string;
  subtitle?: string;
  accent: string;
  rect: Rect;
  bounds: { w: number; h: number };
  zIndex: number;
  onRectChange: (rect: Rect) => void;
  onClose: () => void;
  onFocus: () => void;
  children: React.ReactNode;
}) {
  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
  } | null>(null);
  const resizeRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    originW: number;
    originH: number;
  } | null>(null);

  const startDrag = (event: React.PointerEvent<HTMLElement>) => {
    if (event.button !== 0) return;
    event.preventDefault();
    event.stopPropagation();
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      originX: rect.x,
      originY: rect.y,
    };
    onFocus();
  };

  const moveDrag = (event: React.PointerEvent<HTMLElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    const dx = event.clientX - drag.startX;
    const dy = event.clientY - drag.startY;
    const maxX = Math.max(PAD, bounds.w - PAD - rect.w);
    const maxY = Math.max(PAD, bounds.h - PAD - rect.h);
    const x = clamp(drag.originX + dx, PAD, maxX);
    const y = clamp(drag.originY + dy, PAD, maxY);
    onRectChange({ ...rect, x, y });
  };

  const endDrag = (event: React.PointerEvent<HTMLElement>) => {
    if (dragRef.current?.pointerId !== event.pointerId) return;
    dragRef.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  };

  const startResize = (event: React.PointerEvent<HTMLElement>) => {
    if (event.button !== 0) return;
    event.preventDefault();
    event.stopPropagation();
    event.currentTarget.setPointerCapture(event.pointerId);
    resizeRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      originW: rect.w,
      originH: rect.h,
    };
    onFocus();
  };

  const moveResize = (event: React.PointerEvent<HTMLElement>) => {
    const resize = resizeRef.current;
    if (!resize || resize.pointerId !== event.pointerId) return;
    const dx = event.clientX - resize.startX;
    const dy = event.clientY - resize.startY;

    // Solo el tablero limita el tamaño; puede tapar otras ventanas.
    const maxW = Math.max(MIN_W, bounds.w - PAD - rect.x);
    const maxH = Math.max(MIN_H, bounds.h - PAD - rect.y);

    const w = clamp(resize.originW + dx, MIN_W, Math.max(MIN_W, maxW));
    const h = clamp(resize.originH + dy, MIN_H, Math.max(MIN_H, maxH));
    onRectChange({ ...rect, w, h });
  };

  const endResize = (event: React.PointerEvent<HTMLElement>) => {
    if (resizeRef.current?.pointerId !== event.pointerId) return;
    resizeRef.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  };

  return (
    <section
      role="dialog"
      aria-label={title}
      className="pointer-events-auto absolute flex flex-col overflow-hidden rounded-2xl border border-line bg-card shadow-[0_22px_50px_-16px_rgba(10,28,34,0.45)]"
      style={{ left: rect.x, top: rect.y, width: rect.w, height: rect.h, zIndex }}
      onPointerDown={onFocus}
    >
      <header
        className="flex shrink-0 cursor-grab touch-none select-none items-center gap-2 border-b border-line/70 bg-paper/80 px-3 py-2 active:cursor-grabbing"
        onPointerDown={startDrag}
        onPointerMove={moveDrag}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
      >
        <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: accent }} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-[12px] font-extrabold leading-tight text-ink-950">{title}</p>
          {subtitle && (
            <p className="truncate text-[9.5px] font-medium leading-tight text-ink-400">{subtitle}</p>
          )}
        </div>
        <button
          type="button"
          onClick={onClose}
          onPointerDown={(event) => event.stopPropagation()}
          className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-ink-400 transition hover:bg-card hover:text-ink-950"
          aria-label={`Cerrar ${title}`}
          title="Cerrar"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </header>

      <div className="min-h-0 flex-1 overflow-auto">{children}</div>

      <button
        type="button"
        aria-label="Redimensionar ventana"
        title="Redimensionar"
        onPointerDown={startResize}
        onPointerMove={moveResize}
        onPointerUp={endResize}
        onPointerCancel={endResize}
        className="absolute bottom-0 right-0 z-10 flex h-6 w-6 cursor-nwse-resize touch-none items-end justify-end p-1 text-ink-300 transition hover:text-ink-600"
      >
        <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
          <path
            d="M9 1 1 9M9 5 5 9"
            stroke="currentColor"
            strokeWidth="1.2"
            strokeLinecap="round"
            fill="none"
          />
        </svg>
      </button>
    </section>
  );
}
