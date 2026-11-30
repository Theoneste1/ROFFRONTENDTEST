"use client";

/**
 * Coaches in the marks report (owner 2026-11-30): "The coach can also edit the marks if the Head Coach gives them the
 * access."
 *   - CoachAccessPanel: the subject's Head Coach, or an Administrator, switches each Coach's access to this subject's
 *     marks report on or off (off by default).
 *   - MarkChangesPanel: the mark changes Coaches proposed. The subject's Head Coach approves (the mark changes, the old
 *     one kept as history, the total and results follow) or rejects; Administrators see them; a Coach sees their own and
 *     can withdraw a pending one.
 *   - ProposeMarkDialog: a Coach with access proposes a new mark for an approved question mark, with a reason.
 * The server checks every rule again.
 */
import { useId, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { marksApi, type MarkChange, type MarkChangeStatus, type MarksAudience } from "@/lib/api/marks-reports";
import { errorMessage } from "@/lib/api/errors";
import { formatDateTime } from "@/lib/format";
import { markText } from "@/lib/reports/marks-report";
import { Alert, ErrorState, LoadingBlock } from "@/app/components/ui/feedback";
import { Modal, btnPrimary, btnSecondary } from "@/app/admin/components/adminUi";

const field = "mt-1 block w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 focus:border-[#00428C] focus:outline-none focus:ring-2 focus:ring-[#00428C]/30";
const STATUS_LABEL: Record<MarkChangeStatus, string> = { PENDING: "Waiting for the Head Coach", APPROVED: "Approved", REJECTED: "Rejected", WITHDRAWN: "Withdrawn" };
const STATUS_BADGE: Record<MarkChangeStatus, string> = {
  PENDING: "bg-amber-100 text-amber-900", APPROVED: "bg-[#00428C]/10 text-[#00428C]", REJECTED: "bg-rose-100 text-rose-900", WITHDRAWN: "bg-slate-100 text-slate-700",
};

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
      <p className="mt-2 text-xs text-gray-600">A Coach with access opens this subject&apos;s report, filters and exports it, records Suspected to Cheat / Coming to Camp, and proposes mark changes for the Head Coach to approve. Off by default.</p>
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

export function MarkChangesPanel({ audience, programmeId, canDecide }: { audience: MarksAudience; programmeId: string; canDecide: boolean }) {
  const qc = useQueryClient();
  const api = marksApi(audience);
  const [status, setStatus] = useState<MarkChangeStatus | "">("PENDING");
  const key = ["marks-report", "mark-changes", audience, programmeId, status];
  const q = useQuery({ queryKey: key, queryFn: () => api.markChanges({ programmeId, status: status || undefined }) });
  const [deciding, setDeciding] = useState<{ change: MarkChange; approve: boolean } | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const withdraw = useMutation({
    mutationFn: (id: string) => api.withdraw(id),
    onSuccess: async () => { setProblem(null); await qc.invalidateQueries({ queryKey: ["marks-report"] }); },
    onError: (e) => setProblem(errorMessage(e)),
  });
  return (
    <section className="mb-5 rounded-xl border border-gray-100 bg-white p-4 shadow-sm" aria-label="Proposed mark changes" data-testid="mr-mark-changes">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-semibold text-gray-900">{audience === "coach" ? "My proposed mark changes" : "Proposed mark changes"}</p>
        <select aria-label="Show" className={`${field} mt-0 w-auto`} value={status} onChange={(e) => setStatus(e.target.value as MarkChangeStatus | "")}>
          <option value="PENDING">Waiting</option><option value="APPROVED">Approved</option><option value="REJECTED">Rejected</option><option value="WITHDRAWN">Withdrawn</option><option value="">All</option>
        </select>
      </div>
      {audience === "coach" && <p className="mt-1 text-xs text-gray-600">To propose a change, click an approved mark in the table below. Nothing changes until the Head Coach approves.</p>}
      {problem && <div className="mt-2"><Alert tone="error">{problem}</Alert></div>}
      {q.isPending ? <LoadingBlock /> : q.isError ? <ErrorState error={q.error} title="Couldn't load the proposed changes" onRetry={() => q.refetch()} /> : q.data.length === 0 ? (
        <p className="mt-2 text-sm text-gray-600">None.</p>
      ) : (
        <ul className="mt-2 divide-y divide-gray-100">
          {q.data.map((c) => (
            <li key={c.id} className="flex flex-wrap items-start justify-between gap-3 py-2 text-sm" data-testid={`mr-change-${c.id}`}>
              <div className="min-w-0">
                <p className="font-semibold text-gray-900">{c.student ?? "—"} · {c.testTitle} · Q{c.question}: {markText(c.oldMarks)} → {markText(c.newMarks)} <span className="font-normal text-gray-600">(out of {c.maxMarks})</span></p>
                <p className="text-xs text-gray-700">“{c.reason}” — {c.requestedBy ?? "—"}, {formatDateTime(c.requestedAt)}</p>
                {c.decidedBy && <p className="text-xs text-gray-600">{STATUS_LABEL[c.status]} by {c.decidedBy}{c.decidedAt && `, ${formatDateTime(c.decidedAt)}`}{c.decisionNote && `: “${c.decisionNote}”`}</p>}
              </div>
              <div className="flex items-center gap-2">
                <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${STATUS_BADGE[c.status]}`}>{STATUS_LABEL[c.status]}</span>
                {c.status === "PENDING" && canDecide && (
                  <>
                    <button type="button" className={btnPrimary} onClick={() => setDeciding({ change: c, approve: true })} data-testid={`mr-approve-${c.id}`}>Approve</button>
                    <button type="button" className={btnSecondary} onClick={() => setDeciding({ change: c, approve: false })}>Reject</button>
                  </>
                )}
                {c.status === "PENDING" && audience === "coach" && (
                  <button type="button" className={btnSecondary} disabled={withdraw.isPending} onClick={() => withdraw.mutate(c.id)}>Withdraw</button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
      {deciding && <DecideDialog change={deciding.change} approve={deciding.approve} onClose={() => setDeciding(null)}
        onDone={async () => { setDeciding(null); await qc.invalidateQueries({ queryKey: ["marks-report"] }); }} />}
    </section>
  );
}

function DecideDialog({ change, approve, onClose, onDone }: { change: MarkChange; approve: boolean; onClose: () => void; onDone: () => Promise<void> }) {
  const id = useId();
  const [note, setNote] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const m = useMutation({
    mutationFn: () => marksApi("staff").decide(change.id, approve, note.trim()),
    onSuccess: onDone,
    onError: (e) => setProblem(errorMessage(e)),
  });
  return (
    <Modal title={approve ? "Approve this mark change?" : "Reject this mark change?"} onClose={onClose}>
      <form onSubmit={(e) => { e.preventDefault(); m.mutate(); }} className="space-y-3" data-testid="mr-decide-form">
        {problem && <Alert tone="error">{problem}</Alert>}
        <p className="text-sm text-gray-800">{change.student ?? "—"} · {change.testTitle} · Question {change.question}: <span className="font-semibold">{markText(change.oldMarks)} → {markText(change.newMarks)}</span> (out of {change.maxMarks}). Proposed by {change.requestedBy ?? "—"}: “{change.reason}”</p>
        <p className="text-xs text-gray-600">{approve ? "The approved mark becomes the new one; the old mark is kept as history and the total and results follow." : "Nothing changes; the Coach sees your note."}</p>
        <div>
          <label htmlFor={`${id}-n`} className="block text-xs font-semibold text-gray-700">Note (optional)</label>
          <textarea id={`${id}-n`} rows={2} maxLength={500} className={field} value={note} onChange={(e) => setNote(e.target.value)} />
        </div>
        <div className="flex justify-end gap-3">
          <button type="button" className={btnSecondary} onClick={onClose}>Cancel</button>
          <button type="submit" className={btnPrimary} disabled={m.isPending} data-testid="mr-decide-confirm">{m.isPending ? "Saving…" : approve ? "Approve the change" : "Reject"}</button>
        </div>
      </form>
    </Modal>
  );
}

export function ProposeMarkDialog({ submissionId, student, question, maxMarks, current, onClose, onDone }: {
  submissionId: string; student: string; question: number; maxMarks: number; current: number; onClose: () => void; onDone: (text: string) => void;
}) {
  const id = useId();
  const [marks, setMarks] = useState("");
  const [reason, setReason] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const m = useMutation({
    mutationFn: (n: number) => marksApi("coach").propose({ submissionId, questionOrder: question, newMarks: n, reason: reason.trim() }),
    onSuccess: () => onDone(`Your change of Q${question} (${markText(current)} → ${marks}) was sent to the Head Coach.`),
    onError: (e) => setProblem(errorMessage(e)),
  });
  function submit(e: FormEvent) {
    e.preventDefault();
    const n = Number(marks.replace(",", "."));
    if (marks.trim() === "" || !Number.isFinite(n) || n < 0 || n > maxMarks || Math.round(n * 100) !== n * 100) return setProblem(`Enter a mark from 0 to ${maxMarks}, with at most two decimals.`);
    if (n === current) return setProblem("The new mark is the same as the approved mark. Enter a different mark.");
    if (reason.trim().length < 3) return setProblem("Give the reason (at least 3 characters). The Head Coach reads it.");
    setProblem(null);
    m.mutate(n);
  }
  return (
    <Modal title={`Propose a new mark: ${student}, question ${question}`} onClose={onClose}>
      <form onSubmit={submit} noValidate className="space-y-3" data-testid="mr-propose-form">
        {problem && <Alert tone="error">{problem}</Alert>}
        <p className="text-sm text-gray-800">Approved mark: <span className="font-semibold">{markText(current)}</span> out of {maxMarks}. Nothing changes until the Head Coach approves.</p>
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
          <button type="submit" className={btnPrimary} disabled={m.isPending} data-testid="mr-propose-send">{m.isPending ? "Sending…" : "Send to the Head Coach"}</button>
        </div>
      </form>
    </Modal>
  );
}
