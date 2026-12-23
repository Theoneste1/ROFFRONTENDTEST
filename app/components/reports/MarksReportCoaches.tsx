"use client";

/**
 * Coaches in the marks report (owner 2026-11-30): "The coach can also edit the marks if the Head Coach gives them the
 * access."
 *   - CoachAccessPanel: the subject's Head Coach, or an Administrator, switches each Coach's access to this subject's
 *     marks report on or off (off by default).
 *   - MarkChangesPanel: the marks Coaches changed (Head Coaches and Administrators every one of the subject; a Coach
 *     their own).
 *   - ChangeMarkDialog: a Coach with access changes an approved question mark, with a reason. Owner 2026-11-30: "Head
 *     Coaches do not have to approve … changed automatically" — it applies at once; the old mark is kept as history.
 * The server checks every rule again.
 */
import Pagination from "@/app/components/ui/Pagination";
import { usePagedRows } from "@/app/components/ui/usePagedRows";
import { useId, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { marksApi, marksReportsApi, type MarkChange, type MarksAudience } from "@/lib/api/marks-reports";
import { errorMessage } from "@/lib/api/errors";
import { formatDateTime } from "@/lib/format";
import { markText } from "@/lib/reports/marks-report";
import { Alert, ErrorState, LoadingBlock } from "@/app/components/ui/feedback";
import { Modal, btnPrimary, btnSecondary } from "@/app/admin/components/adminUi";

const field = "mt-1 block w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/30";

export function CoachAccessPanel({ programmeId, programmeName }: { programmeId: string; programmeName: string }) {
  const qc = useQueryClient();
  const api = marksApi("staff");
  const key = ["marks-report", "coach-access", programmeId];
  const q = useQuery({ queryKey: key, queryFn: () => api.access(programmeId) });
  const [problem, setProblem] = useState<string | null>(null);
  const m = useMutation({
    mutationFn: (x: { coachId: string; granted: boolean }) => api.setAccess({ programmeId, ...x }),
    onSuccess: (list) => { setProblem(null); qc.setQueryData(key, list); },
    onError: (e) => setProblem(errorMessage(e)),
  });
  return (
    <details className="mb-5 rounded-xl border border-gray-100 bg-white p-4 shadow-sm" data-testid="mr-coach-access">
      <summary className="cursor-pointer text-sm font-semibold text-gray-900">Coach access to the {programmeName} marks report</summary>
      <p className="mt-2 text-xs text-gray-600">A Coach with access opens this subject&apos;s report, filters and exports it, records Suspected to Cheat / Coming to Camp, and can change approved marks (applied at once, every change listed below). Off by default.</p>
      {problem && <div className="mt-2"><Alert tone="error">{problem}</Alert></div>}
      {q.isPending ? <LoadingBlock /> : q.isError ? <ErrorState error={q.error} title="Couldn't load the coaches" onRetry={() => q.refetch()} /> : q.data.length === 0 ? (
        <p className="mt-2 text-sm text-gray-600">This subject has no Coaches yet.</p>
      ) : (
        <ul className="mt-2 divide-y divide-gray-100">
          {q.data.map((c) => (
            <li key={c.coachId} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
              <span><span className="font-semibold text-gray-900">{c.name}</span> <span className="text-gray-600">@{c.username}</span>
                {c.granted && c.grantedBy && <span className="block text-xs text-gray-600">Given by {c.grantedBy}{c.grantedAt && `, ${formatDateTime(c.grantedAt)}`}</span>}</span>
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={c.granted} disabled={m.isPending} onChange={(e) => m.mutate({ coachId: c.coachId, granted: e.target.checked })} data-testid={`mr-access-${c.username}`} />
                {c.granted ? "Has access" : "No access"}
              </label>
            </li>
          ))}
        </ul>
      )}
    </details>
  );
}

export function MarkChangesPanel({ audience, programmeId }: { audience: MarksAudience; programmeId: string }) {
  const api = marksApi(audience);
  const q = useQuery({ queryKey: ["marks-report", "mark-changes", audience, programmeId], queryFn: () => api.markChanges({ programmeId }) });
  const pending = audience === "staff" ? (q.data ?? []).filter((c) => c.status === "PENDING") : [];
  const { pageRows, pager } = usePagedRows(q.data ?? []);
  return (
    <details className="mb-5 rounded-xl border border-gray-100 bg-white p-4 shadow-sm" aria-label="Mark changes" data-testid="mr-mark-changes">
      <summary className="cursor-pointer text-sm font-semibold text-gray-900">
        {audience === "coach" ? "My mark changes" : "Mark changes made by Coaches"}{q.data ? ` (${q.data.length})` : ""}
      </summary>
      {audience === "coach" && <p className="mt-1 text-xs text-gray-600">To change an approved mark, click it in the table below. The change applies at once; the old mark is kept as history.</p>}
      {pending.length > 0 && <PendingSheetRequests items={pending} onDecided={() => q.refetch()} />}
      {q.isPending ? <LoadingBlock /> : q.isError ? <ErrorState error={q.error} title="Couldn't load the mark changes" onRetry={() => q.refetch()} /> : q.data.length === 0 ? (
        <p className="mt-2 text-sm text-gray-600">None yet.</p>
      ) : (
        <ul className="mt-2 divide-y divide-gray-100">
          {pageRows.map((c) => (
            <li key={c.id} className="py-2 text-sm" data-testid={`mr-change-${c.id}`}>
              <p className="font-semibold text-gray-900">{c.student ?? "—"} · {c.testTitle} · Q{c.question}: {markText(c.oldMarks)} → {markText(c.newMarks)} <span className="font-normal text-gray-600">(out of {c.maxMarks})</span></p>
              <p className="text-xs text-gray-700">“{c.reason}” — {c.requestedBy ?? "—"}, {formatDateTime(c.requestedAt)}</p>
            </li>
          ))}
        </ul>
      )}
      {q.data && <Pagination {...pager} />}
    </details>
  );
}

export function ChangeMarkDialog({ submissionId, student, question, maxMarks, current, onClose, onDone }: {
  submissionId: string; student: string; question: number; maxMarks: number; current: number; onClose: () => void; onDone: (text: string) => void;
}) {
  const id = useId();
  const [marks, setMarks] = useState("");
  const [reason, setReason] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const m = useMutation({
    mutationFn: (n: number) => marksApi("coach").change({ submissionId, questionOrder: question, newMarks: n, reason: reason.trim() }),
    onSuccess: (c) => onDone(`Question ${question} changed: ${markText(c.oldMarks)} → ${markText(c.newMarks)}. The total is updated.`),
    onError: (e) => setProblem(errorMessage(e)),
  });
  function submit(e: FormEvent) {
    e.preventDefault();
    const n = Number(marks.replace(",", "."));
    if (marks.trim() === "" || !Number.isFinite(n) || n < 0 || n > maxMarks || Math.round(n * 100) !== n * 100) return setProblem(`Enter a mark from 0 to ${maxMarks}, with at most two decimals.`);
    if (n === current) return setProblem("The new mark is the same as the approved mark. Enter a different mark.");
    if (reason.trim().length < 3) return setProblem("Give the reason (at least 3 characters). It is kept with the change.");
    setProblem(null);
    m.mutate(n);
  }
  return (
    <Modal title={`Change the mark: ${student}, question ${question}`} onClose={onClose}>
      <form onSubmit={submit} noValidate className="space-y-3" data-testid="mr-propose-form">
        {problem && <Alert tone="error">{problem}</Alert>}
        <p className="text-sm text-gray-800">Approved mark: <span className="font-semibold">{markText(current)}</span> out of {maxMarks}. The change applies at once; the old mark is kept as history.</p>
        <div>
          <label htmlFor={`${id}-m`} className="block text-xs font-semibold text-gray-700">New mark</label>
          <input id={`${id}-m`} inputMode="decimal" className={`${field} w-32`} value={marks} onChange={(e) => setMarks(e.target.value)} data-testid="mr-propose-marks" />
        </div>
        <div>
          <label htmlFor={`${id}-r`} className="block text-xs font-semibold text-gray-700">Reason</label>
          <textarea id={`${id}-r`} rows={2} maxLength={500} className={field} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Part (b) was correct; it was missed." data-testid="mr-propose-reason" />
        </div>
        <div className="flex justify-end gap-3">
          <button type="button" className={btnSecondary} onClick={onClose}>Cancel</button>
          <button type="submit" className={btnPrimary} disabled={m.isPending} data-testid="mr-propose-send">{m.isPending ? "Saving…" : "Change the mark"}</button>
        </div>
      </form>
    </Modal>
  );
}

/**
 * Google Workspace (2027-01; owner decision 2): mark changes proposed in a Google spreadsheet wait here for the subject's
 * Head Coach or an Administrator. Approving applies the change exactly as a correction (the old mark kept as history);
 * rejecting needs a reason. The LMS refuses an approval if the approved mark changed since the request.
 */
function PendingSheetRequests({ items, onDecided }: { items: MarkChange[]; onDecided: () => void }) {
  const [reasonFor, setReasonFor] = useState<string | null>(null);
  const [reason, setReason] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const m = useMutation({
    mutationFn: (v: { id: string; decision: "approve" | "reject" }) => (v.decision === "approve" ? marksReportsApi.approveChange(v.id) : marksReportsApi.rejectChange(v.id, reason.trim())),
    onSuccess: (c, v) => { setReasonFor(null); setReason(""); setProblem(null); setDone(v.decision === "approve" ? `Approved: Q${c.question} is now ${markText(c.newMarks)}; the total is updated.` : "Rejected: the approved mark stays."); onDecided(); },
    onError: (e) => setProblem(errorMessage(e)),
  });
  return (
    <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50 p-3" data-testid="mr-sheet-requests">
      <p className="text-sm font-semibold text-amber-900">From spreadsheets — awaiting your decision ({items.length})</p>
      {problem && <div className="mt-2"><Alert tone="error">{problem}</Alert></div>}
      {done && <p className="mt-2 text-sm text-emerald-800">{done}</p>}
      <ul className="mt-2 divide-y divide-amber-100">
        {items.map((c) => (
          <li key={c.id} className="py-2 text-sm">
            <p className="font-semibold text-gray-900">{c.student ?? "—"} · {c.testTitle} · Q{c.question}: {markText(c.oldMarks)} → {markText(c.newMarks)} <span className="font-normal text-gray-600">(out of {c.maxMarks})</span></p>
            <p className="text-xs text-gray-700">{c.reason} — {c.requestedBy ?? "—"}, {formatDateTime(c.requestedAt)}</p>
            {reasonFor === c.id ? (
              <div className="mt-2 space-y-2">
                <textarea rows={2} maxLength={500} className={field} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Why the approved mark stays" aria-label="Reason for rejecting" />
                <div className="flex flex-wrap gap-2">
                  <button type="button" className={btnSecondary} onClick={() => setReasonFor(null)}>Cancel</button>
                  <button type="button" className={btnPrimary} disabled={m.isPending || reason.trim().length < 3} onClick={() => m.mutate({ id: c.id, decision: "reject" })}>Reject</button>
                </div>
              </div>
            ) : (
              <div className="mt-2 flex flex-wrap gap-2">
                <button type="button" className={btnPrimary} disabled={m.isPending} onClick={() => m.mutate({ id: c.id, decision: "approve" })} data-testid={`mr-approve-${c.id}`}>Approve</button>
                <button type="button" className={btnSecondary} disabled={m.isPending} onClick={() => { setReasonFor(c.id); setReason(""); }}>Reject…</button>
              </div>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
