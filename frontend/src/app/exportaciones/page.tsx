import type { Metadata } from "next";
import { FlowDashboard } from "@/components/analytics/flow-dashboard";
import { buildBaseQuery, getAnalyticsPage } from "@/lib/api";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Exportaciones · GEODATA",
  description: "Valor FOB, destinos, productos y evolución de las exportaciones bolivianas.",
};

export default async function ExportacionesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const { analytics, options } = await getAnalyticsPage("EXPORT", params);
  return <FlowDashboard analytics={analytics} options={options} baseParams={buildBaseQuery(params)} recordsOnly={params.records === "1"} />;
}
