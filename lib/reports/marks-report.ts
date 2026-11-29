/**
 * Programme marks report — the screen's own small rules (owner 2026-11-29). Marks, totals and statuses are computed by
 * the server; here only how they are shown and how the chosen columns are arranged.
 */
export const DASH = "—";

/** A mark as shown: "—" when there is none (never 0), otherwise the number without trailing zeros. */
export function markText(v: number | null | undefined): string {
  if (v === null || v === undefined || !Number.isFinite(v)) return DASH;
  return String(Math.round(v * 100) / 100);
}

/** A student information value as shown: "—" when the LMS has none. */
export function infoText(v: string | null | undefined): string {
  return v === null || v === undefined || v === "" ? DASH : v;
}

/** Move a chosen column up (-1) or down (+1); out of range leaves the list unchanged. */
export function moveColumn(columns: readonly string[], key: string, dir: -1 | 1): string[] {
  const i = columns.indexOf(key);
  const j = i + dir;
  if (i < 0 || j < 0 || j >= columns.length) return [...columns];
  const out = [...columns];
  [out[i], out[j]] = [out[j], out[i]];
  return out;
}

/** Add a column at the end (once) or remove it. */
export function toggleColumn(columns: readonly string[], key: string): string[] {
  return columns.includes(key) ? columns.filter((c) => c !== key) : [...columns, key];
}

/** Tests that can share one report: the same question maxima in the same order. */
export function compatibleTests<T extends { questions: Array<{ order: number; maxMarks: number }> }>(tests: T[]): boolean {
  const shape = (t: T) => t.questions.map((q) => `${q.order}:${q.maxMarks}`).join(",");
  return new Set(tests.map(shape)).size <= 1;
}

/** The colour of a question state badge (brand blue for approved). */
export const STATE_BADGE: Record<string, string> = {
  APPROVED: "bg-[#00428C]/10 text-[#00428C]",
  SUBMITTED_FOR_REVIEW: "bg-sky-100 text-sky-900",
  RETURNED: "bg-rose-100 text-rose-900",
  IN_PROGRESS: "bg-amber-100 text-amber-900",
  AWAITING_MARKING: "bg-slate-100 text-slate-800",
  NOT_ASSIGNED: "bg-slate-100 text-slate-600",
};
