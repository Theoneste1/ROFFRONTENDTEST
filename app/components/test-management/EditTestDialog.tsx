"use client";

/**
 * "Edit test" for Administrators and Super Administrators (owner 2026-11-28): every setting and the questions, at any
 * stage. Two steps: Edit (the details and the whole question list), then Review — what changes, how many students have
 * submitted, whether marking has started or finished, which papers' final marks are rescaled (proportionally, as new
 * versions), and what blocks the change. After submissions the change needs a reason and an explicit confirmation.
 * Nothing is saved before Review; the server checks everything again.
 */
import { useId, useState, type FormEvent } from "react";
import { useMutation } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { testsApi, type CorrectionChanges, type CorrectionPreview, type TestDetail as Test } from "@/lib/api/tests";
import { errorMessage } from "@/lib/api/errors";
import { detailsDraftOf, type DetailsDraft } from "@/lib/test-management/rules";
import {
  changeValue, correctionBody, editProblems, editTotal, hasChanges, impactLevel, markingStateText, rowsOf, type EditQuestionRow,
} from "@/lib/test-management/corrections";
import { Alert } from "@/app/components/ui/feedback";
import { Modal, btnPrimary, btnSecondary } from "@/app/admin/components/adminUi";
import { DetailsFields, inputCls, inputOk, labelCls } from "./shared";

const LEVEL_TEXT = {
  blocked: { tone: "error" as const, title: "This change cannot be made now" },
  marks: { tone: "info" as const, title: "This change affects marks already given" },
  submissions: { tone: "info" as const, title: "This change affects a test students have already submitted to" },
  ordinary: { tone: "info" as const, title: "An ordinary edit" },
};

export default function EditTestDialog({ test, onClose, onSaved }: { test: Test; onClose: () => void; onSaved: (t: Test) => void }) {
  const ids = useId();
  const [draft, setDraft] = useState<DetailsDraft>(() => detailsDraftOf(test));
  const [rows, setRows] = useState<EditQuestionRow[]>(() => rowsOf(test));
  const [step, setStep] = useState<"edit" | "review">("edit");
  const [body, setBody] = useState<CorrectionChanges>({});
  const [preview, setPreview] = useState<CorrectionPreview | null>(null);
  const [reason, setReason] = useState("");
  const [understood, setUnderstood] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<ReturnType<typeof editProblems>["fields"]>({});
  const total = editTotal(rows, draft);

  const review = useMutation({
    mutationFn: (b: CorrectionChanges) => testsApi.previewCorrection(test.id, b),
    onSuccess: (p) => { setPreview(p); setStep("review"); setProblem(null); },
    onError: (e) => setProblem(errorMessage(e)),
  });
  const save = useMutation({
    mutationFn: () => testsApi.correct(test.id, { ...body, ...(preview?.reasonRequired && { reason: reason.trim(), confirm: true }) }),
    onSuccess: onSaved,
    onError: (e) => setProblem(errorMessage(e)),
  });

  const set = (i: number, patch: Partial<EditQuestionRow>) => setRows((rs) => rs.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  const move = (i: number, by: -1 | 1) => setRows((rs) => {
    const j = i + by;
    if (j < 0 || j >= rs.length) return rs;
    const next = [...rs];
    [next[i], next[j]] = [next[j], next[i]];
    return next;
  });

  function toReview(e: FormEvent) {
    e.preventDefault();
    const p = editProblems(draft, rows);
    setFieldErrors(p.fields);
    if (Object.keys(p.fields).length || p.questions) return setProblem(p.questions ?? "Check the highlighted fields.");
    const b = correctionBody(test, draft, rows);
    if (!hasChanges(b)) return setProblem("Nothing changed.");
    setBody(b);
    review.mutate(b);
  }

  function confirmSave(e: FormEvent) {
    e.preventDefault();
    if (!preview) return;
    if (preview.reasonRequired && reason.trim().length < 3) return setProblem("Give the reason for this change (at least 3 characters). It is kept in the audit log.");
    if (preview.reasonRequired && !understood) return setProblem("Tick the box to confirm you have read what this change affects.");
    setProblem(null);
    save.mutate();
  }

  return (
    <Modal title={step === "edit" ? "Edit test" : "Review the change"} onClose={onClose} wide>
      {step === "edit" ? (
        <form onSubmit={toReview} noValidate className="space-y-5" data-testid="edit-test-form">
          {(test.submissionCount ?? 0) > 0 && (
            <Alert tone="info">
              {`${test.submissionCount} ${test.submissionCount === 1 ? "student has" : "students have"} submitted. As an Administrator you can still change everything; before saving you will see exactly what the change affects. Students' answers are never changed.`}
            </Alert>
          )}
          {problem && <Alert tone="error">{problem}</Alert>}
          <DetailsFields draft={draft} onChange={setDraft} errors={fieldErrors}
            only={rows.length ? ["title", "subjectId", "division", "answerFormat", "opensAt", "closesAt"] : undefined} />
          <fieldset className="space-y-3">
            <legend className="text-sm font-semibold text-slate-900">Questions</legend>
            {rows.length === 0 && <p className="text-sm text-slate-600">This test has no questions: it is marked as one total out of its maximum marks.</p>}
            <ol className="space-y-3">
              {rows.map((r, i) => (
                <li key={r.id ?? `new-${i}`} className="grid grid-cols-[2rem_minmax(0,1fr)] gap-2 sm:grid-cols-[2rem_minmax(0,1fr)_6rem_auto]" data-testid={`edit-question-${i + 1}`}>
                  <span className="pt-2 text-sm font-bold text-slate-700">{i + 1}.</span>
                  <div>
                    <label htmlFor={`${ids}-p${i}`} className="sr-only">{`Question ${i + 1} wording`}</label>
                    <textarea id={`${ids}-p${i}`} rows={2} maxLength={5000} className={`${inputCls} ${inputOk}`} value={r.prompt} onChange={(e) => set(i, { prompt: e.target.value })} />
                    {!r.id && <p className="mt-1 text-xs font-semibold text-amber-900">New question</p>}
                  </div>
                  <div className="col-start-2 sm:col-start-auto">
                    <label htmlFor={`${ids}-m${i}`} className="sr-only">{`Question ${i + 1} marks`}</label>
                    <input id={`${ids}-m${i}`} inputMode="numeric" placeholder="Marks" className={`${inputCls} ${inputOk}`} value={r.maxMarks}
                      onChange={(e) => set(i, { maxMarks: e.target.value })} data-testid={`edit-question-marks-${i + 1}`} />
                  </div>
                  <div className="col-start-2 flex gap-1 sm:col-start-auto">
                    <button type="button" className={btnSecondary} aria-label={`Move question ${i + 1} up`} disabled={i === 0} onClick={() => move(i, -1)}><ArrowUp className="h-4 w-4" aria-hidden="true" /></button>
                    <button type="button" className={btnSecondary} aria-label={`Move question ${i + 1} down`} disabled={i === rows.length - 1} onClick={() => move(i, 1)}><ArrowDown className="h-4 w-4" aria-hidden="true" /></button>
                    <button type="button" className={btnSecondary} aria-label={`Remove question ${i + 1}`} onClick={() => setRows((rs) => rs.filter((_, j) => j !== i))}><Trash2 className="h-4 w-4" aria-hidden="true" /></button>
                  </div>
                </li>
              ))}
            </ol>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <button type="button" className={`${btnSecondary} inline-flex items-center gap-1.5`} onClick={() => setRows((rs) => [...rs, { prompt: `Question ${rs.length + 1}`, maxMarks: "" }])} data-testid="edit-question-add">
                <Plus className="h-4 w-4" aria-hidden="true" /> Add a question
              </button>
              {rows.length > 0 && (
                <p className="text-sm font-semibold text-slate-800" data-testid="edit-test-total">
                  {total === null ? "The test's total appears once every question has marks." : `The test will be out of ${total}${total !== test.maxMarks ? ` (now ${test.maxMarks})` : ""}.`}
                </p>
              )}
            </div>
          </fieldset>
          <div className="flex justify-end gap-3">
            <button type="button" className={btnSecondary} onClick={onClose}>Cancel</button>
            <button type="submit" className={btnPrimary} disabled={review.isPending} data-testid="edit-test-review">{review.isPending ? "Checking…" : "Review the change"}</button>
          </div>
        </form>
      ) : preview && (
        <form onSubmit={confirmSave} noValidate className="space-y-5" data-testid="edit-test-preview">
          <Alert tone={LEVEL_TEXT[impactLevel(preview)].tone}>
            <span className="font-semibold" data-testid="edit-test-impact">{LEVEL_TEXT[impactLevel(preview)].title}</span>
          </Alert>
          {problem && <Alert tone="error">{problem}</Alert>}
          {preview.blockers.length > 0 && (
            <ul className="space-y-2" data-testid="edit-test-blockers">
              {preview.blockers.map((b) => <li key={b.code} className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-900">{b.message}</li>)}
            </ul>
          )}
          <section>
            <h3 className="text-sm font-semibold text-slate-900">What changes</h3>
            <div className="mt-2 overflow-x-auto rounded-lg border border-slate-200">
              <table className="w-full text-left text-sm" data-testid="edit-test-changes">
                <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-600"><tr><th className="px-3 py-2">Setting</th><th className="px-3 py-2">Now</th><th className="px-3 py-2">After</th></tr></thead>
                <tbody className="divide-y divide-slate-200">
                  {preview.changes.map((c) => (
                    <tr key={c.field}><td className="px-3 py-2 font-medium text-slate-900">{c.label.charAt(0).toUpperCase() + c.label.slice(1)}</td><td className="px-3 py-2 text-slate-700">{changeValue(c.field, c.before)}</td><td className="px-3 py-2 text-slate-900">{changeValue(c.field, c.after)}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
          <section className="grid gap-2 text-sm text-slate-800 sm:grid-cols-2">
            <p><span className="font-semibold">Submitted:</span> {preview.submissions} student(s)</p>
            <p><span className="font-semibold">Marking:</span> {markingStateText(preview)}</p>
          </section>
          {preview.rescale && preview.rescale.papers + preview.rescale.decisions > 0 && (
            <section data-testid="edit-test-rescale">
              <h3 className="text-sm font-semibold text-slate-900">Marks that will be rescaled</h3>
              <p className="mt-1 text-sm text-slate-700">
                {`${preview.rescale.papers} paper(s) get new final marks${preview.rescale.published ? `, ${preview.rescale.published} of them already published: students will see the new marks` : ""}. The earlier marks are kept in the history.`}
              </p>
              {preview.rescale.sample.length > 0 && (
                <div className="mt-2 overflow-x-auto rounded-lg border border-slate-200">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-600"><tr><th className="px-3 py-2">Paper</th><th className="px-3 py-2">Total now</th><th className="px-3 py-2">Total after</th></tr></thead>
                    <tbody className="divide-y divide-slate-200">
                      {preview.rescale.sample.map((s) => <tr key={s.submissionId}><td className="px-3 py-2 font-mono">{s.publicCode}</td><td className="px-3 py-2">{s.before ?? "—"}</td><td className="px-3 py-2 font-semibold">{s.after ?? "—"}</td></tr>)}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}
          <ul className="list-disc space-y-1 pl-5 text-sm text-slate-700" data-testid="edit-test-effects">
            {preview.effects.map((e) => <li key={e}>{e}</li>)}
          </ul>
          {preview.reasonRequired && preview.blockers.length === 0 && (
            <div className="space-y-3">
              <div>
                <label htmlFor={`${ids}-reason`} className={labelCls}>Reason (kept in the audit log)</label>
                <textarea id={`${ids}-reason`} rows={2} maxLength={500} className={`${inputCls} ${inputOk}`} value={reason} onChange={(e) => { setReason(e.target.value); setProblem(null); }}
                  placeholder="For example: the test is out of 40, not 100." data-testid="edit-test-reason" />
              </div>
              <label className="flex items-start gap-2 text-sm text-slate-800">
                <input type="checkbox" className="mt-1" checked={understood} onChange={(e) => { setUnderstood(e.target.checked); setProblem(null); }} data-testid="edit-test-understood" />
                I have read what this change affects and want to make it.
              </label>
            </div>
          )}
          <div className="flex flex-wrap justify-end gap-3">
            <button type="button" className={btnSecondary} onClick={() => { setStep("edit"); setProblem(null); }}>Back to editing</button>
            {preview.blockers.length === 0 && (
              <button type="submit" className={btnPrimary} disabled={save.isPending} data-testid="edit-test-save">{save.isPending ? "Saving…" : "Save the change"}</button>
            )}
          </div>
        </form>
      )}
    </Modal>
  );
}
