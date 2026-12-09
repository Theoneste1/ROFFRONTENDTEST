"use client";

/**
 * Predefined e-mails (owner 2026-12-09), the administrators' page: those who manage them (email.bulkSend) write them and
 * choose who may send; an Administrator who may only send gets the sending page here.
 */
import { useSession } from "@/lib/auth/session";
import { useBackendCapabilities } from "@/lib/queries/capabilities";
import { predefinedAccess } from "@/lib/predefined-emails/rules";
import { Alert, LoadingBlock } from "@/app/components/ui/feedback";
import { AdminPage } from "@/app/admin/components/adminUi";
import ManagePredefinedEmails from "./ManagePredefinedEmails";
import { SendPredefinedEmailBody } from "./SendPredefinedEmail";

export default function PredefinedEmailsAdmin() {
  const { knownPermissions, permissionsStatus } = useSession();
  const { detection } = useBackendCapabilities();
  const access = predefinedAccess(detection, knownPermissions);
  return (
    <AdminPage title="Predefined e-mails" description="E-mails written in advance, with their documents, for the people you choose to send to schools and others.">
      {permissionsStatus === "loading" || !detection ? <LoadingBlock /> : access.manage ? (
        <ManagePredefinedEmails canSend={access.send} />
      ) : access.send ? (
        <SendPredefinedEmailBody portal="admin" groups={access.groups} />
      ) : (
        <Alert tone="info">You don&apos;t have access to predefined e-mails.</Alert>
      )}
    </AdminPage>
  );
}
