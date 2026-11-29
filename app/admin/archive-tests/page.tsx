import type { Metadata } from "next";
import PermissionsGate from "@/app/components/auth/PermissionsGate";
import ArchiveTests from "@/app/components/test-management/ArchiveTests";

export const metadata: Metadata = { title: "Archive tests" };

/** Administrators: archive or restore any test (owner 2026-11-29). */
export default function AdminArchiveTestsPage() {
  return (
    <PermissionsGate>
      <ArchiveTests audience="admin" />
    </PermissionsGate>
  );
}
