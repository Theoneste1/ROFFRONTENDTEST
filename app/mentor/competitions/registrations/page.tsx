import type { Metadata } from "next";
import RegistrationsPage from "@/app/components/competitions/RegistrationsPage";

export const metadata: Metadata = { title: "Competition registrations" };

/** Competitions (2026-12-08): schools registered for the competitions (competitions.registrations.view / .manage). */
export default function MentorCompetitionRegistrationsPage() {
  return <RegistrationsPage portal="/mentor" />;
}
