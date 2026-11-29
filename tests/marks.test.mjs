// Marks with up to two decimals (owner 2026-11-29; lib/test-management/marks.ts): what a marker may type, the exact
// sums and the display (7.5, never 7.50). The backend checks the same rule (numeric(7,2)).
import { test } from "node:test";
import assert from "node:assert/strict";

import { MARKS_RULE, formatMarks, parseMarksText, sumMarks } from "../lib/test-management/marks.ts";
import { draftTotal, marksBody } from "../lib/test-management/marking.ts";

test("typed marks: whole, one or two decimals, a comma accepted; anything else is refused", () => {
  assert.deepEqual(["", "  ", "0", "7", "7.5", "7,25", ".5", "0.01", "12.10"].map(parseMarksText), [null, null, 0, 7, 7.5, 7.25, 0.5, 0.01, 12.1]);
  for (const bad of ["7.125", "-1", "x", "1e2", "1.", "1,2,3", "+3", "7 5"]) assert.ok(Number.isNaN(parseMarksText(bad)), bad);
  assert.match(MARKS_RULE, /at most two decimals/);
});

test("sums are exact to two decimals", () => {
  assert.equal(sumMarks([0.1, 0.2]), 0.3);
  assert.equal(sumMarks([2.25, 3.1, 0.05]), 5.4);
  assert.equal(sumMarks(Array.from({ length: 100 }, () => 0.01)), 1);
  assert.equal(sumMarks([]), 0);
});

test("display: whole stays whole, decimals never padded", () => {
  assert.deepEqual([formatMarks(7), formatMarks(7.5), formatMarks(7.25), formatMarks(16.333), formatMarks(null)], ["7", "7.5", "7.25", "16.33", "—"]);
});

test("the paper marks form adds decimals exactly and sends numbers", () => {
  const Q = [{ id: "q1", order: 1, maxMarks: 5 }, { id: "q2", order: 2, maxMarks: 15 }];
  const d = { scores: { q1: { marks: "4,25", comment: "" }, q2: { marks: "12.5", comment: "" } }, total: "", comment: "" };
  assert.equal(draftTotal(Q, d), 16.75);
  assert.deepEqual(marksBody(Q, d).scores.map((s) => s.marks), [4.25, 12.5]);
});
