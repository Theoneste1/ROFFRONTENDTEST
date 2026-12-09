import type { Metadata } from "next";
import PermissionsGate from "@/app/components/auth/PermissionsGate";
import PredefinedEmailsAdmin from "@/app/components/predefined-emails/PredefinedEmailsAdmin";

export const metadata: Metadata = { title: "Predefined e-mails" };

/** Predefined e-mails (owner 2026-12-09): write them, their documents and who may send (email.bulkSend). */
export default function AdminPredefinedEmailsPage() {
  return (
    <PermissionsGate>
      <PredefinedEmailsAdmin />
    </PermissionsGate>
  );
}
