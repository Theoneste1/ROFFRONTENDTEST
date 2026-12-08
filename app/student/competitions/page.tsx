import { redirect } from "next/navigation";

/** Competitions (2026-12-08): the group opens its first page, the Primary School resources. */
export default function StudentCompetitionsPage() {
  redirect("/student/competitions/resources/primary");
}
