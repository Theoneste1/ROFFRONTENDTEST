import type { Metadata } from "next";
import { Suspense } from "react";
import { LoadingBlock } from "@/app/components/ui/feedback";
import ResourcesRedirect from "./ResourcesRedirect";

export const metadata: Metadata = { title: "Competition resources" };

/** /competitions/resources?category=primary|juniors|seniors: on to the person's own portal (sign in first if needed). */
export default function CompetitionResourcesPublicPage() {
  return (
    <Suspense fallback={<LoadingBlock />}>
      <ResourcesRedirect />
    </Suspense>
  );
}
