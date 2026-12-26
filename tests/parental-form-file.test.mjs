// December Camp report (owner 2026-12-26): the parental forms and letters open from the report, for everyone it is shared with.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const { lmsPath } = await import("../app/components/reports/ReportTable.tsx");
const { campFilePath } = await import("../app/components/camp-invitations/CampFile.tsx");
const { campFileTarget } = await import("../app/components/camp-invitations/CampFileRedirect.tsx");

test("a camp-file link in a report shows as File on this site (with its report); anything else stays text", () => {
  assert.equal(lmsPath("https://lms.rwandaolympiadfoundation.org/camp-files/parental-form/abc?report=r1"), "/camp-files/parental-form/abc?report=r1");
  assert.equal(lmsPath("https://staging.example/camp-files/letter/abc"), "/camp-files/letter/abc");
  assert.equal(lmsPath("https://example.org/other"), null);
  assert.equal(lmsPath("Aline UWASE"), null);
  assert.equal(lmsPath(null), null);
});

test("the role-neutral link opens the file in the signed-in role's portal; never a student's", () => {
  assert.equal(campFileTarget("/camp-files/letter/abc", "report=r1", "ADMIN"), "/admin/camp-files/letter/abc?report=r1");
  assert.equal(campFileTarget("/camp-files/parental-form/abc", "report=r1", "MENTOR"), "/mentor/camp-files/parental-form/abc?report=r1");
  assert.equal(campFileTarget("/camp-files/letter/abc", "", "TEACHER"), "/teacher/camp-files/letter/abc");
  assert.equal(campFileTarget("/camp-files/letter/abc", "", "STUDENT"), null);
  assert.equal(campFileTarget("/camp-files/passport/abc", "", "ADMIN"), null);
});

test("through a saved report the file comes from the report (shared access); without one, the Administrators' routes", () => {
  assert.equal(campFilePath("letter", "abc", "r1"), "/reports/r1/camp-files/abc/letter");
  assert.equal(campFilePath("parental-form", "abc", null), null);
  assert.equal(campFilePath("letter", "abc", "../x"), null);
  const src = readFileSync(new URL("../app/components/camp-invitations/CampFile.tsx", import.meta.url), "utf8");
  for (const s of [/campInvitationsApi\.parentalForm\(id\)/, /campInvitationsApi\.invitationPdf\(id\)/, /<iframe/, /<img/, /Download/]) assert.match(src, s);
});
