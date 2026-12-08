import type { Metadata } from "next";
import CompetitionsHome from "@/app/components/competitions/CompetitionsHome";

export const metadata: Metadata = { title: "Competitions" };

/** The Competitions group opens its first page the person may use (Registrations, else Resources). */
export default function AdminCompetitionsPage() {
  return <CompetitionsHome portal="/admin" />;
}
