/**
 * Fixtures for submission reports (owner 2026-11-28): two schools, each with a verified student and a Teacher with an
 * active school assignment; a Junior and a Senior Mathematics test; each student's typed answer, school A's moved to
 * the Senior test by "Reassign submission" (through the API). Synthetic data only, in the disposable test database.
 */
import { expect, type APIRequestContext } from "@playwright/test";
import { hashSync } from "bcryptjs";
import { PASSWORD } from "./accounts";
import { assignTeacherSchool, createSchool, createStudent, withDb } from "./db";
import { apiToken, ensureSubjects, publishedTest, submitTyped } from "./reassignment";

export interface SubmissionReportFixture {
  run: string;
  schools: { a: { id: string; name: string }; b: { id: string; name: string } };
  students: { a: { username: string; first: string }; b: { username: string; first: string } };
  teachers: { a: string; b: string };
  tests: { junior: string; senior: string };
  reason: string;
  adminAuth: Record<string, string>;
}

export async function createTeacher(username: string, first: string) {
  return withDb(async (c) => (await c.query<{ id: string }>(
    `INSERT INTO "User" (id, username, "firstName", "lastName", email, role, "passwordHash", "activatedAt", "isApproved", "updatedAt")
     VALUES (gen_random_uuid()::text, $1, $2, 'E2E', $3, 'TEACHER', $4, now(), true, now()) RETURNING id`,
    [username, first, `${username}@e2e.local`, hashSync(PASSWORD, 4)],
  )).rows[0].id);
}

export async function submissionReportFixture(request: APIRequestContext, tag: string): Promise<SubmissionReportFixture> {
  const run = `${tag}${Date.now().toString(36)}`;
  const f = {
    run,
    schools: { a: { id: "", name: `E2E SR School A ${run}` }, b: { id: "", name: `E2E SR School B ${run}` } },
    students: { a: { username: `e2e.sra.${run}`, first: `Sra${run}` }, b: { username: `e2e.srb.${run}`, first: `Srb${run}` } },
    teachers: { a: `e2e.srta.${run}`, b: `e2e.srtb.${run}` },
    tests: { junior: `E2E SR Mathematics Junior ${run}`, senior: `E2E SR Mathematics Senior ${run}` },
    reason: "Student is in S5 and chose the Junior test by mistake.",
    adminAuth: {} as Record<string, string>,
  };
  await withDb(async (c) => {
    f.schools.a.id = await createSchool(c, f.schools.a.name);
    f.schools.b.id = await createSchool(c, f.schools.b.name);
    await createStudent(c, f.students.a.username, f.students.a.first, f.schools.a.id, "VERIFIED");
    await createStudent(c, f.students.b.username, f.students.b.first, f.schools.b.id, "VERIFIED");
  });
  const ta = await createTeacher(f.teachers.a, `Tea${run}`);
  const tb = await createTeacher(f.teachers.b, `Teb${run}`);
  await withDb(async (c) => {
    await assignTeacherSchool(c, ta, f.schools.a.id);
    await assignTeacherSchool(c, tb, f.schools.b.id);
  });
  const auth = await apiToken(request, "admin", process.env.E2E_ADMIN_PASSWORD ?? "E2e-Admin-2026!");
  f.adminAuth = auth;
  const s = await ensureSubjects(request, auth);
  const junior = await publishedTest(request, auth, f.tests.junior, s.MATHEMATICS, "JUNIOR");
  const senior = await publishedTest(request, auth, f.tests.senior, s.MATHEMATICS, "SENIOR");
  const subA = await submitTyped(request, await apiToken(request, f.students.a.username, PASSWORD), junior, "The sum is 55.");
  await submitTyped(request, await apiToken(request, f.students.b.username, PASSWORD), junior, "The sum is 56.");
  const moved = await request.post(`/api/v1/admin/tests/${junior}/submissions/${subA}/reassignment`, {
    headers: auth, data: { testId: senior, level: "SENIOR", reason: f.reason, expectedTestId: junior },
  });
  expect(moved.ok(), await moved.text()).toBe(true);
  return f;
}

/** A Kigali date (YYYY-MM-DD) `days` from now. */
export const kigaliDatePlus = (days: number) => new Date(Date.now() + 2 * 3_600_000 + days * 86_400_000).toISOString().slice(0, 10);
