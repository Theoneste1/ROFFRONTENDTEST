"use client";

/**
 * The coach's Students page (owner 2026-11-23): every student of the coach's programmes, every level — name, level, grade,
 * school and Olympiad subjects; never contact details. Filters: programme, level, search. Open a student for their profile.
 */
import { LIST_PAGE_SIZE } from "@/lib/list-page-size";
import { StudentCell, StudentUsernameCell } from "@/app/components/students/StudentCell";
import { useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useSession } from "@/lib/auth/session";
import { coachAccessApi, STUDENTS_VIEW_PROGRAMME } from "@/lib/coaches/coach-access";
import { useDivisions } from "@/lib/queries/divisions";
import { personName } from "@/lib/format";
import { EmptyState, ErrorState, LoadingBlock } from "@/app/components/ui/feedback";
import { PageFrame } from "@/app/components/ui/PageFrame";
import Pagination from "@/app/components/ui/Pagination";
import { Notice, SearchInput, TableCard, TableMessage, td, th } from "@/app/admin/components/adminUi";
import { FilterBar } from "@/app/components/ui/FilterBar";

const SUBJECT_LABEL: Record<string, string> = { MATHEMATICS: "Mathematics", PHYSICS: "Physics", COMPUTING: "Computing" };

export default function CoachStudents() {
  const { knownPermissions, permissionsStatus } = useSession();
  if (permissionsStatus === "loading") return <PageFrame title="Students"><LoadingBlock /></PageFrame>;
  if (!knownPermissions?.has(STUDENTS_VIEW_PROGRAMME)) {
    return <PageFrame title="Students"><Notice tone="info">This page is for coaches.</Notice></PageFrame>;
  }
  return <StudentsList />;
}

function StudentsList() {
  const [q, setQ] = useState("");
  const [programmeId, setProgrammeId] = useState("");
  const [division, setDivision] = useState("");
  const [page, setPage] = useState(1);
  const divisions = useDivisions();
  const f = { ...(q && { q }), ...(programmeId && { programmeId }), ...(division && { division }), page, limit: LIST_PAGE_SIZE };
  const list = useQuery({ queryKey: ["coach-students", f], queryFn: () => coachAccessApi.students(f), placeholderData: keepPreviousData });
  const reset = <T,>(set: (v: T) => void) => (v: T) => { setPage(1); set(v); };
  const levels = (divisions.data ?? []).filter((d) => d.isActive !== false);
  return (
    <PageFrame title="Students" description="Every student of your programmes, at every level. Contact details are not shown.">
      {/* Search and filters (owner 2026-11-25): "+ Add filter" and the active ones as chips. */}
      <FilterBar
        testId="coach-student-filters"
        search={<SearchInput value={q} onChange={reset(setQ)} placeholder="Name or username" label="Search students" />}
        onClearAll={() => { setPage(1); setProgrammeId(""); setDivision(""); }}
        filters={[
          // Offered when the coach has more than one programme.
          { key: "programmeId", kind: "select", label: "Programme", value: programmeId, onChange: reset(setProgrammeId), show: !!list.data && list.data.programmes.length > 1,
            options: (list.data?.programmes ?? []).map((p) => ({ label: p.name, value: p.id })) },
          { key: "division", kind: "select", label: "Level", value: division, onChange: reset(setDivision),
            options: levels.map((d) => ({ label: d.name, value: d.code })) },
        ]}
      />
      {list.isPending ? <LoadingBlock /> : list.isError ? (
        <ErrorState error={list.error} title="Couldn't load the students" onRetry={() => list.refetch()} />
      ) : list.data.programmes.length === 0 ? (
        <EmptyState title="No programme students to show" description="You are not a member of a programme, or seeing its students was turned off for you. Ask your Head Coach." />
      ) : (
        <TableCard footer={<Pagination page={list.data.meta.page} totalPages={list.data.meta.totalPages} total={list.data.meta.total} onPage={setPage} disabled={list.isFetching} />}>
          <thead><tr className="border-b border-gray-100">
            <th className={th}>Student</th><th className={th}>Username</th><th className={th}>Level</th><th className={th}>Grade</th><th className={th}>School</th><th className={th}>Olympiad subjects</th>
          </tr></thead>
          <tbody className="divide-y divide-gray-100/80" data-testid="coach-students">
            {list.data.data.length === 0 ? <TableMessage colSpan={6}>No student matches.</TableMessage> : list.data.data.map((s) => (
              <tr key={s.id} className="text-sm" data-testid={`coach-student-${s.username}`}>
                <td className={td}><StudentCell {...s} name={personName(s)} href={`/mentor/profiles/${s.id}`} /></td>
                <td className={td}><StudentUsernameCell username={s.username} href={`/mentor/profiles/${s.id}`} /></td>
                <td className={`${td} text-gray-700`}>{s.division?.name ?? "—"}</td>
                <td className={`${td} text-gray-700`}>{s.gradeLevel ?? "—"}</td>
                <td className={`${td} text-gray-700`}>{s.school?.name ?? "—"}</td>
                <td className={`${td} text-gray-700`}>{[...s.olympiadInterests.map((x) => SUBJECT_LABEL[x] ?? x), ...(s.olympiadInterestOther ? [s.olympiadInterestOther] : [])].join(", ") || "—"}</td>
              </tr>
            ))}
          </tbody>
        </TableCard>
      )}
    </PageFrame>
  );
}
