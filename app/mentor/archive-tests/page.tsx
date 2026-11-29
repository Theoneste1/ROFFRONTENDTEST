import type { Metadata } from "next";
import PermissionsGate from "@/app/components/auth/PermissionsGate";
import ArchiveTests from "@/app/components/test-management/ArchiveTests";

export const metadata: Metadata = { title: "Archive tests" };

/** Coaches and Head Coaches: archive or restore the tests of their own subjects (owner 2026-11-29). */
export default function MentorArchiveTestsPage() {
  return (
    <PermissionsGate>
      <ArchiveTests audience="coach" />
    </PermissionsGate>
  );
}
