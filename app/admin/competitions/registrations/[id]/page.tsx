import type { Metadata } from "next";
import RegistrationDetailPage from "@/app/components/competitions/RegistrationDetail";

export const metadata: Metadata = { title: "Competition registration" };

export default async function AdminCompetitionRegistrationPage({ params }: PageProps<"/admin/competitions/registrations/[id]">) {
  const { id } = await params;
  return <RegistrationDetailPage id={id} portal="/admin" />;
}
