import type { Metadata } from "next";
import { Suspense } from "react";
import CampConfirmation from "./CampConfirmation";
import { LoadingBlock } from "@/app/components/ui/feedback";

export const metadata: Metadata = { title: "Olympiad Camp invitation", robots: { index: false, follow: false } };

/** The private link in a camp invitation e-mail: APP_URL + /camp/confirm?token=<code> (no sign-in). */
export default function CampConfirmationPage() {
  return (
    <Suspense fallback={<LoadingBlock />}>
      <CampConfirmation />
    </Suspense>
  );
}
