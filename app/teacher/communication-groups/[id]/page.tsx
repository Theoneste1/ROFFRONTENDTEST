import type { Metadata } from "next";
import { Suspense } from "react";
import PermissionsGate from "@/app/components/auth/PermissionsGate";
import GroupPage from "@/app/components/communication-groups/GroupPage";
import { LoadingBlock } from "@/app/components/ui/feedback";

export const metadata: Metadata = { title: "Communication Group" };

/** One Communication Group (owner 2026-12-13): overview, discussions, members, announcements and, as allowed, e-mails, reports and settings. */
export default async function TeacherCommunicationGroupPage({ params }: PageProps<"/teacher/communication-groups/[id]">) {
  const { id } = await params;
  return (
    <PermissionsGate>
      <Suspense fallback={<LoadingBlock />}>
        <GroupPage portal="/teacher" id={id} />
      </Suspense>
    </PermissionsGate>
  );
}
