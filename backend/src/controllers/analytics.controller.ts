import type { Flow } from "../types/analytics";
import {
  getAnalytics,
  getFilterOptions,
  parseFilters,
  type AnalyticsFilters,
} from "../models/analytics.repository";

type SearchParams = Record<string, string | string[] | undefined>;

export interface AnalyticsPageData {
  analytics: Awaited<ReturnType<typeof getAnalytics>>;
  options: Awaited<ReturnType<typeof getFilterOptions>>;
  filters: AnalyticsFilters;
}

export async function loadAnalyticsPage(flow: Flow, searchParams: SearchParams): Promise<AnalyticsPageData> {
  const filters = parseFilters(searchParams);
  const [analytics, options] = await Promise.all([getAnalytics(flow, filters), getFilterOptions(flow)]);
  return { analytics, options, filters };
}

export function buildBaseQuery(searchParams: SearchParams): string {
  const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);
  const params = new URLSearchParams();
  for (const key of ["year", "month", "country", "chapter", "department", "customs", "product", "q"]) {
    const value = one(searchParams[key]);
    if (value) params.set(key, value);
  }
  return params.toString();
}
