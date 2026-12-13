import type { Metadata } from "next";
import PermissionsGate from "@/app/components/auth/PermissionsGate";
import GroupsHome from "@/app/components/communication-groups/GroupsHome";

export const metadata: Metadata = { title: "Communication Groups" };

/** Communication Groups (owner 2026-12-13): the groups one belongs to (and, for administrators, every group). */
export default function TeacherCommunicationGroupsPage() {
  return (
    <PermissionsGate>
      <GroupsHome portal="/teacher" />
    </PermissionsGate>
  );
}
