import type { Metadata } from "next";
import PermissionsGate from "@/app/components/auth/PermissionsGate";
import CampInvitationsPage from "@/app/components/camp-invitations/CampInvitationsPage";

export const metadata: Metadata = { title: "Camp Invitations" };

/** Olympiad Camp Invitations (owner 2026-12-06): ROF Staff and Head Coaches given sending access. */
export default function MentorCampInvitationsPage() {
  return (
    <PermissionsGate>
      <CampInvitationsPage />
    </PermissionsGate>
  );
}
