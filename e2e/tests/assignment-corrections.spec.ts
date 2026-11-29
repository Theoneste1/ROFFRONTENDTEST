/**
 * Administrator corrections of a course assignment (owner 2026-11-29), in a real browser against the real backend: a
 * published assignment with a submission marked 8/10; the Administrator opens Edit assignment, changes the maximum to 20
 * and the title, reviews (submissions, marks rescaled), gives a reason, confirms and saves; the mark becomes 16/20, the
 * student's submission is untouched, the change is in the audit log. Synthetic fixtures, unique per run.
 */
import { expect, test } from "@playwright/test";
import { createSchool, createStudent, withDb } from "../support/db";
import { signIn } from "../support/session";

const run = Date.now().toString(36);
const title = `E2E Assignment ${run}`;
const SHOTS = process.env.ASG_SHOTS_DIR;
let assignmentId = "";
let reviewId = "";

test.beforeAll(async () => {
  await withDb(async (c) => {
    const school = await createSchool(c, `E2E Assignment School ${run}`);
    const studentId = await createStudent(c, `e2e.asg.${run}`, `Asg${run}`, school, "VERIFIED");
    const ref = (await c.query(
      `SELECT (SELECT id FROM "Course" ORDER BY "sortOrder", id LIMIT 1) AS course, (SELECT id FROM "Division" WHERE code = 'JUNIOR') AS division,
              (SELECT id FROM "AcademicYear" ORDER BY "isCurrent" DESC NULLS LAST, "startsOn" DESC LIMIT 1) AS year, (SELECT id FROM "User" WHERE username = 'admin') AS admin,
              (SELECT id FROM "User" WHERE username = 'e2e.coach') AS coach`)).rows[0];
    assignmentId = (await c.query(
      `INSERT INTO "Assignment" (id, title, instructions, deadline, points, "maximumMarks", status, "publishedAt", "courseId", "divisionId", "academicYearId", "createdById", "updatedAt")
       VALUES (gen_random_uuid()::text, $1, 'Solve the problems.', now() + interval '30 days', 10, 10, 'PUBLISHED', now(), $2, $3, $4, $5, now()) RETURNING id`,
      [title, ref.course, ref.division, ref.year, ref.admin])).rows[0].id;
    const sub = (await c.query(`INSERT INTO "Submission" (id, "assignmentId", "studentId", "updatedAt") VALUES (gen_random_uuid()::text, $1, $2, now()) RETURNING id`, [assignmentId, studentId])).rows[0].id;
    reviewId = (await c.query(`INSERT INTO "MentorReview" (id, "submissionId", cycle, "mentorId", status, score, percentage, "updatedAt") VALUES (gen_random_uuid()::text, $1, 1, $2, 'MARKED', 8, 80, now()) RETURNING id`, [sub, ref.coach])).rows[0].id;
  });
});

test("Administrator: Edit assignment after a submission is marked — review, reason, confirm; the mark is rescaled; audited", async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1440, height: 1000 });
  await signIn(page, "admin");
  await page.goto(`/admin/assignments/${assignmentId}`);
  await page.getByTestId("edit-assignment").click({ timeout: 30_000 });
  const form = page.getByTestId("edit-assignment-form");
  await form.getByTestId("edit-assignment-title").fill(`${title} (fixed)`);
  await form.getByTestId("edit-assignment-max").fill("20");
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/1-edit-assignment.png` });
  await form.getByTestId("edit-assignment-submit").click();
  await expect(form.getByTestId("edit-assignment-changes")).toContainText("Maximum marks");
  await expect(form.getByTestId("edit-assignment-effects")).toContainText("1 mark(s) already given are scaled proportionally");
  await form.getByTestId("edit-assignment-submit").click();
  await expect(form).toContainText("Give the reason");
  await form.getByTestId("edit-assignment-reason").fill("The assignment is out of 20");
  await form.getByTestId("edit-assignment-understood").check();
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/2-review-assignment.png` });
  await form.getByTestId("edit-assignment-submit").click();
  await expect(page.getByText("The assignment was changed.")).toBeVisible();
  await expect(page.getByRole("heading", { name: `${title} (fixed)` })).toBeVisible();
  await withDb(async (c) => {
    expect((await c.query(`SELECT "maximumMarks" FROM "Assignment" WHERE id = $1`, [assignmentId])).rows[0].maximumMarks).toBe(20);
    const r = (await c.query(`SELECT score, percentage FROM "MentorReview" WHERE id = $1`, [reviewId])).rows[0];
    expect([r.score, Number(r.percentage)]).toEqual([16, 80]);
    expect((await c.query(`SELECT count(*)::int AS n FROM "AuditLog" WHERE action = 'ASSIGNMENT_CORRECTED' AND "entityId" = $1`, [assignmentId])).rows[0].n).toBe(1);
  });
});
