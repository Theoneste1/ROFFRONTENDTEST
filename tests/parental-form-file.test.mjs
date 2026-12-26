// December Camp report (owner 2026-12-26): the uploaded parental form opens from the report.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const { lmsPath } = await import("../app/components/reports/ReportTable.tsx");

test("a report cell linking to an LMS file page shows as an Open link on this site; anything else stays text", () => {
  assert.equal(lmsPath("https://lms.rwandaolympiadfoundation.org/admin/camp-files/parental-form/abc"), "/admin/camp-files/parental-form/abc");
  assert.equal(lmsPath("https://rof-staging.example/admin/camp-files/parental-form/abc"), "/admin/camp-files/parental-form/abc");
  assert.equal(lmsPath("https://example.org/other"), null);
  assert.equal(lmsPath("Aline UWASE"), null);
  assert.equal(lmsPath(null), null);
});

test("the parental form page shows the file (PDF or picture) with a Download button and plain errors", () => {
  const src = readFileSync(new URL("../app/components/camp-invitations/ParentalFormFile.tsx", import.meta.url), "utf8");
  assert.match(src, /campInvitationsApi\.parentalForm\(id\)/);
  assert.match(src, /<iframe/);
  assert.match(src, /<img/);
  assert.match(src, /Download/);
  assert.match(src, /Only Administrators can open parental forms/);
});
