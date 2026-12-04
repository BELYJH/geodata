"use client";

import { ArrowUpRight } from "lucide-react";
import { usePanels } from "@/components/analytics/panels-context";

/**
 * “Ver todos los registros”: abre el visor en una ventana nueva llevando
 * consigo los modales que están abiertos en el mapa, de modo que al volver
 * (botón “Volver al mapa”) reaparezcan.
 */
export function RecordsLink({ baseParams, route }: { baseParams: string; route: string }) {
  const { open } = usePanels();

  const params = new URLSearchParams(baseParams);
  params.delete("country");
  params.delete("mapAction");
  params.delete("page");
  params.set("records", "1");
  if (open.length) params.set("panels", open.join(","));
  else params.delete("panels");

  return (
    <a
      href={`${route}?${params.toString()}`}
      target="_blank"
      rel="noreferrer"
      title="Abrir la tabla de registros de todos los socios en una ventana nueva"
      className="inline-flex h-8 items-center gap-1.5 rounded-xl border border-line bg-white px-3 text-[11px] font-bold text-ink-700 shadow-sm transition hover:border-ink-300 hover:text-ink-950 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500/40"
    >
      Ver todos los registros
      <ArrowUpRight className="h-3.5 w-3.5 text-ink-400" />
    </a>
  );
}
