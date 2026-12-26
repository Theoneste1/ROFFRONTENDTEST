import type { Metadata } from "next";
import { Suspense } from "react";
import PermissionsGate from "@/app/components/auth/PermissionsGate";
import CampFile from "@/app/components/camp-invitations/CampFile";
import { LoadingBlock } from "@/app/components/ui/feedback";

export const metadata: Metadata = { title: "Camp file" };

/** A December Camp parental form or letter opened from a report (owner 2026-12-26). */
export default async function Page({ params }: { params: Promise<{ kind: string; id: string }> }) {
  const { kind, id } = await params;
  return (
    <PermissionsGate>
      <Suspense fallback={<LoadingBlock />}><CampFile kind={kind} id={id} /></Suspense>
    </PermissionsGate>
  );
}
