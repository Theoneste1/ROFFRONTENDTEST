/**
 * Moving answers whose questions were only prepared for marking (owner 2026-11-29), in a real browser against the real
 * backend: a test marked by question, the Head Coach prepared its questions, no coach took one. The single Reassign
 * dialog says the prepared questions will be removed; Reassign selected moves both answers; their prepared questions are
 * removed. Synthetic fixtures, unique per run.
 */
import { expect, test, type APIRequestContext } from "@playwright/test";
import { PASSWORD } from "../support/accounts";
import { createSchool, createStudent, idOf, withDb } from "../support/db";
import { signIn } from "../support/session";

const run = Date.now().toString(36);
const fromTitle = `E2E Prepared Middle ${run}`;
const toTitle = `E2E Prepared Junior ${run}`;
const students = [`e2e.mp.a.${run}`, `e2e.mp.b.${run}`];
const SHOTS = process.env.BULK_SHOTS_DIR;
let fromId = "";

async function auth(request: APIRequestContext, username: string, password: string) {
  const r = await request.post("/api/v1/auth/login", { data: { username, password } });
  expect(r.status()).toBe(200);
  return { Authorization: `Bearer ${(await r.json()).access_token as string}` };
}

test.beforeAll(async ({ request }) => {
  test.setTimeout(180_000);
  let coachId = "";
  await withDb(async (c) => {
    const maths = (await c.query<{ id: string }>(`SELECT id FROM "Discipline" WHERE code = 'MATHEMATICS'`)).rows[0].id;
    await c.query(
      `INSERT INTO "ProgrammeMembership" (id, "userId", "disciplineId", source, "isActive") VALUES (gen_random_uuid()::text, $1, $2, 'MANUAL', true)
       ON CONFLICT ("userId", "disciplineId") DO UPDATE SET "isActive" = true, "endedAt" = NULL`, [await idOf(c, "e2e.head"), maths]);
    const school = await createSchool(c, `E2E Prepared School ${run}`);
    for (const [i, u] of students.entries()) await createStudent(c, u, `Learner${i}${run}`, school, "VERIFIED");
    coachId = await idOf(c, "e2e.coach");
  });
  const admin = await auth(request, "admin", process.env.E2E_ADMIN_PASSWORD ?? "E2e-Admin-2026!");
  const head = await auth(request, "e2e.head", PASSWORD);
  const maths = (await (await request.get("/api/v1/admin/tests/subjects", { headers: admin })).json()).find((s: { code: string }) => s.code === "MATHEMATICS").id;
  expect([201, 409]).toContain((await request.post("/api/v1/admin/test-markers", { headers: admin, data: { coachId, subjectId: maths } })).status());
  const make = async (title: string) => {
    const r = await request.post("/api/v1/admin/tests", { headers: admin, data: {
      title, subjectId: maths, division: "ALL", answerFormat: "BOTH", maxMarks: 20,
      opensAt: new Date(Date.now() - 3_600_000).toISOString(), closesAt: new Date(Date.now() + 3_600_000).toISOString(),
      questions: [{ prompt: "Q1", maxMarks: 10 }, { prompt: "Q2", maxMarks: 10 }],
    } });
    expect(r.status()).toBe(201);
    const id = (await r.json()).id as string;
    expect((await request.post(`/api/v1/admin/tests/${id}/publish`, { headers: admin })).status()).toBe(200);
    return id;
  };
  fromId = await make(fromTitle);
  await make(toTitle);
  for (const u of students) {
    const h = await auth(request, u, PASSWORD);
    expect((await request.post(`/api/v1/me/tests/${fromId}/submission`, { headers: h, data: { clientKey: crypto.randomUUID(), typedAnswer: "My answer" } })).status()).toBe(201);
  }
  await withDb((c) => c.query(`UPDATE "Test" SET "closesAt" = (clock_timestamp() AT TIME ZONE 'UTC') - interval '1 second', "opensAt" = (clock_timestamp() AT TIME ZONE 'UTC') - interval '2 hours' WHERE id = $1`, [fromId]));
  const QM = `/api/v1/admin/tests/${fromId}/question-marking`;
  expect((await request.patch(`${QM}/mode`, { headers: head, data: { mode: "QUESTION" } })).status()).toBe(200);
  const qids = await withDb(async (c) => (await c.query(`SELECT id FROM "TestQuestion" WHERE "testId" = $1 ORDER BY "order"`, [fromId])).rows.map((r) => r.id as string));
  for (const q of qids) expect((await request.put(`${QM}/questions/${q}/markers`, { headers: head, data: { add: [coachId] } })).status()).toBe(200);
  expect((await request.post(`${QM}/tasks/generate`, { headers: head, data: {} })).status()).toBe(200);
});

test("Administrator: prepared but untaken questions do not block the move; the dialogs say they are removed", async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1440, height: 1000 });
  await signIn(page, "admin");
  await page.goto("/admin/tests/submissions");
  await page.getByTestId("find-submission-search").fill(fromTitle);
  await expect(page.getByTestId("find-submission-rows").locator("tr")).toHaveCount(2, { timeout: 30_000 });
  await page.getByTestId("reassign-open").first().click();
  await expect(page.getByTestId("reassign-prepared-note")).toContainText("2 question(s) were prepared for coaches, but no coach has taken one");
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/6-prepared-note.png` });
  await page.keyboard.press("Escape");
  await page.getByTestId("find-select-page").check();
  await page.getByTestId("bulk-reassign-open").click();
  const form = page.getByTestId("bulk-reassign-form");
  await form.getByTestId("bulk-reassign-subject").selectOption({ label: "Mathematics" });
  await form.getByTestId("bulk-reassign-test").selectOption({ label: toTitle });
  await form.getByTestId("bulk-reassign-reason").fill("Submitted in Middle Mathematics by mistake");
  await form.getByTestId("bulk-reassign-submit").click();
  await expect(form.getByTestId("bulk-reassign-summary")).toHaveText("2 of 2 answer(s) can move. Nothing has changed yet.");
  await expect(form.getByTestId("bulk-reassign-check")).toContainText("Its 2 prepared question(s) are removed");
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/7-prepared-bulk-check.png` });
  await form.getByTestId("bulk-reassign-submit").click();
  await expect(page.getByTestId("reassign-success")).toContainText("2 answer(s) were reassigned.");
  await withDb(async (c) => {
    expect((await c.query(`SELECT count(*)::int AS n FROM "TestSubmission" WHERE "testId" = $1`, [fromId])).rows[0].n).toBe(0);
    expect((await c.query(`SELECT count(*)::int AS n FROM "TestQuestionTask" t JOIN "TestSubmission" s ON s.id = t."submissionId" JOIN "User" u ON u.id = s."studentId" WHERE u.username = ANY($1)`, [students])).rows[0].n).toBe(0);
  });
});
