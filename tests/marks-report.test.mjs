import { test } from "node:test";
import assert from "node:assert/strict";

const { DASH, compatibleTests, infoText, markText, moveColumn, toggleColumn } = await import("../lib/reports/marks-report.ts");

test("marks report: an unmarked question is '—', a real zero is 0, decimals without trailing zeros", () => {
  assert.equal(markText(null), DASH);
  assert.equal(markText(undefined), DASH);
  assert.equal(markText(0), "0");
  assert.equal(markText(7.5), "7.5");
  assert.equal(markText(7.25), "7.25");
  assert.equal(infoText(null), DASH);
  assert.equal(infoText(""), DASH);
  assert.equal(infoText("Kigali"), "Kigali");
});

test("marks report: columns are added, removed and reordered", () => {
  assert.deepEqual(toggleColumn(["fullName"], "schoolName"), ["fullName", "schoolName"]);
  assert.deepEqual(toggleColumn(["fullName", "schoolName"], "fullName"), ["schoolName"]);
  assert.deepEqual(moveColumn(["a", "b", "c"], "c", -1), ["a", "c", "b"]);
  assert.deepEqual(moveColumn(["a", "b", "c"], "a", -1), ["a", "b", "c"]);
  assert.deepEqual(moveColumn(["a", "b", "c"], "b", 1), ["a", "c", "b"]);
});

test("marks report: only tests with the same questions and maxima share a report", () => {
  const t = (m) => ({ questions: m.map((x, i) => ({ order: i + 1, maxMarks: x })) });
  assert.equal(compatibleTests([t([10, 5]), t([10, 5])]), true);
  assert.equal(compatibleTests([t([10, 5]), t([10, 10])]), false);
  assert.equal(compatibleTests([]), true);
});
