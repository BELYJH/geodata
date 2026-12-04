import "server-only";
import type {
  Analytics,
  BatchView,
  FilterOptions,
  ModelStats,
  Overview,
} from "@/types/analytics";
import type { Flow } from "@/lib/constants";

const BACKEND_URL = process.env.BACKEND_URL ?? "http://localhost:4000";

type SearchParams = Record<string, string | string[] | undefined>;

const one = (value: string | string[] | undefined): string | undefined =>
  Array.isArray(value) ? value[0] : value;

/** Construye el query string canónico que consumen los enlaces y filtros. */
export function buildBaseQuery(searchParams: SearchParams): string {
  const params = new URLSearchParams();
  for (const key of ["year", "month", "country", "chapter", "department", "customs", "product", "q", "panels"]) {
    const value = one(searchParams[key]);
    if (value) params.set(key, value);
  }
  return params.toString();
}

async function request<T>(path: string, params?: URLSearchParams): Promise<T> {
  const query = params?.toString();
  const url = `${BACKEND_URL}${path}${query ? `?${query}` : ""}`;
  const response = await fetch(url, {
    cache: "no-store",
    headers: { accept: "application/json" },
  });
  if (!response.ok) {
    let detail = `${response.status} ${response.statusText}`;
    try {
      const payload = (await response.json()) as { error?: string };
      if (payload.error) detail = payload.error;
    } catch {
      // la respuesta no era JSON
    }
    throw new Error(`API de comercio exterior no disponible: ${detail}`);
  }
  return (await response.json()) as T;
}

export function getOverview(): Promise<Overview> {
  return request<Overview>("/api/overview");
}

export function getAnalyticsPage(
  flow: Flow,
  searchParams: SearchParams,
): Promise<{ analytics: Analytics; options: FilterOptions }> {
  const params = new URLSearchParams(buildBaseQuery(searchParams));
  const page = one(searchParams.page);
  if (page) params.set("page", page);
  return request(`/api/analytics/${flow}`, params);
}

export function getModelStats(): Promise<ModelStats> {
  return request<ModelStats>("/api/model/stats");
}

export function getImportsPage(
  limit = 20,
): Promise<{ batches: BatchView[]; counts: { total: number; completed: number; failed: number } }> {
  const params = new URLSearchParams({ limit: String(limit) });
  return request("/api/imports", params);
}
