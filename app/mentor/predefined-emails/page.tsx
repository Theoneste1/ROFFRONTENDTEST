import type { Metadata } from "next";
import PermissionsGate from "@/app/components/auth/PermissionsGate";
import SendPredefinedEmail from "@/app/components/predefined-emails/SendPredefinedEmail";

export const metadata: Metadata = { title: "Send e-mails" };

/** Predefined e-mails (owner 2026-12-09): sending, for Coaches, Head Coaches and ROF Staff given sending access (emails.sendPredefined). */
export default function MentorPredefinedEmailsPage() {
  return (
    <PermissionsGate>
      <SendPredefinedEmail portal="mentor" />
    </PermissionsGate>
  );
}
