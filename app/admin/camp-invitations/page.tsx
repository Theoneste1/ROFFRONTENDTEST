import type { Metadata } from "next";
import PermissionsGate from "@/app/components/auth/PermissionsGate";
import CampInvitationsPage from "@/app/components/camp-invitations/CampInvitationsPage";

export const metadata: Metadata = { title: "Camp Invitations" };

/** Olympiad Camp Invitations (owner 2026-12-06): managers and senders in the administrators' portal. */
export default function AdminCampInvitationsPage() {
  return (
    <PermissionsGate>
      <CampInvitationsPage />
    </PermissionsGate>
  );
}
