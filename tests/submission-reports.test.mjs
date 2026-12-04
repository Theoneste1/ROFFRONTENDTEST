// Submission reports (lib/reports/custom-reports.ts, owner 2026-11-28): presets, the "Corrected only" filter, grant
// states and inputs (schools, expiry), blind-marking roles, access-log labels, summary cards and Kigali dates.
import { test } from "node:test";
import assert from "node:assert/strict";

import {
  REPORT_PRESETS, SUBMISSION_COLUMNS, accessActionLabel, cellText, choiceOf, dateOfExpiry, expiryFromDate, grantInputs, grantState, hasCorrectedOnly,
  isBlindSource, kigaliDateTime, kigaliToday, levelsOf, presetFor, shareableRolesFor, shareableUserRole, topCounts, withCorrectedOnly,
} from "../lib/reports/custom-reports.ts";

test("the submission presets choose SUBMISSIONS and the correction columns; corrections adds Corrected = yes", () => {
  assert.deepEqual(SUBMISSION_COLUMNS, [
    "studentName", "school", "subject", "level", "test", "submittedAt", "status", "corrected",
    "originalTest", "originalSubject", "originalLevel", "correctionReason", "correctedBy", "correctedAt",
  ]);
  const all = presetFor("SUBMISSIONS", "submissions");
  assert.equal(all.definition.source, "SUBMISSIONS");
  assert.deepEqual(all.definition.columns, SUBMISSION_COLUMNS);
  assert.deepEqual(all.definition.filters, []);
  assert.equal(hasCorrectedOnly(presetFor(undefined, "corrections").definition), true);
  // A copy: changing it leaves the preset as it was.
  all.definition.columns.push("x");
  assert.equal(REPORT_PRESETS.submissions.definition.columns.length, 14);
});

test("unknown or mismatched presets give none", () => {
  assert.equal(presetFor("SUBMISSIONS", "nope"), null);
  assert.equal(presetFor("STUDENTS", "submissions"), null);
  assert.equal(presetFor("SUBMISSIONS", undefined), null);
  assert.equal(presetFor("SUBMISSIONS", "toString"), null);
});

test("Corrected only toggles one filter and keeps the others", () => {
  const d = { source: "SUBMISSIONS", columns: ["studentName"], filters: [{ field: "subject", op: "eq", value: "Physics" }], sort: [] };
  const on = withCorrectedOnly(d, true);
  assert.deepEqual(on.filters, [{ field: "subject", op: "eq", value: "Physics" }, { field: "corrected", op: "eq", value: true }]);
  assert.equal(hasCorrectedOnly(on), true);
  assert.deepEqual(withCorrectedOnly(withCorrectedOnly(on, true), true).filters.length, 2);
  const off = withCorrectedOnly(on, false);
  assert.deepEqual(off.filters, d.filters);
  assert.equal(hasCorrectedOnly({ ...d, filters: [{ field: "corrected", op: "eq", value: false }] }), false);
});

test("grant states: the backend's, else revoked / expired / active", () => {
  const now = Date.parse("2026-11-28T10:00:00Z");
  assert.equal(grantState({ state: "EXPIRED" }, now), "EXPIRED");
  assert.equal(grantState({ revokedAt: "2026-11-01T00:00:00Z" }, now), "REVOKED");
  assert.equal(grantState({ expiresAt: "2026-11-28T09:59:59Z" }, now), "EXPIRED");
  assert.equal(grantState({ expiresAt: "2026-11-29T00:00:00Z" }, now), "ACTIVE");
  assert.equal(grantState({}, now), "ACTIVE");
});

test("grant inputs: active grants only — user, role or school, with the expiry", () => {
  const user = { id: "u1", firstName: "A", lastName: "B", username: "ab", role: "ADMIN" };
  const out = grantInputs([
    { user, role: null, canView: true, canDownload: false, canEdit: false, state: "ACTIVE" },
    { user: null, role: null, school: { id: "s1", name: "GS Huye", code: "123456" }, canView: true, canDownload: false, canEdit: false, expiresAt: "2099-01-31T23:59:59.000+02:00", state: "ACTIVE" },
    { user: null, role: "TEACHER", canView: false, canDownload: true, canEdit: false },
    { user: null, role: "HEAD_COACH", canView: true, canDownload: false, canEdit: false, state: "REVOKED" },
    { user: null, role: "ADMIN", canView: true, canDownload: false, canEdit: false, state: "EXPIRED" },
  ]);
  assert.deepEqual(out, [
    { userId: "u1", canView: true, canDownload: false, canEdit: false },
    { schoolId: "s1", expiresAt: "2099-01-31T23:59:59.000+02:00", canView: true, canDownload: false, canEdit: false },
    { role: "TEACHER", canView: true, canDownload: true, canEdit: false },
  ]);
});

test("access choices: View only, View and download, and edit", () => {
  assert.deepEqual(levelsOf("view"), { canView: true, canDownload: false, canEdit: false });
  assert.deepEqual(levelsOf("download"), { canView: true, canDownload: true, canEdit: false });
  assert.deepEqual(levelsOf("edit"), { canView: true, canDownload: true, canEdit: true });
  for (const c of ["view", "download", "edit"]) assert.equal(choiceOf(levelsOf(c)), c);
});

test("Expires on: the end of that day in Kigali, and back", () => {
  const iso = expiryFromDate("2026-12-31");
  assert.equal(new Date(iso).toISOString(), "2026-12-31T21:59:59.000Z");
  assert.equal(dateOfExpiry(iso), "2026-12-31");
  assert.equal(dateOfExpiry(null), "");
  assert.equal(expiryFromDate(""), null);
  assert.equal(expiryFromDate("31/12/2026"), null);
  // 23:00 UTC is already the next day in Kigali.
  assert.equal(kigaliToday(Date.parse("2026-11-28T23:00:00Z")), "2026-11-29");
  assert.equal(kigaliDateTime("2026-11-28T12:05:00Z"), "28 Nov 2026, 14:05");
  assert.equal(kigaliDateTime(null), "—");
});

test("owner 2026-11-29 (blind marking off): a submission report is offered to Coaches too; never to students", () => {
  assert.equal(isBlindSource("SUBMISSIONS"), true);
  assert.equal(isBlindSource("STUDENTS"), false);
  const blind = shareableRolesFor("ADMIN", "SUBMISSIONS").map((r) => r.value);
  assert.deepEqual(blind, ["ADMIN", "HEAD_COACH", "ROF_STAFF", "MENTOR", "TEACHER"]);
  assert.ok(shareableRolesFor("ADMIN", "STUDENTS").some((r) => r.value === "MENTOR"));
  assert.ok(shareableRolesFor("SUPER_ADMIN", "SUBMISSIONS").some((r) => r.value === "SUPER_ADMIN"));
  assert.equal(shareableUserRole("MENTOR", "SUBMISSIONS"), true);
  assert.equal(shareableUserRole("STUDENT", "SUBMISSIONS"), false);
  assert.equal(shareableUserRole("MENTOR", "USERS"), true);
  assert.equal(shareableUserRole("STUDENT", "USERS"), false);
  assert.equal(shareableUserRole("TEACHER", "SUBMISSIONS"), true);
});

test("access-log actions in words", () => {
  assert.equal(accessActionLabel({ action: "REPORT_VIEWED", format: null }), "Viewed");
  assert.equal(accessActionLabel({ action: "REPORT_EXPORTED", format: "pdf" }), "Downloaded PDF");
  assert.equal(accessActionLabel({ action: "REPORT_EXPORTED", format: "xlsx" }), "Downloaded Excel");
  assert.equal(accessActionLabel({ action: "REPORT_EXPORTED", format: "csv" }), "Downloaded CSV");
  assert.equal(accessActionLabel({ action: "REPORT_EXPORTED", format: null }), "Downloaded a file");
  assert.equal(accessActionLabel({ action: "REPORT_GRANTS_SET", format: null }), "Changed access");
  assert.equal(accessActionLabel({ action: "REPORT_GRANT_REVOKED", format: null }), "Revoked access");
});

test("summary cards show the top six and count the rest", () => {
  const counts = Array.from({ length: 9 }, (_, i) => ({ value: `S${i}`, count: 9 - i }));
  const { shown, more } = topCounts(counts);
  assert.equal(shown.length, 6);
  assert.equal(more, 3);
  assert.deepEqual(topCounts(counts.slice(0, 2)), { shown: counts.slice(0, 2), more: 0 });
});

test("a viewer without field types shows timestamps in Kigali time; other text unchanged", () => {
  assert.equal(cellText("2026-11-28T14:39:19.974Z"), "28 Nov 2026, 16:39");
  assert.equal(cellText("2026-11-28T14:39:19.974Z", "date"), "2026-11-28");
  assert.equal(cellText("2026-11-28"), "2026-11-28");
  assert.equal(cellText("Senior"), "Senior");
});

test("report cells: codes as words when the column is a fixed value; other text unchanged", async () => {
  const { cellText } = await import("@/lib/reports/custom-reports");
  assert.equal(cellText("MARKING_IN_PROGRESS", "enum"), "Marking in progress");
  assert.equal(cellText("SUBMITTED", "enum"), "Submitted");
  assert.equal(cellText("SUBMITTED", "text"), "SUBMITTED");
  assert.equal(cellText("Test School", "enum"), "Test School");
});
