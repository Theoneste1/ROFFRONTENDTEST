import type { Metadata } from "next";
import { NewReport } from "@/app/components/reports/ReportsHome";

export const metadata: Metadata = { title: "New report" };

/** `?source=SUBMISSIONS&preset=submissions|corrections`: start from a ready-made report (Find a submission). */
export default async function Page({ searchParams }: PageProps<"/admin/custom-reports/new">) {
  const q = await searchParams;
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
  return <NewReport base="/admin/custom-reports" source={one(q.source)} preset={one(q.preset)} />;
}
