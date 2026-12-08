import type { Metadata } from "next";
import { Suspense } from "react";
import { LoadingBlock } from "@/app/components/ui/feedback";
import ResourcesStaffPage from "@/app/components/competitions/ResourcesStaffPage";

export const metadata: Metadata = { title: "Competition resources" };

/** Competition resources: managed with competitions.resources.manage, else browsed (?category=primary|juniors|seniors). */
export default function MentorCompetitionResourcesPage() {
  return (
    <Suspense fallback={<LoadingBlock />}>
      <ResourcesStaffPage portal="/mentor" />
    </Suspense>
  );
}
