// Student registration (owner 2026-12-19): a school in Rwanda only from the list (lib/accounts/school-claim.ts, listOnly).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { validateSchoolClaim } from "../lib/accounts/school-claim.ts";

const place = { province: "Southern Province", district: "Huye", sector: "Ngoma" };

test("student registration (listOnly): Rwanda only from the list — no school, or a not-listed name, is refused", () => {
  const none = validateSchoolClaim({ mode: "directory", ...place, school: null }, { listOnly: true });
  assert.match(none.school, /Choose your school from the list\. If you cannot find it, ask your teacher or contact ROF/);
  assert.doesNotMatch(none.school, /not listed/);
  const typed = validateSchoolClaim({ mode: "notListed", name: "Unlisted Academy", ...place }, { listOnly: true });
  assert.match(typed.school, /Choose your school from the list/);
  // Elsewhere (a student's school change request) "not listed" is still allowed.
  assert.equal(validateSchoolClaim({ mode: "notListed", name: "Unlisted Academy", ...place }).school, undefined);
});

test("the registration form uses listOnly; \"not in this list\" searches the whole list by name instead of typing a free name", () => {
  const form = readFileSync(new URL("../app/(auth)/register/RegisterForm.tsx", import.meta.url), "utf8");
  assert.ok(form.includes("listOnly: true"));
  assert.match(form, /\n\s+listOnly\n/);
  const fields = readFileSync(new URL("../app/components/account/SchoolClaimFields.tsx", import.meta.url), "utf8");
  // "My school is not in this list" opens a search of the whole list by name; a listed school is still chosen.
  assert.ok(fields.includes('label: "My school is not in this list"'));
  assert.ok(fields.includes("<SchoolNameSearch onPick={pick} />"));
  assert.ok(fields.includes("schoolDirectoryApi.search({ q })"));
});
