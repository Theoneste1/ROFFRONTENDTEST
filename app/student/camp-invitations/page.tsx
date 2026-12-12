import type { Metadata } from "next";
import StudentCampInvitations from "@/app/components/camp-invitations/StudentCampInvitations";

export const metadata: Metadata = { title: "Camp invitations" };

/** Students: their Olympiad camp invitations — the letter and the attendance confirmation (owner 2026-12-10). */
export default function StudentCampInvitationsPage() {
  return <StudentCampInvitations />;
}
