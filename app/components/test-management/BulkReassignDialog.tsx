"use client";

/**
 * Reassign selected answers at once (owner 2026-11-28: "reassign all the exams submitted in Middle Math into Junior Math
 * in bulk"). Choose the correct test and level, give the reason, press Check: the server checks every answer exactly as
 * Reassign does and says which would move and which cannot (with the reason); nothing changes yet. Then Move moves the
 * ready ones, each with its correction record and audit entry. Answers, pages and files are never changed. Marks already
 * given under the wrong test are listed per answer and discarded only after the confirmation tick (owner 2026-11-29).
 */
import { useId, useState, type FormEvent } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { submissionReassignmentApi, type ReassignManyResult } from "@/lib/api/test-submissions";
import { testsApi } from "@/lib/api/tests";
import { errorMessage } from "@/lib/api/errors";
import { useTestLevelOptions } from "@/lib/queries/divisions";
import { Alert } from "@/app/components/ui/feedback";
import { Modal, btnPrimary, btnSecondary } from "@/app/admin/components/adminUi";
import { useTestSubjects } from "./shared";

const field = "mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/30";
const labelCls = "block text-xs font-semibold text-slate-800";

export default function BulkReassignDialog({ ids, onClose, onDone }: { ids: string[]; onClose: () => void; onDone: (r: ReassignManyResult) => void }) {
  const uid = useId();
  const subjects = useTestSubjects();
  const levels = useTestLevelOptions().filter((o) => o.value !== "ALL");
  const [subjectId, setSubjectId] = useState("");
  const [testId, setTestId] = useState("");
  const [level, setLevel] = useState("");
  const [reason, setReason] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const [check, setCheck] = useState<ReassignManyResult | null>(null);
  const [discardOk, setDiscardOk] = useState(false);
  const discardCount = (check?.ok ?? []).reduce((n, o) => n + (o.marksToDiscard?.length ?? 0), 0);
  const tests = useQuery({
    queryKey: ["tests", "bulk-reassign-destinations", subjectId],
    queryFn: () => testsApi.list({ status: "PUBLISHED", subjectId: subjectId || undefined, limit: 100 }),
    enabled: !!subjectId,
  });
  const body = () => ({ submissionIds: ids, testId, ...(level && { level }), reason: reason.trim() });
  const dry = useMutation({
    mutationFn: () => submissionReassignmentApi.reassignMany({ ...body(), dryRun: true }),
    onSuccess: (r) => { setCheck(r); setProblem(null); },
    onError: (e) => setProblem(errorMessage(e)),
  });
  const move = useMutation({
    mutationFn: () => submissionReassignmentApi.reassignMany({ ...body(), ...(discardCount > 0 && { discardMarks: true }) }),
    onSuccess: onDone,
    onError: (e) => setProblem(errorMessage(e)),
  });
  const changed = () => { setCheck(null); setDiscardOk(false); };

  function submit(e: FormEvent) {
    e.preventDefault();
    if (!testId) return setProblem("Choose the correct test.");
    if (reason.trim().length < 5) return setProblem("Give the reason (at least 5 characters). It is recorded for each answer.");
    if (!check) return dry.mutate();
    if (check.ready === 0) return setProblem("None of the selected answers can move. See the reasons below.");
    if (discardCount > 0 && !discardOk) return setProblem("Tick the box to confirm that the marks listed are discarded.");
    move.mutate();
  }

  return (
    <Modal title={`Reassign ${ids.length} answer(s)`} onClose={onClose} wide>
      <form onSubmit={submit} noValidate className="space-y-4" data-testid="bulk-reassign-form">
        <Alert tone="info">The students do not submit again: their answers, pages and files stay exactly as they are. Marks already given under the wrong test are listed and discarded by the move (they stay in the history); its level can always be corrected.</Alert>
        {problem && <Alert tone="error">{problem}</Alert>}
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor={`${uid}-s`} className={labelCls}>Correct programme / subject</label>
            <select id={`${uid}-s`} className={field} value={subjectId} onChange={(e) => { setSubjectId(e.target.value); setTestId(""); changed(); }} data-testid="bulk-reassign-subject">
              <option value="">Choose a subject</option>
              {(subjects.data ?? []).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor={`${uid}-t`} className={labelCls}>Correct test</label>
            <select id={`${uid}-t`} className={field} value={testId} disabled={!subjectId} onChange={(e) => { setTestId(e.target.value); changed(); }} data-testid="bulk-reassign-test">
              <option value="">{subjectId ? (tests.isPending ? "Loading…" : "Choose a test") : "Choose a subject first"}</option>
              {(tests.data?.data ?? []).map((t) => <option key={t.id} value={t.id}>{t.title}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor={`${uid}-l`} className={labelCls}>Correct level</label>
            <select id={`${uid}-l`} className={field} value={level} onChange={(e) => { setLevel(e.target.value); changed(); }} data-testid="bulk-reassign-level">
              <option value="">Keep each answer&apos;s level</option>
              {levels.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor={`${uid}-r`} className={labelCls}>Reason (recorded for each answer)</label>
            <input id={`${uid}-r`} className={field} maxLength={500} value={reason} onChange={(e) => { setReason(e.target.value); changed(); }}
              placeholder="For example: submitted in Middle Mathematics by mistake" data-testid="bulk-reassign-reason" />
          </div>
        </div>
        {check && (
          <section className="space-y-3" data-testid="bulk-reassign-check">
            <p className="text-sm font-semibold text-slate-900" data-testid="bulk-reassign-summary">
              {`${check.ready} of ${ids.length} answer(s) can move.${check.skipped.length ? ` ${check.skipped.length} cannot (see why below).` : ""} Nothing has changed yet.`}
            </p>
            {check.ok.length > 0 && (
              <div className="max-h-56 overflow-auto rounded-lg border border-slate-200">
                <table className="w-full text-left text-sm">
                  <thead className="sticky top-0 bg-slate-50 text-xs uppercase tracking-wider text-slate-600"><tr><th className="px-3 py-2">Student</th><th className="px-3 py-2">Now</th><th className="px-3 py-2">After</th></tr></thead>
                  <tbody className="divide-y divide-slate-200">
                    {check.ok.map((o) => (
                      <tr key={o.submissionId}>
                        <td className="px-3 py-2">{o.student} <span className="font-mono text-xs text-slate-600">{o.publicCode}</span></td>
                        <td className="px-3 py-2 text-slate-700">{o.from}</td>
                        <td className="px-3 py-2 font-medium">{o.to}{(o.preparedRemoved ?? 0) > 0 && <span className="block text-xs font-normal text-slate-600">{`Its ${o.preparedRemoved} prepared question(s) are removed; the Head Coach prepares the questions again there.`}</span>}
                          {(o.marksToDiscard?.length ?? 0) > 0 && (
                            <span className="mt-1 block text-xs font-normal text-amber-900" data-testid="bulk-reassign-discards">
                              {`${o.marksToDiscard!.length} mark(s) will be discarded: `}{o.marksToDiscard!.map((m) => m.label).join("; ")}
                            </span>
                          )}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {discardCount > 0 && (
              <label className="flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-950">
                <input type="checkbox" className="mt-1" checked={discardOk} onChange={(e) => { setDiscardOk(e.target.checked); setProblem(null); }} data-testid="bulk-reassign-discard-ok" />
                {`I understand: the ${discardCount} mark(s) listed above were given under the wrong test and are discarded by the move (they stay in the history).`}
              </label>
            )}
            {check.skipped.length > 0 && (
              <ul className="space-y-1.5" data-testid="bulk-reassign-skipped">
                {check.skipped.map((s) => (
                  <li key={s.submissionId} className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-950">
                    <span className="font-semibold">{s.student ?? "An answer"} {s.publicCode && <span className="font-mono text-xs">{s.publicCode}</span>}:</span> {s.message}
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}
        <div className="flex flex-wrap justify-end gap-3">
          <button type="button" className={btnSecondary} onClick={onClose}>Cancel</button>
          <button type="submit" className={btnPrimary} disabled={dry.isPending || move.isPending || (!!check && check.ready === 0)} data-testid="bulk-reassign-submit">
            {!check ? (dry.isPending ? "Checking…" : "Check") : move.isPending ? "Moving…" : `Move ${check.ready} answer(s)`}
          </button>
        </div>
      </form>
    </Modal>
  );
}
