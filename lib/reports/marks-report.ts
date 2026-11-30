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

/** How a filter condition reads: "Total at least 20", "School contains Kigali". */
export const CONDITION_OP_LABEL: Record<string, string> = { is: "is", contains: "contains", atLeast: "at least", atMost: "at most" };
export function conditionText(c: { field: string; op: string; value: string }, fieldLabel: (k: string) => string): string {
  return `${fieldLabel(c.field)} ${CONDITION_OP_LABEL[c.op] ?? c.op} ${c.value}`;
}

// ── Suspected to Cheat / Coming to Camp (owner 2026-11-30, §13) ─────────────────────────────────────────────────────

export type CheatingValue = "NOT_ASSESSED" | "YES" | "NO";
export type CampValue = "NOT_DECIDED" | "YES" | "NO";
export interface FlagDraft { suspectedCheating: CheatingValue; cheatingNote: string; comingToCamp: CampValue }

const FLAG_VALUE_LABEL: Record<string, string> = { NOT_ASSESSED: "Not assessed", NOT_DECIDED: "Not decided", YES: "Yes", NO: "No" };
const FLAG_FIELD_LABEL: Record<string, string> = { SUSPECTED_CHEATING: "Suspected to Cheat", COMING_TO_CAMP: "Coming to Camp" };

/**
 * Only what changed, as the server expects it: a note belongs only to "Yes" (it is dropped otherwise); an unchanged
 * value is left out. Null when nothing changed (the Save button stays off).
 */
export function flagChange(
  current: { suspectedCheating: CheatingValue; cheatingNote: string | null; comingToCamp: CampValue },
  draft: FlagDraft,
): { suspectedCheating?: CheatingValue; cheatingNote?: string | null; comingToCamp?: CampValue } | null {
  const out: { suspectedCheating?: CheatingValue; cheatingNote?: string | null; comingToCamp?: CampValue } = {};
  if (draft.suspectedCheating !== current.suspectedCheating) out.suspectedCheating = draft.suspectedCheating;
  const note = draft.suspectedCheating === "YES" ? draft.cheatingNote.trim() || null : null;
  if (draft.suspectedCheating === "YES" && note !== (current.cheatingNote ?? null)) out.cheatingNote = note;
  if (draft.comingToCamp !== current.comingToCamp) out.comingToCamp = draft.comingToCamp;
  return Object.keys(out).length ? out : null;
}

/** One history line: "Suspected to Cheat: Not assessed → Yes". */
export function flagHistoryText(h: { field: string; from: string | null; to: string | null }): string {
  const v = (x: string | null) => (x ? FLAG_VALUE_LABEL[x] ?? x : DASH);
  return `${FLAG_FIELD_LABEL[h.field] ?? h.field}: ${v(h.from)} → ${v(h.to)}`;
}

/** The paper an Excel or PDF "Open paper" link points to (?programme=…&test=…&paper=…), or null. */
export function paperLink(search: string): { programme: string; test: string; paper: string } | null {
  const q = new URLSearchParams(search);
  const programme = q.get("programme"), test = q.get("test"), paper = q.get("paper");
  const id = /^[0-9a-f-]{36}$/i;
  return programme && test && paper && id.test(programme) && id.test(test) && id.test(paper) ? { programme, test, paper } : null;
}
