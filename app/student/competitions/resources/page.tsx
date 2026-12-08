import { redirect } from "next/navigation";

/** Competition resources: the Primary School category by default. */
export default function StudentCompetitionResourcesPage() {
  redirect("/student/competitions/resources/primary");
}
