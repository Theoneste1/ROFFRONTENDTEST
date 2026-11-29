/**
 * Administrator corrections of a test (owner 2026-11-28), in a real browser against the real backend: after students
 * submitted, an Administrator opens Edit test, changes the question marks (100 → 40), reviews what the change affects
 * (submissions, marking state), gives a reason, confirms and saves; the students' answers are untouched and the change is
 * audited. A Head Coach of the subject sees no Edit test. Marks rescaled after marking: backend e2e (test-results,
 * question-marking). Synthetic fixtures, unique per run.
 */
import { expect, test, type APIRequestContext } from "@playwright/test";
import { PASSWORD } from "../support/accounts";
import { createSchool, createStudent, idOf, withDb } from "../support/db";
import { signIn } from "../support/session";

const run = Date.now().toString(36);
const title = `E2E Correction ${run}`;
const student = `e2e.corr.${run}`;
const SHOTS = process.env.CORRECTION_SHOTS_DIR;
let testId = "";

async function token(request: APIRequestContext, username: string, password: string) {
  const r = await request.post("/api/v1/auth/login", { data: { username, password } });
  expect(r.status()).toBe(200);
  return (await r.json()).access_token as string;
}

test.beforeAll(async ({ request }) => {
  await withDb(async (c) => {
    const school = await createSchool(c, `E2E Correction School ${run}`);
    await createStudent(c, student, `Aline${run}`, school, "VERIFIED");
    // The Head Coach fixture heads Physics (as in question-marking.spec.ts).
    const physics = (await c.query<{ id: string }>(`SELECT id FROM "Discipline" WHERE code = 'PHYSICS'`)).rows[0].id;
    await c.query(
      `INSERT INTO "ProgrammeMembership" (id, "userId", "disciplineId", source, "isActive") VALUES (gen_random_uuid()::text, $1, $2, 'MANUAL', true)
       ON CONFLICT ("userId", "disciplineId") DO UPDATE SET "isActive" = true, "endedAt" = NULL`, [await idOf(c, "e2e.head"), physics]);
  });
  const auth = { Authorization: `Bearer ${await token(request, "admin", process.env.E2E_ADMIN_PASSWORD ?? "E2e-Admin-2026!")}` };
  const physics = (await (await request.get("/api/v1/admin/tests/subjects", { headers: auth })).json()).find((s: { code: string }) => s.code === "PHYSICS").id;
  const created = await request.post("/api/v1/admin/tests", { headers: auth, data: {
    title, subjectId: physics, division: "ALL", answerFormat: "BOTH", maxMarks: 100,
    opensAt: new Date(Date.now() - 3_600_000).toISOString(), closesAt: new Date(Date.now() + 3_600_000).toISOString(),
    questions: [{ prompt: "State Newton's second law.", maxMarks: 60 }, { prompt: "Find the force on a 2 kg mass at 3 m/s².", maxMarks: 40 }],
  } });
  expect(created.status()).toBe(201);
  testId = (await created.json()).id;
  expect((await request.post(`/api/v1/admin/tests/${testId}/publish`, { headers: auth })).status()).toBe(200);
  const s = { Authorization: `Bearer ${await token(request, student, PASSWORD)}` };
  expect((await request.post(`/api/v1/me/tests/${testId}/submission`, { headers: s, data: { clientKey: crypto.randomUUID(), typedAnswer: "F = ma; 6 N" } })).status()).toBe(201);
});

test("Administrator: Edit test after submissions — review the impact, reason, confirm; answers untouched; audited", async ({ page }) => {
  test.setTimeout(120_000);
  const answersBefore = await withDb(async (c) => (await c.query(`SELECT v.* FROM "TestSubmissionVersion" v JOIN "TestSubmission" s ON s.id = v."submissionId" WHERE s."testId" = $1 ORDER BY v.id`, [testId])).rows);
  await page.setViewportSize({ width: 1440, height: 1000 });
  await signIn(page, "admin");
  await page.goto(`/admin/tests/${testId}`);
  await expect(page.getByRole("heading", { name: title })).toBeVisible({ timeout: 30_000 });
  await expect(page.getByText(/As an Administrator you can still change every setting/)).toBeVisible();
  await page.getByTestId("edit-test").click();
  const form = page.getByTestId("edit-test-form");
  await expect(form).toContainText("1 student has submitted");
  await form.getByTestId("edit-question-marks-1").fill("24");
  await form.getByTestId("edit-question-marks-2").fill("16");
  await expect(form.getByTestId("edit-test-total")).toHaveText("The test will be out of 40 (now 100).");
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/1-edit-test.png` });
  await form.getByTestId("edit-test-review").click();

  const preview = page.getByTestId("edit-test-preview");
  await expect(page.getByTestId("edit-test-impact")).toHaveText("This change affects a test students have already submitted to");
  await expect(page.getByTestId("edit-test-changes")).toContainText("Marks of question 1");
  await expect(page.getByTestId("edit-test-changes")).toContainText("Maximum marks");
  await expect(preview).toContainText("Submitted: 1 student(s)");
  await expect(preview).toContainText("Marking has not started.");
  // Not yet: reason and confirmation are required.
  await preview.getByTestId("edit-test-save").click();
  await expect(preview).toContainText("Give the reason for this change");
  await preview.getByTestId("edit-test-reason").fill("The test is out of 40, not 100");
  await preview.getByTestId("edit-test-save").click();
  await expect(preview).toContainText("Tick the box to confirm");
  await preview.getByTestId("edit-test-understood").check();
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/2-review-the-change.png` });
  await preview.getByTestId("edit-test-save").click();
  await expect(page.getByText("The test was changed.")).toBeVisible();
  await expect(page.getByText(/· 40 marks/)).toBeVisible();
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/3-saved.png` });

  await withDb(async (c) => {
    const t = (await c.query(`SELECT "maxMarks" FROM "Test" WHERE id = $1`, [testId])).rows[0];
    expect(t.maxMarks).toBe(40);
    const marks = (await c.query(`SELECT "maxMarks" FROM "TestQuestion" WHERE "testId" = $1 ORDER BY "order"`, [testId])).rows.map((r) => r.maxMarks);
    expect(marks).toEqual([24, 16]);
    expect((await c.query(`SELECT v.* FROM "TestSubmissionVersion" v JOIN "TestSubmission" s ON s.id = v."submissionId" WHERE s."testId" = $1 ORDER BY v.id`, [testId])).rows).toEqual(answersBefore);
    const audit = (await c.query(`SELECT metadata FROM "AuditLog" WHERE action = 'TEST_CORRECTED' AND "entityId" = $1`, [testId])).rows;
    expect(audit).toHaveLength(1);
    expect(audit[0].metadata.reason).toBe("The test is out of 40, not 100");
  });
});

test("after submissions, an Administrator's question buttons (pencil, add) open Edit test instead of refusing", async ({ page }) => {
  await signIn(page, "admin");
  await page.goto(`/admin/tests/${testId}?tab=questions`);
  await page.getByTestId("tab-questions").click();
  await expect(page.getByTestId("admin-edit-questions")).toBeVisible({ timeout: 30_000 });
  await expect(page.getByTestId("add-question")).toHaveCount(0);
  await page.getByRole("button", { name: "Edit question 1" }).click();
  await expect(page.getByTestId("edit-test-form")).toBeVisible();
  await expect(page.getByText(/question marks can no longer change/)).toHaveCount(0);
});

test("on a phone the Edit test dialog fits the screen", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await signIn(page, "admin");
  await page.goto(`/admin/tests/${testId}`);
  await expect(page.getByRole("heading", { name: title })).toBeVisible({ timeout: 30_000 });
  await page.getByTestId("edit-test").click();
  await expect(page.getByTestId("edit-test-form")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/4-phone.png`, fullPage: true });
});

test("a Head Coach of the subject sees no Edit test (the server refuses too: 403 ADMIN_ONLY)", async ({ page, request }) => {
  await signIn(page, "headCoach");
  await page.goto(`/mentor/tests/${testId}`);
  await expect(page.getByRole("heading", { name: title })).toBeVisible({ timeout: 30_000 });
  await expect(page.getByTestId("edit-test")).toHaveCount(0);
  const hc = { Authorization: `Bearer ${await token(request, "e2e.head", PASSWORD)}` };
  const r = await request.post(`/api/v1/admin/tests/${testId}/corrections/preview`, { headers: hc, data: { title: "Renamed" } });
  expect([r.status(), (await r.json()).code]).toEqual([403, "ADMIN_ONLY"]);
});
