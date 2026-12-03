import type { Metadata } from "next";
import { FlowDashboard } from "@/components/analytics/flow-dashboard";
import { buildBaseQuery, getAnalyticsPage } from "@/lib/api";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Importaciones · GEODATA",
  description: "Valor CIF, orígenes, productos y evolución de las importaciones bolivianas.",
};

export default async function ImportacionesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const { analytics, options } = await getAnalyticsPage("IMPORT", params);
  return <FlowDashboard analytics={analytics} options={options} baseParams={buildBaseQuery(params)} recordsOnly={params.records === "1"} />;
}
