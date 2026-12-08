import type { Metadata } from "next";
import CompetitionRegisterForm from "./CompetitionRegisterForm";

export const metadata: Metadata = {
  title: "Register your school · Competitions",
  description: "Register your school for the Rwanda Olympiad Foundation competitions in Mathematics, Physics and Computing.",
};

/** Public competition registration (no sign-in): POST /competitions/registrations. */
export default function CompetitionRegisterPage() {
  return <CompetitionRegisterForm />;
}
