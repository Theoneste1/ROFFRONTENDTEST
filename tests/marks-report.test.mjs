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

const { flagChange, flagHistoryText, paperLink } = await import("../lib/reports/marks-report.ts");

test("suspected cheating / camp: only changes are sent; a note only with Yes; nothing changed is null", () => {
  const cur = { suspectedCheating: "NOT_ASSESSED", cheatingNote: null, comingToCamp: "NOT_DECIDED" };
  assert.equal(flagChange(cur, { suspectedCheating: "NOT_ASSESSED", cheatingNote: "", comingToCamp: "NOT_DECIDED" }), null);
  assert.deepEqual(flagChange(cur, { suspectedCheating: "YES", cheatingNote: "  copied  ", comingToCamp: "NOT_DECIDED" }), { suspectedCheating: "YES", cheatingNote: "copied" });
  assert.deepEqual(flagChange(cur, { suspectedCheating: "NO", cheatingNote: "ignored", comingToCamp: "YES" }), { suspectedCheating: "NO", comingToCamp: "YES" });
  const yes = { suspectedCheating: "YES", cheatingNote: "copied", comingToCamp: "YES" };
  assert.deepEqual(flagChange(yes, { suspectedCheating: "YES", cheatingNote: "copied from Q2", comingToCamp: "YES" }), { cheatingNote: "copied from Q2" });
  assert.deepEqual(flagChange(yes, { suspectedCheating: "YES", cheatingNote: "", comingToCamp: "YES" }), { cheatingNote: null });
  assert.equal(flagHistoryText({ field: "SUSPECTED_CHEATING", from: "NOT_ASSESSED", to: "YES" }), "Suspected to Cheat: Not assessed → Yes");
  assert.equal(flagHistoryText({ field: "COMING_TO_CAMP", from: "YES", to: "NO" }), "Coming to Camp: Yes → No");
});

test("marks report: an Open paper link names the programme, the test and the paper (ids only)", () => {
  const id = "0f8b6a52-1c1e-4a51-9a3b-6a1d2a3b4c5d";
  assert.deepEqual(paperLink(`?programme=${id}&test=${id}&paper=${id}`), { programme: id, test: id, paper: id });
  assert.equal(paperLink(`?programme=${id}&test=${id}`), null);
  assert.equal(paperLink(`?programme=x&test=${id}&paper=${id}`), null);
});

const { conditionText } = await import("../lib/reports/marks-report.ts");

test("marks report: a filter condition reads as a sentence", () => {
  const label = (k) => ({ total: "Total", schoolName: "School" })[k] ?? k;
  assert.equal(conditionText({ field: "total", op: "atLeast", value: "20" }, label), "Total at least 20");
  assert.equal(conditionText({ field: "schoolName", op: "contains", value: "Kigali" }, label), "School contains Kigali");
});
