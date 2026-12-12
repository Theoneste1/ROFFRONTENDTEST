import type { Metadata } from "next";
import { StudentCampConfirmation } from "@/app/components/camp-invitations/StudentCampInvitations";

export const metadata: Metadata = { title: "Camp invitation" };

/**
 * Students: one camp invitation — the letter, the details and the attendance confirmation (owner 2026-12-11). The link
 * of the invitation e-mail and notification; a signed-out student signs in first and comes back here.
 */
export default async function StudentCampConfirmationPage({ params }: PageProps<"/student/camp-confirmation/[id]">) {
  const { id } = await params;
  return <StudentCampConfirmation id={id} />;
}
