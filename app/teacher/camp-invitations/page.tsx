import type { Metadata } from "next";
import SchoolCampInvitations from "@/app/components/camp-invitations/SchoolCampInvitations";

export const metadata: Metadata = { title: "Camp invitations" };

/** Teachers: their school's students selected for the Olympiad camps — letters and confirmations (owner 2026-12-11). */
export default function TeacherCampInvitationsPage() {
  return <SchoolCampInvitations />;
}
