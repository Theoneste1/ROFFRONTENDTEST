import type { Metadata } from "next";
import PermissionsGate from "@/app/components/auth/PermissionsGate";
import MarksReport from "@/app/components/reports/MarksReport";

export const metadata: Metadata = { title: "Marks reports" };

/** Programme marks reports (owner 2026-11-29). Administrators: every programme. */
export default function MarksReportsPage() {
  return (
    <PermissionsGate>
      <MarksReport />
    </PermissionsGate>
  );
}
