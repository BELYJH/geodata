"use client";

import { createContext, useContext, useMemo, useState, type ReactNode } from "react";

type PanelsState = {
  /** Claves de los modales abiertos en el mapa (en orden de apertura). */
  open: string[];
  setOpen: (open: string[]) => void;
};

const PanelsContext = createContext<PanelsState>({ open: [], setOpen: () => {} });

/**
 * Comparte el estado de los modales del mapa con los enlaces de registros,
 * para que al volver del visor de registros los modales sigan abiertos.
 */
export function PanelsProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState<string[]>([]);
  const value = useMemo(() => ({ open, setOpen }), [open]);
  return <PanelsContext.Provider value={value}>{children}</PanelsContext.Provider>;
}

export function usePanels() {
  return useContext(PanelsContext);
}
