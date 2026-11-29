/**
 * Approve many marked questions (owner 2026-11-28), in a real browser against the real backend (QUESTION_MARKING_ENABLED):
 * coaches submit three questions; the Head Coach ticks every question awaiting review, presses Approve selected,
 * confirms; each is approved as on its own (decisions APPROVED_AS_MARKED, one audit entry each), a question not marked
 * cannot be ticked, and the paper whose questions are all approved is approved. Synthetic fixtures, unique per run.
 */
import { hashSync } from "bcryptjs";
import { expect, test, type APIRequestContext } from "@playwright/test";
import { PASSWORD } from "../support/accounts";
import { createSchool, createStudent, idOf, withDb } from "../support/db";
import { signIn } from "../support/session";

const run = Date.now().toString(36);
const title = `E2E Approve many ${run}`;
const studentA = `e2e.bulk.a.${run}`;
const studentB = `e2e.bulk.b.${run}`;
const coachB = `e2e.bulk.coach.${run}`;
const SHOTS = process.env.BULK_SHOTS_DIR;
let testId = "";
let codeA = "";

async function token(request: APIRequestContext, username: string, password: string) {
  const r = await request.post("/api/v1/auth/login", { data: { username, password } });
  expect(r.status()).toBe(200);
  return { Authorization: `Bearer ${(await r.json()).access_token as string}` };
}

test.beforeAll(async ({ request }) => {
  test.setTimeout(180_000);
  let coachAId = "";
  let coachBId = "";
  await withDb(async (c) => {
    const physics = (await c.query<{ id: string }>(`SELECT id FROM "Discipline" WHERE code = 'PHYSICS'`)).rows[0].id;
    await c.query(
      `INSERT INTO "ProgrammeMembership" (id, "userId", "disciplineId", source, "isActive") VALUES (gen_random_uuid()::text, $1, $2, 'MANUAL', true)
       ON CONFLICT ("userId", "disciplineId") DO UPDATE SET "isActive" = true, "endedAt" = NULL`, [await idOf(c, "e2e.head"), physics]);
    const school = await createSchool(c, `E2E Bulk School ${run}`);
    await createStudent(c, studentA, `Aline${run}`, school, "VERIFIED");
    await createStudent(c, studentB, `Eric${run}`, school, "VERIFIED");
    coachAId = await idOf(c, "e2e.coach");
    coachBId = (await c.query<{ id: string }>(
      `INSERT INTO "User" (id, username, "firstName", "lastName", email, role, "passwordHash", "activatedAt", "isApproved", "updatedAt")
       VALUES (gen_random_uuid()::text, $1, 'Grace', 'E2E', $2, 'MENTOR', $3, now(), true, now()) RETURNING id`,
      [coachB, `${coachB}@e2e.local`, hashSync(PASSWORD, 4)])).rows[0].id;
  });
  const admin = await token(request, "admin", process.env.E2E_ADMIN_PASSWORD ?? "E2e-Admin-2026!");
  const head = await token(request, "e2e.head", PASSWORD);
  const physics = (await (await request.get("/api/v1/admin/tests/subjects", { headers: admin })).json()).find((s: { code: string }) => s.code === "PHYSICS").id;
  for (const coachId of [coachAId, coachBId]) expect([201, 409]).toContain((await request.post("/api/v1/admin/test-markers", { headers: admin, data: { coachId, subjectId: physics } })).status());
  const created = await request.post("/api/v1/admin/tests", { headers: admin, data: {
    title, subjectId: physics, division: "ALL", answerFormat: "BOTH", maxMarks: 20,
    opensAt: new Date(Date.now() - 3_600_000).toISOString(), closesAt: new Date(Date.now() + 3_600_000).toISOString(),
    questions: [{ prompt: "State Newton's second law.", maxMarks: 5 }, { prompt: "Find the force.", maxMarks: 15 }],
  } });
  expect(created.status()).toBe(201);
  testId = (await created.json()).id;
  expect((await request.post(`/api/v1/admin/tests/${testId}/publish`, { headers: admin })).status()).toBe(200);
  for (const s of [studentA, studentB]) {
    const h = await token(request, s, PASSWORD);
    expect((await request.post(`/api/v1/me/tests/${testId}/submission`, { headers: h, data: { clientKey: crypto.randomUUID(), typedAnswer: "F = ma; 6 N" } })).status()).toBe(201);
  }
  await withDb(async (c) => {
    await c.query(`UPDATE "Test" SET "closesAt" = (clock_timestamp() AT TIME ZONE 'UTC') - interval '1 second', "opensAt" = (clock_timestamp() AT TIME ZONE 'UTC') - interval '2 hours' WHERE id = $1`, [testId]);
    codeA = (await c.query(`SELECT s."publicCode" FROM "TestSubmission" s JOIN "User" u ON u.id = s."studentId" WHERE s."testId" = $1 AND u.username = $2`, [testId, studentA])).rows[0].publicCode;
  });
  const QM = `/api/v1/admin/tests/${testId}/question-marking`;
  expect((await request.patch(`${QM}/mode`, { headers: head, data: { mode: "QUESTION" } })).status()).toBe(200);
  const qids = await withDb(async (c) => (await c.query(`SELECT id FROM "TestQuestion" WHERE "testId" = $1 ORDER BY "order"`, [testId])).rows.map((r) => r.id as string));
  for (const q of qids) expect((await request.put(`${QM}/questions/${q}/markers`, { headers: head, data: { add: [coachAId, coachBId] } })).status()).toBe(200);
  expect((await request.post(`${QM}/tasks/generate`, { headers: head, data: {} })).status()).toBe(200);
  // Paper A: both questions marked and submitted (coach A Q1, coach B Q2). Paper B: nothing marked.
  const ca = await token(request, "e2e.coach", PASSWORD);
  const cb = await token(request, coachB, PASSWORD);
  for (const [h, ref, marks] of [[ca, "q1", 4], [cb, "q2", 12]] as const) {
    expect((await request.post(`/api/v1/marking/tasks/${codeA}/${ref}/claim`, { headers: h, data: {} })).status()).toBe(200);
    expect((await request.post(`/api/v1/marking/tasks/${codeA}/${ref}/submit`, { headers: h, data: { marks } })).status()).toBe(200);
  }
});

test("Head Coach: tick the questions awaiting review, Approve selected, confirm — each approved, the paper approved", async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1440, height: 1000 });
  await signIn(page, "headCoach");
  await page.goto(`/mentor/tests/${testId}?tab=question-marking`);
  const tasks = page.getByTestId("qm-tasks");
  await expect(tasks.getByTestId(`qm-task-${codeA}-q1`)).toBeVisible({ timeout: 30_000 });
  await expect(tasks.getByTestId("qm-approve-selected")).toBeDisabled();
  await tasks.getByTestId("qm-select-all").check();
  await expect(tasks.getByTestId("qm-bulk-count")).toHaveText("2 selected");
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/1-ticked.png` });
  await tasks.getByTestId("qm-approve-selected").click();
  await expect(page.getByRole("dialog")).toContainText("Approve 2 marked question(s)?");
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/2-confirm.png` });
  await page.getByRole("dialog").getByRole("button", { name: "Approve" }).click();
  await expect(page.getByText("Approved 2 question(s).")).toBeVisible();
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/3-done.png` });
  // Paper B was never marked: nothing of it can be ticked (filter: all statuses).
  await tasks.getByTestId("qm-status-filter").selectOption("");
  await expect(tasks.locator('[data-testid^="qm-select-"]').filter({ hasNot: page.locator('[data-testid="qm-select-all"]') })).toHaveCount(0);
  await withDb(async (c) => {
    const d = (await c.query(`SELECT d.source::text AS source FROM "TestQuestionDecision" d JOIN "TestQuestionTask" t ON t.id = d."taskId" JOIN "TestSubmission" s ON s.id = t."submissionId" WHERE s."publicCode" = $1 AND d."supersededAt" IS NULL`, [codeA])).rows;
    expect(d.map((x) => x.source)).toEqual(["APPROVED_AS_MARKED", "APPROVED_AS_MARKED"]);
    expect((await c.query(`SELECT status::text AS s FROM "TestSubmission" WHERE "publicCode" = $1`, [codeA])).rows[0].s).toBe("APPROVED");
    const audits = (await c.query(`SELECT count(*)::int AS n FROM "AuditLog" a JOIN "TestQuestionTask" t ON t.id = a."entityId" JOIN "TestSubmission" s ON s.id = t."submissionId" WHERE a.action = 'TEST_QUESTION_APPROVED' AND s."publicCode" = $1`, [codeA])).rows[0].n;
    expect(audits).toBe(2);
  });
});
