export type Flow = "EXPORT" | "IMPORT";

export interface FlowConfig {
  key: Flow;
  label: string;
  singular: string;
  route: string;
  valueLabel: string;
  valueShort: string;
  weightLabel: string;
  color: string;
  colorSoft: string;
  colorDeep: string;
  gradient: string;
  description: string;
}

export const FLOWS: Record<Flow, FlowConfig> = {
  EXPORT: {
    key: "EXPORT",
    label: "Exportaciones",
    singular: "exportación",
    route: "/exportaciones",
    valueLabel: "Valor FOB",
    valueShort: "FOB",
    weightLabel: "Peso neto",
    color: "#148873",
    colorSoft: "#a6d9cb",
    colorDeep: "#0b483f",
    gradient: "from-teal-500 to-teal-700",
    description: "Bienes que salen de Bolivia hacia mercados de destino.",
  },
  IMPORT: {
    key: "IMPORT",
    label: "Importaciones",
    singular: "importación",
    route: "/importaciones",
    valueLabel: "Valor CIF",
    valueShort: "CIF",
    weightLabel: "Peso bruto",
    color: "#c2731d",
    colorSoft: "#f0ca8f",
    colorDeep: "#7e4517",
    gradient: "from-amber-500 to-amber-700",
    description: "Bienes que ingresan a Bolivia desde mercados de origen.",
  },
};

export const BOLIVIA_COORDS: [number, number] = [-64.685, -16.5];
export const PAGE_SIZE = 10;

export const MONTH_OPTIONS = Array.from({ length: 12 }, (_, i) => ({
  value: String(i + 1),
  label: new Intl.DateTimeFormat("es-BO", { month: "long" }).format(new Date(2024, i, 1)),
}));

export const formatInt = (n: number | string | null | undefined) =>
  new Intl.NumberFormat("es-BO").format(Number(n ?? 0));
