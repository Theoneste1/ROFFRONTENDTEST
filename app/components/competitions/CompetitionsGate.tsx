"use client";

/**
 * Every Competitions page in a portal: shown only on a backend with the `competitions` feature AND with one of the
 * page's permissions (amendment F — the page is guarded itself, never only by a hidden menu). While the backend or the
 * permissions are loading, it waits. The backend refuses anything not permitted regardless.
 */
import type { ReactNode } from "react";
import PermissionsGate from "@/app/components/auth/PermissionsGate";
import { AdminPage, Notice } from "@/app/admin/components/adminUi";
import { LoadingBlock } from "@/app/components/ui/feedback";
import { useSession } from "@/lib/auth/session";
import { useBackendCapabilities } from "@/lib/queries/capabilities";
import { competitionsSupported } from "@/lib/competitions/rules";
import type { Permission } from "@/lib/api/types";

export default function CompetitionsGate({ anyOf, title, children }: { anyOf: readonly Permission[]; title: string; children: ReactNode }) {
  return (
    <PermissionsGate>
      <Inner anyOf={anyOf} title={title}>
        {children}
      </Inner>
    </PermissionsGate>
  );
}

function Inner({ anyOf, title, children }: { anyOf: readonly Permission[]; title: string; children: ReactNode }) {
  const { detection, loading, waking } = useBackendCapabilities();
  const { can } = useSession();
  if (loading || !detection || waking) return <LoadingBlock />;
  if (!competitionsSupported(detection)) {
    return (
      <AdminPage title={title}>
        <Notice tone="info">Competitions are not available on this platform yet.</Notice>
      </AdminPage>
    );
  }
  if (!anyOf.some((p) => can(p))) {
    return (
      <AdminPage title={title}>
        <Notice tone="info">You do not have access to this page. Ask an Administrator if you need it.</Notice>
      </AdminPage>
    );
  }
  return <>{children}</>;
}
