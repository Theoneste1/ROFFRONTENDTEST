import type { Metadata } from "next";
import { Suspense } from "react";
import CampFile from "@/app/components/camp-invitations/CampFile";
import { LoadingBlock } from "@/app/components/ui/feedback";

export const metadata: Metadata = { title: "Camp file" };

/** A December Camp parental form or letter opened from a report shared with you (owner 2026-12-26). */
export default async function Page({ params }: { params: Promise<{ kind: string; id: string }> }) {
  const { kind, id } = await params;
  return <Suspense fallback={<LoadingBlock />}><CampFile kind={kind} id={id} /></Suspense>;
}
