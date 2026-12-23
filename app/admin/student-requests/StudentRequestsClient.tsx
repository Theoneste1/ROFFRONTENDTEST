'use client';

/**
 * Student requests (Google Workspace, 2027-01; Administrators): corrections of students' details and new students
 * proposed in Google spreadsheets. Nothing was applied from the spreadsheet; approving here applies it through the normal
 * account rules (a school change is a claim in the affiliation workflow; a new student is invited by e-mail).
 */
import Pagination from "@/app/components/ui/Pagination";
import { usePagedRows } from "@/app/components/ui/usePagedRows";
import { useId, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSession } from "@/lib/auth/session";
import { errorMessage } from "@/lib/api/errors";
import { formatDateTime } from "@/lib/format";
import { studentRequestsApi, type StudentChangeRequest } from "@/lib/api/google-workspace";
import { KIND_LABEL, describeStudentChange } from "@/lib/admin/google-workspace";
import { FilterPills, PageFrame } from "@/app/components/ui/PageFrame";
import { Alert, ErrorState, LoadingBlock } from "@/app/components/ui/feedback";
import { Card, Modal, Notice, btnPrimary, btnSecondary } from "@/app/admin/components/adminUi";

const field = "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand-200";
type Status = StudentChangeRequest["status"];

export default function StudentRequestsClient() {
  const { role } = useSession();
  const [status, setStatus] = useState<Status>("PENDING");
  const [notice, setNotice] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const [deciding, setDeciding] = useState<{ r: StudentChangeRequest; decision: "APPROVE" | "REJECT" } | null>(null);
  const allowed = role === "ADMIN" || role === "SUPER_ADMIN";
  const q = useQuery({ queryKey: ["admin", "student-requests", status], queryFn: () => studentRequestsApi.list({ status }), enabled: allowed });
  const { pageRows, pager } = usePagedRows(q.data ?? [], status);
  if (role && !allowed) return <PageFrame title="Student Requests"><Alert tone="info">Only an Administrator decides on student requests.</Alert></PageFrame>;
  return (
    <PageFrame title="Student Requests" description="Corrections of students' details and new students proposed in Google spreadsheets. Nothing changes until you approve.">
      {notice && <Notice tone={notice.tone} onClose={() => setNotice(null)}>{notice.text}</Notice>}
      <div className="space-y-3">
        <FilterPills<Status> label="Status" value={status} onChange={setStatus} options={[
          { label: "Pending", value: "PENDING" }, { label: "Approved", value: "APPROVED" }, { label: "Rejected", value: "REJECTED" }, { label: "Replaced", value: "WITHDRAWN" },
        ]} />
        {q.isPending ? <LoadingBlock /> : q.isError ? <ErrorState error={q.error} title="Couldn't load the requests" onRetry={() => q.refetch()} /> : q.data.length === 0 ? (
          <Alert tone="info">No requests here.</Alert>
        ) : (
          <ul className="space-y-2" data-testid="student-requests">
            {pageRows.map((r) => (
              <li key={r.id}>
                <Card className="p-3 text-sm">
                  <p className="font-semibold text-gray-900 break-words">{KIND_LABEL[r.kind]} · {r.student ?? "New student"}{r.username ? ` (@${r.username})` : ""}</p>
                  <p className="text-gray-800 break-words">{describeStudentChange(r.kind, r.current, r.proposed)}</p>
                  {r.duplicates.length > 0 && (
                    <p className="text-xs text-amber-800 break-words">Possible duplicates: {r.duplicates.map((d) => `${d.name} (@${d.username}${d.school ? `, ${d.school}` : ""})`).join("; ")}</p>
                  )}
                  <p className="text-xs text-gray-500">Proposed {formatDateTime(r.requestedAt)} by {r.requestedBy}{r.decidedAt ? ` · decided ${formatDateTime(r.decidedAt)} by ${r.decidedBy ?? "—"}${r.decisionNote ? ` — “${r.decisionNote}”` : ""}` : ""}</p>
                  {r.status === "PENDING" && (
                    <div className="mt-2 flex flex-wrap gap-2">
                      <button type="button" className={btnPrimary} onClick={() => setDeciding({ r, decision: "APPROVE" })} data-testid={`sr-approve-${r.id}`}>Approve</button>
                      <button type="button" className={btnSecondary} onClick={() => setDeciding({ r, decision: "REJECT" })}>Reject</button>
                    </div>
                  )}
                </Card>
              </li>
            ))}
          </ul>
        )}
        {q.data && <Pagination {...pager} />}
      </div>
      {deciding && (
        <DecideDialog
          request={deciding.r}
          decision={deciding.decision}
          onClose={() => setDeciding(null)}
          onDone={(text) => { setDeciding(null); setNotice({ tone: "success", text }); q.refetch(); }}
        />
      )}
    </PageFrame>
  );
}

function DecideDialog({ request: r, decision, onClose, onDone }: { request: StudentChangeRequest; decision: "APPROVE" | "REJECT"; onClose: () => void; onDone: (text: string) => void }) {
  const id = useId();
  const qc = useQueryClient();
  const [note, setNote] = useState("");
  const [email, setEmail] = useState("");
  const [username, setUsername] = useState("");
  const [notDuplicate, setNotDuplicate] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const isNew = r.kind === "NEW_STUDENT";
  const m = useMutation({
    mutationFn: () => decision === "REJECT"
      ? studentRequestsApi.reject(r.id, note.trim())
      : studentRequestsApi.approve(r.id, { ...(note.trim() && { note: note.trim() }), ...(isNew && { email: email.trim(), ...(username.trim() && { username: username.trim() }), confirmNotDuplicate: notDuplicate }) }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["admin", "student-requests"] }); onDone(decision === "REJECT" ? "Rejected. Nothing changed." : isNew ? "Approved: the student was invited by e-mail." : "Approved and applied."); },
    onError: (e) => setProblem(errorMessage(e)),
  });
  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (decision === "REJECT" && note.trim().length < 3) return setProblem("Give the reason (at least 3 characters).");
    if (decision === "APPROVE" && isNew && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return setProblem("Give the new student's e-mail: the invitation is sent there.");
    if (decision === "APPROVE" && isNew && r.duplicates.length > 0 && !notDuplicate) return setProblem("Check the possible duplicates and confirm this is a different person, or reject the request.");
    setProblem(null);
    m.mutate();
  }
  return (
    <Modal title={`${decision === "APPROVE" ? "Approve" : "Reject"}: ${KIND_LABEL[r.kind]}`} onClose={onClose}>
      <form noValidate onSubmit={submit} className="space-y-3">
        {problem && <Alert tone="error">{problem}</Alert>}
        <p className="text-sm text-gray-800 break-words">{describeStudentChange(r.kind, r.current, r.proposed)}</p>
        {decision === "APPROVE" && isNew && (
          <>
            <div><label htmlFor={`${id}-e`} className="block text-xs font-semibold text-gray-700">Student&apos;s e-mail</label><input id={`${id}-e`} type="email" className={field} value={email} onChange={(e) => setEmail(e.target.value)} /></div>
            <div><label htmlFor={`${id}-u`} className="block text-xs font-semibold text-gray-700">Username (optional)</label><input id={`${id}-u`} className={field} value={username} onChange={(e) => setUsername(e.target.value)} /></div>
            {r.duplicates.length > 0 && <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={notDuplicate} onChange={(e) => setNotDuplicate(e.target.checked)} /> I checked: this is not one of the students listed</label>}
          </>
        )}
        <div><label htmlFor={`${id}-n`} className="block text-xs font-semibold text-gray-700">{decision === "REJECT" ? "Reason" : "Note (optional)"}</label><textarea id={`${id}-n`} rows={2} maxLength={500} className={field} value={note} onChange={(e) => setNote(e.target.value)} /></div>
        <div className="flex justify-end gap-2">
          <button type="button" className={btnSecondary} onClick={onClose}>Cancel</button>
          <button type="submit" className={btnPrimary} disabled={m.isPending}>{m.isPending ? "Saving…" : decision === "APPROVE" ? "Approve" : "Reject"}</button>
        </div>
      </form>
    </Modal>
  );
}
