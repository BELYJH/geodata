const numberFmt = new Intl.NumberFormat("es-BO");
const decimalFmt = new Intl.NumberFormat("es-BO", { maximumFractionDigits: 1 });
const moneyFmt = new Intl.NumberFormat("es-BO", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});

export const formatNumber = (value: number | string | null | undefined): string =>
  numberFmt.format(Number(value ?? 0));

export const formatDecimal = (value: number | string | null | undefined): string =>
  decimalFmt.format(Number(value ?? 0));

export const formatUsd = (value: number | string | null | undefined): string =>
  moneyFmt.format(Number(value ?? 0)).replace("US$", "US$ ");

export const formatUsdCompact = (value: number | string | null | undefined): string => {
  const n = Number(value ?? 0);
  const abs = Math.abs(n);
  if (abs >= 1_000_000_000) return `US$ ${decimalFmt.format(n / 1_000_000_000)} MM`;
  if (abs >= 1_000_000) return `US$ ${decimalFmt.format(n / 1_000_000)} M`;
  if (abs >= 1_000) return `US$ ${decimalFmt.format(n / 1_000)} mil`;
  return `US$ ${decimalFmt.format(n)}`;
};

export const formatWeight = (kg: number | string | null | undefined): string => {
  const n = Number(kg ?? 0);
  const abs = Math.abs(n);
  if (abs >= 1_000_000_000) return `${decimalFmt.format(n / 1_000_000_000)} MM t`;
  if (abs >= 1_000_000) return `${decimalFmt.format(n / 1_000_000)} mil t`;
  if (abs >= 1_000) return `${decimalFmt.format(n / 1_000)} t`;
  return `${decimalFmt.format(n)} kg`;
};

export const formatPercent = (value: number, digits = 1): string =>
  `${new Intl.NumberFormat("es-BO", { maximumFractionDigits: digits }).format(value)}%`;

export const MONTHS = [
  "Enero",
  "Febrero",
  "Marzo",
  "Abril",
  "Mayo",
  "Junio",
  "Julio",
  "Agosto",
  "Septiembre",
  "Octubre",
  "Noviembre",
  "Diciembre",
];

export const monthLabel = (month: number): string =>
  month >= 1 && month <= 12 ? MONTHS[month - 1] : "Sin mes";

export const monthShort = (month: number): string =>
  month >= 1 && month <= 12 ? MONTHS[month - 1].slice(0, 3) : "—";

export const formatDelta = (current: number, previous: number): { text: string; positive: boolean } | null => {
  if (!previous) return null;
  const change = ((current - previous) / previous) * 100;
  if (!Number.isFinite(change)) return null;
  return {
    text: `${change >= 0 ? "+" : ""}${decimalFmt.format(change)}%`,
    positive: change >= 0,
  };
};

export const truncate = (value: string, max = 70): string =>
  value.length > max ? `${value.slice(0, max - 1).trimEnd()}…` : value;

export const initials = (value: string): string =>
  value
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
