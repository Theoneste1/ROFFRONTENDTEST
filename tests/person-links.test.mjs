// Owner 2026-12-19: a person's name and @username open their profile. First pages: administrators' Users, Students and
// Coaches lists, coaches' and teachers' student lists, and a group's Members (the member card). Source checks.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const src = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

test("administrators' lists: names and usernames are links", () => {
  assert.match(src("app/admin/users/components/UsersTableClient.tsx"), /case "username":\s*return <Link href=\{`\/admin\/users\/\$\{u\.id\}`\}/);
  const students = src("app/admin/students/StudentsClient.tsx");
  assert.match(students, /name=\{s\.name\} href=\{`\/admin\/profiles\/\$\{s\.id\}`\}/);
  assert.match(students, /StudentUsernameCell username=\{s\.username\} href=\{`\/admin\/profiles\/\$\{s\.id\}`\}/);
  const coaches = src("app/admin/mentors/components/MentorsClient.tsx");
  assert.match(coaches, /<Link href=\{`\/admin\/users\/\$\{m\.id\}`\} className="text-indigo-700 hover:underline">\{m\.name\}<\/Link>/);
  assert.match(coaches, /@\{m\.username\}<\/Link>/);
});

test("coaches' and teachers' student lists: the username links like the name (teachers: only where they may open)", () => {
  assert.match(src("app/components/coaches/CoachStudents.tsx"), /StudentUsernameCell username=\{s\.username\} href=\{`\/mentor\/profiles\/\$\{s\.id\}`\}/);
  const teacher = src("app/teacher/dashboard/TeacherStudents.tsx");
  assert.equal((teacher.match(/href=\{canOpen && opens \? `\/teacher\/students\/\$\{s\.id\}` : undefined\}/g) ?? []).length, 2);
});

test("a group's members: the name and @username open the member card", () => {
  const members = src("app/components/communication-groups/GroupMembers.tsx");
  assert.match(members, /onOpen=\{cards \? setCardUser : undefined\}/);
  assert.match(members, /<MemberCardDialog/);
  assert.match(src("app/components/communication-groups/shared.tsx"), /data-testid="member-name"/);
});
