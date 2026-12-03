"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { X } from "lucide-react";
import { FLOWS, type Flow } from "@/lib/constants";
import { cn } from "@/lib/cn";

export function SourceModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", handleKey);
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    return () => {
      document.removeEventListener("keydown", handleKey);
      document.body.style.overflow = "";
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="absolute inset-0 bg-ink-950/65 backdrop-blur-[3px]"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="source-modal-title"
        className="relative w-full max-w-[560px] animate-reveal rounded-3xl border border-line bg-card p-6 shadow-lift sm:p-7"
      >
        <button
          ref={closeRef}
          type="button"
          onClick={onClose}
          aria-label="Cerrar"
          className="absolute right-4 top-4 flex h-8 w-8 items-center justify-center rounded-full border border-line bg-white text-ink-500 transition hover:text-ink-950 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500/40"
        >
          <X className="h-4 w-4" />
        </button>

        <p className="eyebrow">Fuente INE</p>
        <h2 id="source-modal-title" className="display-title mt-2 text-[26px] sm:text-[30px]">
          Elige el tipo de flujo
        </h2>

        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          <FlowButton flow="EXPORT" />
          <FlowButton flow="IMPORT" />
        </div>
      </div>
    </div>
  );
}

function FlowButton({ flow }: { flow: Flow }) {
  const config = FLOWS[flow];
  const isExport = flow === "EXPORT";
  const icon = isExport ? "/icons/icono-exportacion.svg" : "/icons/icono-importacion.svg";

  return (
    <Link
      href={config.route}
      className={cn(
        "group flex min-h-[168px] flex-col items-start justify-between gap-5 rounded-2xl border p-5 transition duration-300 hover:-translate-y-0.5 hover:shadow-lift focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500/40",
        isExport
          ? "border-teal-200 bg-teal-50/70 hover:border-teal-400"
          : "border-amber-200 bg-amber-50/70 hover:border-amber-400",
      )}
    >
      <span className="flex h-14 w-16 items-center justify-center rounded-xl border border-line/70 bg-white shadow-sm">
        <img
          src={icon}
          alt=""
          draggable={false}
          className="max-h-[44px] max-w-[52px] select-none object-contain"
        />
      </span>

      <span className="block">
        <span className="block text-[17px] font-extrabold tracking-[-0.01em] text-ink-950">
          {config.label}
        </span>
        <span className="mt-1.5 block text-[10px] font-semibold uppercase tracking-[0.16em] text-ink-400 transition group-hover:text-ink-500">
          Haz clic
        </span>
      </span>
    </Link>
  );
}
