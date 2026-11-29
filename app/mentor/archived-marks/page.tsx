import type { Metadata } from "next";
import PermissionsGate from "@/app/components/auth/PermissionsGate";
import ArchivedMarks from "@/app/components/test-management/ArchivedMarks";

export const metadata: Metadata = { title: "Archived marks" };

/** Archived marks (owner 2026-11-29): marks removed when a paper moved to its right test. */
export default function ArchivedMarksPage() {
  return (
    <PermissionsGate>
      <ArchivedMarks />
    </PermissionsGate>
  );
}
