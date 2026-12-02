"use client";

/**
 * One student of the teacher's schools: the profile, with the Administrator-granted
 * students.viewProfile (`GET /teacher/students/:id`), requested only when it is held.
 * (Teacher course homework — a student's assignment progress and submitting work for
 * them — was removed, owner 2026-12-02.)
 */
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { isApiError } from "@/lib/api/errors";
import { useSession } from "@/lib/auth/session";
import { formatDateTime, personName } from "@/lib/format";
import { useTeacherStudentProfile } from "@/lib/queries/teacher";
import { ErrorState, LoadingBlock } from "@/app/components/ui/feedback";
import { PageFrame } from "@/app/components/ui/PageFrame";
import { Card, Notice } from "@/app/admin/components/adminUi";

export default function TeacherStudentDetail({ studentId }: { studentId: string }) {
  const { can } = useSession();
  const mayProfile = can("students.viewProfile");

  const profile = useTeacherStudentProfile(studentId, mayProfile);
  const notFound = isApiError(profile.error) && profile.error.status === 404;

  const name = profile.data ? personName(profile.data) : "Student";

  const back = (
    <Link href="/teacher/dashboard" className="inline-flex items-center gap-1.5 text-xs font-medium text-indigo-600 hover:text-indigo-800 mb-4">
      <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" /> My students
    </Link>
  );

  if (!mayProfile) {
    return (
      <PageFrame title="Student">
        {back}
        <Notice tone="info">An administrator has not granted you permission to open students&apos; details.</Notice>
      </PageFrame>
    );
  }

  if (notFound) {
    return (
      <PageFrame title="Student">
        {back}
        <Notice tone="info">This student is not in one of your schools.</Notice>
      </PageFrame>
    );
  }

  return (
    <PageFrame title={name} description="A student of your schools.">
      {back}
      <section aria-labelledby="profile-h">
        <h2 id="profile-h" className="text-sm font-bold text-gray-700 uppercase tracking-wider mb-3">Profile</h2>
        {profile.isPending ? (
          <LoadingBlock />
        ) : profile.isError ? (
          <ErrorState error={profile.error} title="Couldn't load the profile" onRetry={() => profile.refetch()} />
        ) : (
          <Card className="p-5">
            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-3 text-sm" data-testid="teacher-student-profile">
              <Row label="Name">{personName(profile.data)}</Row>
              <Row label="Username">@{profile.data.username}</Row>
              <Row label="Grade">{profile.data.gradeLevel ?? "—"}</Row>
              <Row label="Division">{profile.data.division?.name ?? "—"}</Row>
              <Row label="School">{profile.data.school?.name ?? "—"}</Row>
              <Row label="Account">
                {!profile.data.account.isActive ? "Suspended" : !profile.data.account.activated ? "Not activated yet" : !profile.data.account.isApproved ? "Awaiting approval" : "Active"}
              </Row>
              <Row label="Enrolment">
                {profile.data.currentEnrolment ? `${profile.data.currentEnrolment.academicYear.name} · ${profile.data.currentEnrolment.status}` : "—"}
              </Row>
              <Row label="Last sign-in">{formatDateTime(profile.data.account.lastLoginAt) || "—"}</Row>
            </dl>
          </Card>
        )}
      </section>
    </PageFrame>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-[11px] font-semibold text-gray-500 uppercase tracking-wider">{label}</dt>
      <dd className="text-gray-800 mt-0.5">{children}</dd>
    </div>
  );
}
