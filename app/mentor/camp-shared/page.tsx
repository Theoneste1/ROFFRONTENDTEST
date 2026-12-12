import type { Metadata } from "next";
import SharedCampInvitationsPage from "@/app/components/camp-invitations/SharedCampInvitations";

export const metadata: Metadata = { title: "Shared camp invitations" };

/** Camp invitations an administrator shared with a Coach, Head Coach or ROF Staff member (owner 2026-12-11). */
export default function MentorCampSharedPage() {
  return <SharedCampInvitationsPage />;
}
