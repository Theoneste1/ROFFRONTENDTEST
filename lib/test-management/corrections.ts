/**
 * Administrator corrections of a test (owner 2026-11-28: "Administrators and Super Administrators edit every setting of a
 * test, whatever its stage"). Pure rules for the Edit test dialog: who sees it, the form's problems, the change set sent
 * to POST /admin/tests/:id/corrections[/preview], and the words shown in the impact preview. The backend decides and
 * enforces everything again (403 ADMIN_ONLY for anyone else; reason and confirmation after submissions).
 */
import type { CorrectionChanges, CorrectionPreview, TestDetail } from "../api/tests";
import { MAX_TEST_MARKS, detailsChange, detailsProblems, parseMarks, type DetailsDraft, type DetailsField } from "./rules";

/** One question row of the edit form: an existing question keeps its id; a new one has none. */
export interface EditQuestionRow {
  id?: string;
  prompt: string;
  maxMarks: string;
}

/** Only Administrators and Super Administrators correct a test (the server enforces it too). */
export function canCorrectTests(role: string | null | undefined): boolean {
  return role === "ADMIN" || role === "SUPER_ADMIN";
}

export function rowsOf(test: Pick<TestDetail, "questions">): EditQuestionRow[] {
  return test.questions.map((q) => ({ id: q.id, prompt: q.prompt, maxMarks: String(q.maxMarks) }));
}

/** The test's total: the questions' sum when there are questions, otherwise the maximum typed in the details. */
export function editTotal(rows: EditQuestionRow[], draft: DetailsDraft): number | null {
  if (rows.length === 0) return parseMarks(draft.maxMarks);
  let sum = 0;
  for (const r of rows) {
    const m = parseMarks(r.maxMarks);
    if (m === null) return null;
    sum += m;
  }
  return sum;
}

/**
 * The form's problems, in plain words: the details (as everywhere else; the maximum only when there are no questions,
 * since it follows the questions otherwise) and each question row.
 */
export function editProblems(draft: DetailsDraft, rows: EditQuestionRow[]): { fields: Partial<Record<DetailsField, string>>; questions: string | null } {
  const fields = detailsProblems(rows.length ? { ...draft, maxMarks: String(editTotal(rows, draft) ?? draft.maxMarks) } : draft);
  if (rows.length) delete fields.maxMarks;
  let questions: string | null = null;
  if (rows.some((r) => !r.prompt.trim())) questions = "Give every question its wording.";
  else if (rows.some((r) => parseMarks(r.maxMarks) === null)) questions = "Give every question a whole number of marks, at least 1.";
  else if ((editTotal(rows, draft) ?? 0) > MAX_TEST_MARKS) questions = `The questions add up to more than ${MAX_TEST_MARKS} marks.`;
  return { fields, questions };
}

/** What to send: only the details that changed, and the whole question list when it differs in any way. */
export function correctionBody(test: TestDetail, draft: DetailsDraft, rows: EditQuestionRow[]): CorrectionChanges {
  const details = detailsChange(test, rows.length ? { ...draft, maxMarks: String(editTotal(rows, draft) ?? test.maxMarks) } : draft);
  const body: CorrectionChanges = { ...details };
  if (rows.length || test.questions.length) delete body.maxMarks;   // the maximum follows the questions
  const same = rows.length === test.questions.length && rows.every((r, i) => {
    const q = test.questions[i];
    return r.id === q.id && r.prompt.trim() === q.prompt && parseMarks(r.maxMarks) === q.maxMarks;
  });
  if (!same) body.questions = rows.map((r) => ({ ...(r.id && { id: r.id }), prompt: r.prompt.trim(), maxMarks: parseMarks(r.maxMarks)! }));
  return body;
}

export function hasChanges(body: CorrectionChanges): boolean {
  return Object.keys(body).length > 0;
}

/** A value of the preview's change list, for people: dates in local time, lists of orders, nothing technical. */
export function changeValue(field: string, v: unknown): string {
  if (v === null || v === undefined || v === "") return "—";
  if ((field === "opensAt" || field === "closesAt") && typeof v === "string") {
    const d = new Date(v);
    return Number.isNaN(d.getTime()) ? v : d.toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" });
  }
  if (Array.isArray(v)) return v.map((x) => (x === null ? "new" : String(x))).join(", ");
  if (field === "answerFormat") return ({ UPLOAD_ONLY: "Upload only", TYPED_ONLY: "Typed only", BOTH: "Typed or upload" } as Record<string, string>)[String(v)] ?? String(v);
  if (field === "division") return v === "ALL" ? "All levels" : String(v);
  return String(v);
}

/** The headline of the preview: an ordinary edit, or a change that affects students' submitted work or marks. */
export function impactLevel(p: CorrectionPreview): "blocked" | "marks" | "submissions" | "ordinary" {
  if (p.blockers.length) return "blocked";
  if (p.rescale && p.rescale.papers + p.rescale.decisions > 0) return "marks";
  if (p.significant) return "submissions";
  return "ordinary";
}

export function markingStateText(p: CorrectionPreview): string {
  if (!p.markingStarted) return "Marking has not started.";
  return p.markingFinished > 0 ? `Marking has started; ${p.markingFinished} paper(s) have final marks.` : "Marking has started; no paper has final marks yet.";
}
