import { redirect } from "next/navigation";

/** Competition resources: the Primary School category by default. */
export default function TeacherCompetitionResourcesPage() {
  redirect("/teacher/competitions/resources/primary");
}
