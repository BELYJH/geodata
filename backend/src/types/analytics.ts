export type Flow = "EXPORT" | "IMPORT";

export interface Option {
  value: string;
  label: string;
}

export interface OverviewFlow {
  latestYear: number;
  records: number;
  valueUsd: number;
  weightKg: number;
  countries: number;
  previousValueUsd: number;
  years: number;
  topCountries: Array<{ code: string; name: string; valueUsd: number }>;
}

export interface Overview {
  export: OverviewFlow;
  import: OverviewFlow;
  totalRecords: number;
  totalCountries: number;
  firstYear: number;
  lastYear: number;
  yearCount: number;
}

export interface FilterOptions {
  years: number[];
  partialYears: number[];
  countries: Option[];
  chapters: Option[];
  departments: Option[];
  latestYear: number;
}

export interface Kpis {
  valueUsd: number;
  weightKg: number;
  records: number;
  countries: number;
  topProduct: string | null;
  topProductValueUsd: number;
}

export interface TrendPoint {
  key: string;
  label: string;
  valueUsd: number;
  weightKg: number;
  records: number;
}

export interface PartnerRow {
  code: string;
  name: string;
  valueUsd: number;
  weightKg: number;
  records: number;
  share: number;
  latitude?: number | null;
  longitude?: number | null;
}

export interface ProductRow {
  code: string;
  description: string;
  valueUsd: number;
  weightKg: number;
  records: number;
  share: number;
}

export interface ChapterRow {
  code: string;
  description: string;
  valueUsd: number;
  share: number;
}

export interface MapDatum {
  code: string;
  name: string;
  isoNumeric?: string | null;
  latitude: number;
  longitude: number;
  valueUsd: number;
  weightKg: number;
  records: number;
  share: number;
}

export interface RecordRow {
  id: string;
  year: number;
  month: number;
  country: string;
  product: string;
  nandinaCode: string;
  chapter: string | null;
  department: string | null;
  customs: string | null;
  valueUsd: number;
  weightKg: number;
}

export interface Analytics {
  flow: Flow;
  filters: {
    year: number | null;
    month: number | null;
    country: string | null;
    chapter: string | null;
    department: string | null;
    customs?: string | null;
    product?: string | null;
    q?: string | null;
    page: number;
  };
  kpis: Kpis;
  trend: TrendPoint[];
  trendMode: "month" | "year";
  partners: PartnerRow[];
  products: ProductRow[];
  chapters: ChapterRow[];
  /** Aduanas disponibles con los filtros activos (para el modal de Aduana). */
  customs: Option[];
  map: MapDatum[];
  records: RecordRow[];
  totalRecords: number;
  page: number;
  pageCount: number;
}

export interface BatchView {
  id: number;
  fileName: string;
  flowType: string;
  status: string;
  stage: string | null;
  rowsTotal: number;
  rowsImported: number;
  rowsSkipped: number;
  error: string | null;
  createdAt: string;
  finishedAt: string | null;
}

export interface ModelStats {
  exports: number;
  imports: number;
  countries: number;
  products: number;
  chapters: number;
  years: number;
}
