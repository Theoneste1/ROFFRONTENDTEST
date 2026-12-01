// Google Workspace integration (2027-01): the frontend's pure rules (lib/admin/google-workspace.ts) — who sees the pages,
// the labels, and the form checks. The backend decides and checks everything again; these only show and send.
import { test } from "node:test";
import assert from "node:assert/strict";

import {
  GROUPS, GROUP_LABEL, KIND_LABEL, OUTCOME_LABEL, PAPER_STATUS, SHEET_STATUS, changeSubject, collaboratorProblems, columnName, connectProblems, describeStudentChange, sentence,
  googleWorkspaceNavVisible, newSheetProblems, studentRequestsNavVisible,
} from "../lib/admin/google-workspace.ts";
import { KNOWN_FEATURES } from "../lib/api/capabilities.ts";

const NEW = (features) => ({ state: "NEW", schemaVersion: 1, roles: [], features });

test("the feature is known; the Google Workspace page is for Super Administrators, the student requests for Administrators", () => {
  assert.ok(KNOWN_FEATURES.includes("googleWorkspace"));
  assert.equal(googleWorkspaceNavVisible(NEW(["googleWorkspace"]), "SUPER_ADMIN"), true);
  assert.equal(googleWorkspaceNavVisible(NEW(["googleWorkspace"]), "ADMIN"), false);
  assert.equal(googleWorkspaceNavVisible(NEW([]), "SUPER_ADMIN"), false);
  assert.equal(googleWorkspaceNavVisible(null, "SUPER_ADMIN"), false);
  for (const r of ["ADMIN", "SUPER_ADMIN"]) assert.equal(studentRequestsNavVisible(NEW(["googleWorkspace"]), r), true);
  for (const r of ["HEAD_COACH", "MENTOR", "TEACHER", "STUDENT", null]) assert.equal(studentRequestsNavVisible(NEW(["googleWorkspace"]), r), false);
  assert.equal(studentRequestsNavVisible(NEW([]), "ADMIN"), false);
});

test("every status, group, outcome and kind has a label", () => {
  for (const s of ["GENERATING", "ACTIVE", "FAILED", "PAUSED", "DISCONNECTED"]) assert.ok(SHEET_STATUS[s].label);
  assert.deepEqual(GROUPS, ["IDENTITY", "MARKS", "CAMP", "REMARKS"]);
  for (const g of GROUPS) assert.ok(GROUP_LABEL[g].label && GROUP_LABEL[g].effect);
  for (const s of ["PENDING", "COPYING", "COPIED", "FAILED", "SKIPPED", "SUPERSEDED"]) assert.ok(PAPER_STATUS[s]);
  for (const o of ["PENDING", "APPLIED", "PROPOSED", "REJECTED", "REVERTED", "CONFLICT", "FAILED", "RESOLVED"]) assert.ok(OUTCOME_LABEL[o]);
  for (const k of ["NAME", "SCHOOL", "LEVEL", "GENDER", "NEW_STUDENT"]) assert.ok(KIND_LABEL[k]);
});

test("student change requests read as before → after", () => {
  assert.equal(describeStudentChange("NAME", { firstName: "Aline", lastName: "Uwase" }, { firstName: "Aline", lastName: "Mukamana" }), "Aline Uwase → Aline Mukamana");
  assert.equal(describeStudentChange("SCHOOL", { schoolName: "A", schoolCode: "111111" }, { schoolName: "B", schoolCode: "222222" }), "A (111111) → B (222222)");
  assert.equal(describeStudentChange("SCHOOL", { schoolName: null }, { schoolName: "B", schoolCode: "222222" }), "— → B (222222)");
  assert.equal(describeStudentChange("LEVEL", { gradeLevel: "S3" }, { gradeLevel: "S4" }), "S3 → S4");
  assert.equal(describeStudentChange("NEW_STUDENT", {}, { firstName: "Jean", lastName: "H", gradeLevel: "S3", schoolName: "B", gender: "MALE" }), "Jean H, S3, B, MALE");
});

test("form checks: connection, new spreadsheet, collaborator", () => {
  assert.match(connectProblems({ sharedDriveId: "", folderTemplate: "x" }), /Shared Drive id/);
  assert.match(connectProblems({ sharedDriveId: "0ABCdef", folderTemplate: "/ / " }), /at least one folder/);
  assert.equal(connectProblems({ sharedDriveId: "0ABCdef", folderTemplate: "{year} Olympiad/{programme}/{round}" }), null);
  assert.match(newSheetProblems({ testId: "", year: "2026", round: "Round 3" }), /examination/);
  assert.match(newSheetProblems({ testId: "t", year: "26", round: "Round 3" }), /year/);
  assert.match(newSheetProblems({ testId: "t", year: "2026", round: " " }), /round/);
  assert.equal(newSheetProblems({ testId: "t", year: "2026", round: "Round 3" }), null);
  assert.match(collaboratorProblems({ email: "nope", role: "VIEWER", groups: [] }), /e-mail/);
  assert.match(collaboratorProblems({ email: "a@b.org", role: "EDITOR", groups: [] }), /at least one column group/);
  assert.equal(collaboratorProblems({ email: "a@b.org", role: "EDITOR", groups: ["CAMP"] }), null);
  assert.equal(collaboratorProblems({ email: "a@b.org", role: "VIEWER", groups: [] }), null);
});

test("changes read as the spreadsheet's headers; messages never end in a doubled full stop", () => {
  assert.equal(columnName("campStatus"), "Camp status");
  assert.equal(columnName("q12"), "Q12");
  assert.equal(columnName("row"), "New row");
  assert.equal(columnName("somethingNew"), "somethingNew");
  assert.equal(changeSubject({ student: "Aline Uwase", group: "CAMP" }), "Aline Uwase");
  assert.equal(changeSubject({ student: null, group: "NEW_ROW" }), "New row");
  assert.equal(changeSubject({ student: null, group: "CAMP" }), "—");
  assert.equal(sentence("Google answered 503: unavailable."), "Google answered 503: unavailable");
  assert.equal(sentence("No full stop"), "No full stop");
  assert.equal(sentence(null), "");
});
