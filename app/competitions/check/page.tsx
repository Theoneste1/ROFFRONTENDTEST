import type { Metadata } from "next";
import { Suspense } from "react";
import { LoadingBlock } from "@/app/components/ui/feedback";
import CheckRegistration from "./CheckRegistration";

export const metadata: Metadata = {
  title: "Registered Schools · Rwanda Olympiad Competitions",
  description: "Check whether a school is registered for the Rwanda Olympiad Foundation competitions, and see the registered schools.",
};

/**
 * Public: GET /competitions/registrations/check (status and date only) and the list of registered schools
 * (school facts only). After registering, the form brings the school here (`?registered=<code>`).
 */
export default function CompetitionCheckPage() {
  return (
    <Suspense fallback={<LoadingBlock />}>
      <CheckRegistration />
    </Suspense>
  );
}
