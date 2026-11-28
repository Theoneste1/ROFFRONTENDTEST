// Administrator corrections of a test (owner 2026-11-28; lib/test-management/corrections.ts): who may correct, the form's
// problems, the change set sent to the server, and the preview's words.
import { test } from "node:test";
import assert from "node:assert/strict";

import {
  canCorrectTests, changeValue, correctionBody, editProblems, editTotal, hasChanges, impactLevel, markingStateText, rowsOf,
} from "../lib/test-management/corrections.ts";
import { detailsDraftOf } from "../lib/test-management/rules.ts";

const test0 = {
  id: "t1", title: "Physics Round 1", subject: { id: "s1", code: "PHYSICS", name: "Physics" }, division: "ALL", answerFormat: "BOTH",
  opensAt: "2026-11-21T06:23:00.000Z", closesAt: "2026-11-28T06:23:00.000Z", maxMarks: 100, status: "PUBLISHED", questionCount: 2,
  questions: [{ id: "q1", order: 1, prompt: "Q one", maxMarks: 60 }, { id: "q2", order: 2, prompt: "Q two", maxMarks: 40 }],
};

test("only Administrators and Super Administrators correct a test", () => {
  assert.equal(canCorrectTests("ADMIN"), true);
  assert.equal(canCorrectTests("SUPER_ADMIN"), true);
  for (const r of ["HEAD_COACH", "MENTOR", "TEACHER", "STUDENT", null, undefined, "UNKNOWN"]) assert.equal(canCorrectTests(r), false, String(r));
});

test("nothing changed: an empty change set", () => {
  const body = correctionBody(test0, detailsDraftOf(test0), rowsOf(test0));
  assert.deepEqual(body, {});
  assert.equal(hasChanges(body), false);
});

test("the maximum follows the questions: 100 → 40 sends the whole question list (ids kept), never maxMarks", () => {
  const rows = [{ id: "q1", prompt: "Q one", maxMarks: "24" }, { id: "q2", prompt: "Q two", maxMarks: "16" }];
  const draft = detailsDraftOf(test0);
  assert.equal(editTotal(rows, draft), 40);
  const body = correctionBody(test0, draft, rows);
  assert.deepEqual(body, { questions: [{ id: "q1", prompt: "Q one", maxMarks: 24 }, { id: "q2", prompt: "Q two", maxMarks: 16 }] });
});

test("reorder, new question (no id), removed question, title: each sent as it is", () => {
  const draft = { ...detailsDraftOf(test0), title: "Physics Round 1 (final)" };
  const rows = [{ id: "q2", prompt: "Q two", maxMarks: "40" }, { prompt: " Q three ", maxMarks: "10" }];
  const body = correctionBody(test0, draft, rows);
  assert.equal(body.title, "Physics Round 1 (final)");
  assert.equal(body.maxMarks, undefined);
  assert.deepEqual(body.questions, [{ id: "q2", prompt: "Q two", maxMarks: 40 }, { prompt: "Q three", maxMarks: 10 }]);
});

test("a test without questions: the maximum is a setting of its own", () => {
  const t = { ...test0, questions: [], questionCount: 0 };
  const body = correctionBody(t, { ...detailsDraftOf(t), maxMarks: "40" }, []);
  assert.deepEqual(body, { maxMarks: 40 });
});

test("the form's problems in plain words", () => {
  const draft = detailsDraftOf(test0);
  assert.deepEqual(editProblems(draft, rowsOf(test0)), { fields: {}, questions: null });
  assert.equal(editProblems(draft, [{ id: "q1", prompt: " ", maxMarks: "5" }]).questions, "Give every question its wording.");
  assert.equal(editProblems(draft, [{ id: "q1", prompt: "Q", maxMarks: "0" }]).questions, "Give every question a whole number of marks, at least 1.");
  assert.equal(editProblems(draft, [{ id: "q1", prompt: "Q", maxMarks: "2.5" }]).questions, "Give every question a whole number of marks, at least 1.");
  assert.ok(editProblems({ ...draft, title: "ab" }, rowsOf(test0)).fields.title);
});

test("preview words: values for people, the headline, the marking state", () => {
  assert.equal(changeValue("division", "ALL"), "All levels");
  assert.equal(changeValue("answerFormat", "UPLOAD_ONLY"), "Upload only");
  assert.equal(changeValue("questions.order", [2, 1, null]), "2, 1, new");
  assert.equal(changeValue("maxMarks", null), "—");
  const p = { changes: [], submissions: 3, markingStarted: true, markingFinished: 2, statuses: {}, significant: true, reasonRequired: true, rescale: { questions: [], decisions: 0, papers: 2, published: 1, sample: [] }, effects: [], blockers: [] };
  assert.equal(impactLevel(p), "marks");
  assert.equal(impactLevel({ ...p, blockers: [{ code: "X", message: "m", count: 1 }] }), "blocked");
  assert.equal(impactLevel({ ...p, rescale: null }), "submissions");
  assert.equal(impactLevel({ ...p, rescale: null, significant: false }), "ordinary");
  assert.equal(markingStateText(p), "Marking has started; 2 paper(s) have final marks.");
  assert.equal(markingStateText({ ...p, markingStarted: false }), "Marking has not started.");
});
