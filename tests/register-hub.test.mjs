// The one public registration page (/register, owner 2026-12-17): the role from the address, the old addresses leading
// there, and every link to registration opening it.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { JOIN_ROLE_VALUES, joinHref, joinRoleOf } from "../lib/accounts/join-role.ts";

const src = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

test("only Student, Teacher and Coach can be chosen; anything else means none chosen yet", () => {
  assert.deepEqual(JOIN_ROLE_VALUES, ["student", "teacher", "coach"]);
  for (const r of JOIN_ROLE_VALUES) assert.equal(joinRoleOf(r), r);
  for (const v of [undefined, null, "", "admin", "SUPER_ADMIN", "head_coach", "mentor", "Student", ["student", "coach"]]) assert.equal(joinRoleOf(v), null);
  assert.equal(joinHref("coach"), "/register?as=coach");
});

test("the old addresses lead to the one page, keeping the role", () => {
  assert.match(src("app/(auth)/register/teacher/page.tsx"), /redirect\(joinHref\("teacher"\)\)/);
  assert.match(src("app/(auth)/apply/page.tsx"), /redirect\(joinHref\(as === "teacher" \? "teacher" : "coach"\)\)/);
});

test("the page shows only the chosen role's form, and the existing forms", () => {
  const hub = src("app/(auth)/register/RegisterHub.tsx");
  assert.match(hub, /<RegisterForm \/>/);
  assert.match(hub, /<TeacherRegisterForm \/>/);
  assert.match(hub, /<ApplyForm teacher=\{false\} \/>/);
  assert.match(hub, /key=\{role\}/);
});

test("every link to registration opens the one page", () => {
  for (const p of ["app/components/home/Hero.tsx", "app/components/home/JoinCta.tsx", "lib/site/content.ts", "app/(auth)/apply/ApplyForm.tsx", "app/components/auth/AuthUi.tsx"]) {
    assert.doesNotMatch(src(p), /href[=:]\s*\{?["'`]\/(apply|register\/teacher)/, p);
  }
  // ROC 2027 school registration is untouched and still linked.
  assert.match(src("app/(auth)/register/RegisterHub.tsx"), /href="\/competitions\/register"/);
});

test("each role's form starts with its own instructions, not a placeholder", () => {
  const ui = src("app/components/auth/AuthUi.tsx");
  for (const r of ["student", "teacher", "coach"]) assert.match(ui, new RegExp(`\r?\n  ${r}: \{\r?\n    intro:`));
  assert.match(src("app/(auth)/register/RegisterForm.tsx"), /<RoleInstructions role="student" \/>/);
  assert.match(src("app/(auth)/register/teacher/TeacherRegisterForm.tsx"), /<RoleInstructions role="teacher" \/>/);
  assert.match(src("app/(auth)/apply/ApplyForm.tsx"), /<RoleInstructions role="coach" \/>/);
});
