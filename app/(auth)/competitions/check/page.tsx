import type { Metadata } from "next";
import CheckRegistration from "./CheckRegistration";

export const metadata: Metadata = {
  title: "Check registration · Competitions",
  description: "Check whether a school is registered for the Rwanda Olympiad Foundation competitions.",
};

/** Public: GET /competitions/registrations/check (status and date only). */
export default function CompetitionCheckPage() {
  return <CheckRegistration />;
}
