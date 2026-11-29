"use client";

/**
 * "Edit assignment" for Administrators and Super Administrators (owner 2026-11-29): every setting of a course assignment
 * at any stage (archived ones stay read only). Two steps, as Edit test: Edit, then Review — every change now → after,
 * submissions, marks already given (scaled proportionally when the maximum changes), the effects. After submissions a
 * reason (audit log) and an explicit confirmation. The server checks everything again (403 ADMIN_ONLY for anyone else).
 */
import { useId, useState, type FormEvent } from "react";
import { useMutation } from "@tanstack/react-query";
import { assignmentsAdminApi, type AssignmentCorrectionPreview } from "@/lib/api/admin";
import { errorMessage } from "@/lib/api/errors";
import type { MentorAssignment } from "@/lib/api/types";
import { useCourses } from "@/lib/queries/learning";
import { useDivisions } from "@/lib/queries/divisions";
import { Alert } from "@/app/components/ui/feedback";
import { Modal, btnPrimary, btnSecondary } from "../../components/adminUi";

const field = "mt-1 block w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/30";
const label = "block text-xs font-semibold text-gray-700";
const toLocal = (iso: string) => { const d = new Date(iso); const p = (n: number) => String(n).padStart(2, "0"); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`; };
const show = (field: string, v: unknown) => {
  if (v === null || v === undefined || v === "") return "—";
  if (typeof v === "boolean") return v ? "Yes" : "No";
  if (field === "deadline" && typeof v === "string") return new Date(v).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" });
  const s = String(v);
  return s.length > 80 ? `${s.slice(0, 80)}…` : s;
};

export default function EditAssignmentDialog({ a, onClose, onSaved }: { a: MentorAssignment; onClose: () => void; onSaved: () => void }) {
  const id = useId();
  const courses = useCourses();
  const divisions = useDivisions();
  const [d, setD] = useState({
    title: a.title, description: a.description ?? "", instructions: a.instructions, deadline: toLocal(a.deadline), points: String(a.points),
    maximumMarks: String(a.maximumMarks), allowResubmission: a.allowResubmission, maxResubmissions: String(a.maxResubmissions),
    allowLateSubmission: a.allowLateSubmission, courseId: a.courseId, divisionId: a.divisionId,
  });
  const [preview, setPreview] = useState<AssignmentCorrectionPreview | null>(null);
  const [reason, setReason] = useState("");
  const [ok, setOk] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const set = <K extends keyof typeof d>(k: K, v: (typeof d)[K]) => { setD((x) => ({ ...x, [k]: v })); setPreview(null); };

  const body = () => {
    const out: Record<string, unknown> = {};
    const num = (s: string) => Number(s);
    if (d.title.trim() !== a.title) out.title = d.title.trim();
    if ((d.description.trim() || null) !== (a.description ?? null)) out.description = d.description.trim();
    if (d.instructions.trim() !== a.instructions) out.instructions = d.instructions.trim();
    if (d.deadline !== toLocal(a.deadline)) out.deadline = new Date(d.deadline).toISOString();
    if (num(d.points) !== a.points) out.points = num(d.points);
    if (num(d.maximumMarks) !== a.maximumMarks) out.maximumMarks = num(d.maximumMarks);
    if (d.allowResubmission !== a.allowResubmission) out.allowResubmission = d.allowResubmission;
    if (num(d.maxResubmissions) !== a.maxResubmissions) out.maxResubmissions = num(d.maxResubmissions);
    if (d.allowLateSubmission !== a.allowLateSubmission) out.allowLateSubmission = d.allowLateSubmission;
    if (d.courseId !== a.courseId) out.courseId = d.courseId;
    if (d.divisionId !== a.divisionId) out.divisionId = d.divisionId;
    return out;
  };
  const review = useMutation({
    mutationFn: () => assignmentsAdminApi.previewCorrection(a.id, body()),
    onSuccess: (p) => { setPreview(p); setProblem(null); },
    onError: (e) => setProblem(errorMessage(e)),
  });
  const save = useMutation({
    mutationFn: () => assignmentsAdminApi.correct(a.id, { ...body(), ...(preview?.reasonRequired && { reason: reason.trim(), confirm: true }) }),
    onSuccess: onSaved,
    onError: (e) => setProblem(errorMessage(e)),
  });

  function submit(e: FormEvent) {
    e.preventDefault();
    if (d.title.trim().length < 3) return setProblem("Enter a title of at least 3 characters.");
    if (!d.instructions.trim()) return setProblem("Give the instructions.");
    if (!Number.isInteger(Number(d.maximumMarks)) || Number(d.maximumMarks) < 1) return setProblem("The maximum marks must be a whole number, at least 1.");
    if (!Number.isInteger(Number(d.points)) || Number(d.points) < 0) return setProblem("The points must be a whole number, 0 or more.");
    if (!d.deadline) return setProblem("Choose the deadline.");
    if (Object.keys(body()).length === 0) return setProblem("Nothing changed.");
    if (!preview) return review.mutate();
    if (preview.reasonRequired && reason.trim().length < 3) return setProblem("Give the reason for this change (at least 3 characters). It is kept in the audit log.");
    if (preview.reasonRequired && !ok) return setProblem("Tick the box to confirm you have read what this change affects.");
    setProblem(null);
    save.mutate();
  }

  return (
    <Modal title={preview ? "Review the change" : "Edit assignment"} onClose={onClose} wide>
      <form onSubmit={submit} noValidate className="space-y-4" data-testid="edit-assignment-form">
        {problem && <Alert tone="error">{problem}</Alert>}
        {!preview ? (
          <>
            <div>
              <label htmlFor={`${id}-t`} className={label}>Title</label>
              <input id={`${id}-t`} className={field} maxLength={200} value={d.title} onChange={(e) => set("title", e.target.value)} data-testid="edit-assignment-title" />
            </div>
            <div>
              <label htmlFor={`${id}-d`} className={label}>Description (optional)</label>
              <textarea id={`${id}-d`} rows={2} className={field} maxLength={5000} value={d.description} onChange={(e) => set("description", e.target.value)} />
            </div>
            <div>
              <label htmlFor={`${id}-i`} className={label}>Instructions</label>
              <textarea id={`${id}-i`} rows={4} className={field} maxLength={20000} value={d.instructions} onChange={(e) => set("instructions", e.target.value)} />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor={`${id}-c`} className={label}>Course</label>
                <select id={`${id}-c`} className={field} value={d.courseId} onChange={(e) => set("courseId", e.target.value)}>
                  {(courses.data ?? [{ id: a.courseId, title: a.course.title }]).map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
                </select>
              </div>
              <div>
                <label htmlFor={`${id}-l`} className={label}>Level</label>
                <select id={`${id}-l`} className={field} value={d.divisionId} onChange={(e) => set("divisionId", e.target.value)}>
                  {(divisions.data ?? [{ id: a.divisionId, name: a.division.name }]).map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
                </select>
              </div>
              <div>
                <label htmlFor={`${id}-dl`} className={label}>Deadline</label>
                <input id={`${id}-dl`} type="datetime-local" className={field} value={d.deadline} onChange={(e) => set("deadline", e.target.value)} />
              </div>
              <div>
                <label htmlFor={`${id}-m`} className={label}>Maximum marks</label>
                <input id={`${id}-m`} inputMode="numeric" className={field} value={d.maximumMarks} onChange={(e) => set("maximumMarks", e.target.value)} data-testid="edit-assignment-max" />
              </div>
              <div>
                <label htmlFor={`${id}-p`} className={label}>Points</label>
                <input id={`${id}-p`} inputMode="numeric" className={field} value={d.points} onChange={(e) => set("points", e.target.value)} />
              </div>
              <div>
                <label htmlFor={`${id}-r`} className={label}>Resubmissions allowed (number)</label>
                <input id={`${id}-r`} inputMode="numeric" className={field} value={d.maxResubmissions} disabled={!d.allowResubmission} onChange={(e) => set("maxResubmissions", e.target.value)} />
              </div>
            </div>
            <div className="flex flex-wrap gap-6 text-sm text-gray-800">
              <label className="flex items-center gap-2"><input type="checkbox" checked={d.allowResubmission} onChange={(e) => { set("allowResubmission", e.target.checked); if (!e.target.checked) set("maxResubmissions", "0"); }} /> Resubmission allowed</label>
              <label className="flex items-center gap-2"><input type="checkbox" checked={d.allowLateSubmission} onChange={(e) => set("allowLateSubmission", e.target.checked)} /> Late submission allowed</label>
            </div>
          </>
        ) : (
          <>
            <div className="overflow-x-auto rounded-lg border border-gray-200">
              <table className="w-full text-left text-sm" data-testid="edit-assignment-changes">
                <thead className="bg-gray-50 text-xs uppercase tracking-wider text-gray-600"><tr><th className="px-3 py-2">Setting</th><th className="px-3 py-2">Now</th><th className="px-3 py-2">After</th></tr></thead>
                <tbody className="divide-y divide-gray-200">
                  {preview.changes.map((c) => <tr key={c.field}><td className="px-3 py-2 font-medium">{c.label.charAt(0).toUpperCase() + c.label.slice(1)}</td><td className="px-3 py-2 text-gray-700">{show(c.field, c.before)}</td><td className="px-3 py-2">{show(c.field, c.after)}</td></tr>)}
                </tbody>
              </table>
            </div>
            <p className="text-sm text-gray-800"><span className="font-semibold">Submitted:</span> {preview.submissions} · <span className="font-semibold">Marked:</span> {preview.marked}</p>
            <ul className="list-disc space-y-1 pl-5 text-sm text-gray-700" data-testid="edit-assignment-effects">{preview.effects.map((x) => <li key={x}>{x}</li>)}</ul>
            {preview.reasonRequired && (
              <div className="space-y-3">
                <div>
                  <label htmlFor={`${id}-why`} className={label}>Reason (kept in the audit log)</label>
                  <textarea id={`${id}-why`} rows={2} className={field} maxLength={500} value={reason} onChange={(e) => { setReason(e.target.value); setProblem(null); }} data-testid="edit-assignment-reason" />
                </div>
                <label className="flex items-start gap-2 text-sm text-gray-800">
                  <input type="checkbox" className="mt-1" checked={ok} onChange={(e) => { setOk(e.target.checked); setProblem(null); }} data-testid="edit-assignment-understood" />
                  I have read what this change affects and want to make it.
                </label>
              </div>
            )}
          </>
        )}
        <div className="flex flex-wrap justify-end gap-3">
          {preview ? <button type="button" className={btnSecondary} onClick={() => { setPreview(null); setProblem(null); }}>Back to editing</button> : <button type="button" className={btnSecondary} onClick={onClose}>Cancel</button>}
          <button type="submit" className={btnPrimary} disabled={review.isPending || save.isPending} data-testid="edit-assignment-submit">
            {!preview ? (review.isPending ? "Checking…" : "Review the change") : save.isPending ? "Saving…" : "Save the change"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
