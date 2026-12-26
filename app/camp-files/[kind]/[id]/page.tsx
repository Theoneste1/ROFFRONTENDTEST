import type { Metadata } from "next";
import { Suspense } from "react";
import CampFileRedirect from "@/app/components/camp-invitations/CampFileRedirect";
import { LoadingBlock } from "@/app/components/ui/feedback";

export const metadata: Metadata = { title: "Opening…" };

/** Role-neutral December Camp file link (reports, downloads): opens it in the signed-in role's portal. */
export default function Page() {
  return <Suspense fallback={<LoadingBlock />}><CampFileRedirect /></Suspense>;
}
