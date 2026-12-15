import type { Metadata } from "next";
import { ViewReport } from "@/app/components/reports/ReportsHome";

export const metadata: Metadata = { title: "Report" };

export default async function Page({ params, searchParams }: PageProps<"/admin/custom-reports/[id]">) {
  const { id } = await params;
  const { share } = await searchParams;
  return <ViewReport id={id} base="/admin/custom-reports" openShare={share === "1"} />;
}
