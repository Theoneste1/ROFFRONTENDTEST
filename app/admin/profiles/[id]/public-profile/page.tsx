import type { Metadata } from "next";
import PermissionsGate from "@/app/components/auth/PermissionsGate";
import AdminStudentPublicProfile from "@/app/components/students/AdminStudentPublicProfile";

export const metadata: Metadata = { title: "Achievements and public profile" };

/** Administrators: a student's official achievements, sharing settings and moderation (owner 2026-11-29). */
export default async function Page({ params }: PageProps<"/admin/profiles/[id]/public-profile">) {
  const { id } = await params;
  return (
    <PermissionsGate>
      <AdminStudentPublicProfile studentId={id} />
    </PermissionsGate>
  );
}
