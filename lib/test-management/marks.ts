/**
 * Marks with up to two decimals (owner 2026-11-29): the marks a marker GIVES may be 7.25 (a comma is accepted: "7,25");
 * the maxima of tests and questions stay whole numbers. The backend checks the same rule (numeric(7,2)).
 * Unit-tested in tests/marks.test.mjs.
 */

/** The rule in plain words, for messages. */
export const MARKS_RULE = "Use numbers from 0 with at most two decimals (for example 7.25).";

const MARKS_TEXT = /^(\d+([.,]\d{1,2})?|[.,]\d{1,2})$/;

/** "" → null (not marked yet); "7", "7.5", "7,25", ".5" → the number; anything else (7.125, -1, "x") → NaN. */
export function parseMarksText(text: string): number | null {
  const t = text.trim();
  if (t === "") return null;
  return MARKS_TEXT.test(t) ? Number(t.replace(",", ".")) : Number.NaN;
}

/** The sum of marks, exact to two decimals (0.1 + 0.2 is 0.3). */
export function sumMarks(values: readonly number[]): number {
  return values.reduce((a, v) => a + Math.round(v * 100), 0) / 100;
}

/** 7 → "7", 7.5 → "7.5", 7.25 → "7.25" (never "7.50"); null → "—". */
export function formatMarks(n: number | null | undefined): string {
  if (n === null || n === undefined || Number.isNaN(n)) return "—";
  return String(Math.round(n * 100) / 100);
}
