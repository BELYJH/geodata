"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { SourceModal } from "@/components/landing/source-modal";
import { cn } from "@/lib/cn";

const FUTURE_SOURCES = ["Nueva fuente", "Nueva fuente"];

export function SourceSelector() {
  const [open, setOpen] = useState(false);

  return (
    <div>
      <div className="grid max-w-3xl gap-4 sm:grid-cols-3">
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-haspopup="dialog"
          className="group relative flex h-[196px] flex-col items-center justify-center gap-4 rounded-3xl border border-line bg-card p-5 text-center shadow-card transition duration-300 hover:-translate-y-0.5 hover:border-teal-300 hover:shadow-lift focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500/40"
        >
          <span className="flex h-[80px] w-[140px] items-center justify-center">
            <img
              src="/logos/ine.svg"
              alt="Instituto Nacional de Estadística"
              draggable={false}
              className="max-h-full max-w-full select-none object-contain"
            />
          </span>
          <span>
            <span className="block text-[13px] font-extrabold tracking-[-0.01em] text-ink-950">INE</span>
            <span className="mt-0.5 block text-[10px] font-medium leading-snug text-ink-500">
              Instituto Nacional de Estadística
            </span>
          </span>
        </button>

        {FUTURE_SOURCES.map((label, index) => (
          <div
            key={`${label}-${index}`}
            aria-disabled="true"
            className={cn(
              "relative flex h-[196px] flex-col items-center justify-center gap-4 rounded-3xl border border-dashed border-ink-300/70 bg-white/35 p-5 text-center",
            )}
          >
            <span className="flex h-[80px] w-[140px] items-center justify-center rounded-xl border border-dashed border-ink-300/60">
              <Plus className="h-5 w-5 text-ink-300" strokeWidth={1.6} />
            </span>
            <span>
              <span className="block text-[13px] font-extrabold tracking-[-0.01em] text-ink-400">
                Próximamente
              </span>
              <span className="mt-0.5 block text-[10px] font-medium leading-snug text-ink-400/80">
                {label}
              </span>
            </span>
          </div>
        ))}
      </div>

      <SourceModal open={open} onClose={() => setOpen(false)} />
    </div>
  );
}
