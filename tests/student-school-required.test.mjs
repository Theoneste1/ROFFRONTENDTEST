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

test("the registration form uses listOnly; the school picker drops \"My school is not listed\" with it", () => {
  const form = readFileSync(new URL("../app/(auth)/register/RegisterForm.tsx", import.meta.url), "utf8");
  assert.ok(form.includes("listOnly: true"));
  assert.match(form, /\n\s+listOnly\n/);
  const fields = readFileSync(new URL("../app/components/account/SchoolClaimFields.tsx", import.meta.url), "utf8");
  assert.ok(fields.includes("notListed={listOnly ? undefined :"));
});
