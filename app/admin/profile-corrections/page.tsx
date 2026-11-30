import type { Metadata } from "next";
import PermissionsGate from "@/app/components/auth/PermissionsGate";
import AdminProfileCorrections from "@/app/components/students/AdminProfileCorrections";

export const metadata: Metadata = { title: "Profile corrections" };

/** Administrators: students' requests to correct official profile information (owner 2026-11-29). */
export default function Page() {
  return (
    <PermissionsGate>
      <AdminProfileCorrections />
    </PermissionsGate>
  );
}
