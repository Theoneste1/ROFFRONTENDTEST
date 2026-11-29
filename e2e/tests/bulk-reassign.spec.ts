/**
 * Reassign many answers at once (owner 2026-11-28), in a real browser against the real backend: an Administrator finds
 * the answers submitted under the wrong subject, ticks them, presses Reassign selected, chooses the correct subject and
 * test, gives the reason, presses Check (nothing changes: what would move and what cannot, with the reason), then Move.
 * The answers move (same rows; correction rows and audit), the one that cannot (a duplicate) stays. Synthetic fixtures.
 */
import { expect, test, type APIRequestContext } from "@playwright/test";
import { PASSWORD } from "../support/accounts";
import { createSchool, createStudent, withDb } from "../support/db";
import { signIn } from "../support/session";

const run = Date.now().toString(36);
const fromTitle = `E2E Bulk Physics ${run}`;
const toTitle = `E2E Bulk Mathematics ${run}`;
const students = [`e2e.br.a.${run}`, `e2e.br.b.${run}`, `e2e.br.c.${run}`];
const SHOTS = process.env.BULK_SHOTS_DIR;
let fromId = "";
let toId = "";

async function auth(request: APIRequestContext, username: string, password: string) {
  const r = await request.post("/api/v1/auth/login", { data: { username, password } });
  expect(r.status()).toBe(200);
  return { Authorization: `Bearer ${(await r.json()).access_token as string}` };
}

test.beforeAll(async ({ request }) => {
  await withDb(async (c) => {
    const school = await createSchool(c, `E2E Bulk Reassign School ${run}`);
    for (const [i, u] of students.entries()) await createStudent(c, u, `Learner${i}${run}`, school, "VERIFIED");
  });
  const admin = await auth(request, "admin", process.env.E2E_ADMIN_PASSWORD ?? "E2e-Admin-2026!");
  const subjects = await (await request.get("/api/v1/admin/tests/subjects", { headers: admin })).json();
  const make = async (title: string, code: string) => {
    const r = await request.post("/api/v1/admin/tests", { headers: admin, data: {
      title, subjectId: subjects.find((s: { code: string }) => s.code === code).id, division: "ALL", answerFormat: "BOTH", maxMarks: 10,
      opensAt: new Date(Date.now() - 3_600_000).toISOString(), closesAt: new Date(Date.now() + 3_600_000).toISOString(), questions: [{ prompt: "Q1", maxMarks: 10 }],
    } });
    expect(r.status()).toBe(201);
    const id = (await r.json()).id as string;
    expect((await request.post(`/api/v1/admin/tests/${id}/publish`, { headers: admin })).status()).toBe(200);
    return id;
  };
  fromId = await make(fromTitle, "PHYSICS");
  toId = await make(toTitle, "MATHEMATICS");
  for (const u of students) {
    const h = await auth(request, u, PASSWORD);
    expect((await request.post(`/api/v1/me/tests/${fromId}/submission`, { headers: h, data: { clientKey: crypto.randomUUID(), typedAnswer: "My answer" } })).status()).toBe(201);
  }
  // The third student already answered the Mathematics test: their Physics answer cannot move there.
  const h3 = await auth(request, students[2], PASSWORD);
  expect((await request.post(`/api/v1/me/tests/${toId}/submission`, { headers: h3, data: { clientKey: crypto.randomUUID(), typedAnswer: "Other answer" } })).status()).toBe(201);
});

test("Administrator: tick the answers, Reassign selected, Check (nothing changes), Move — two move, the duplicate stays", async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1440, height: 1000 });
  await signIn(page, "admin");
  await page.goto("/admin/tests/submissions");
  await page.getByTestId("find-submission-search").fill(fromTitle);
  const rows = page.getByTestId("find-submission-rows");
  await expect(rows.locator("tr")).toHaveCount(3, { timeout: 30_000 });
  await page.getByTestId("find-select-page").check();
  await expect(page.getByTestId("bulk-reassign-count")).toHaveText("3 answer(s) selected");
  await page.getByTestId("bulk-reassign-open").click();
  const form = page.getByTestId("bulk-reassign-form");
  await form.getByTestId("bulk-reassign-subject").selectOption({ label: "Mathematics" });
  await form.getByTestId("bulk-reassign-test").selectOption({ label: toTitle });
  await form.getByTestId("bulk-reassign-reason").fill("Submitted under Physics by mistake");
  await form.getByTestId("bulk-reassign-submit").click();
  await expect(form.getByTestId("bulk-reassign-summary")).toHaveText("2 of 3 answer(s) can move. 1 cannot (see why below). Nothing has changed yet.");
  await expect(form.getByTestId("bulk-reassign-skipped")).toContainText("already has an answer");
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/4-bulk-reassign-check.png` });
  expect(await withDb(async (c) => (await c.query(`SELECT count(*)::int AS n FROM "TestSubmission" WHERE "testId" = $1`, [fromId])).rows[0].n)).toBe(3);
  await expect(form.getByTestId("bulk-reassign-submit")).toHaveText("Move 2 answer(s)");
  await form.getByTestId("bulk-reassign-submit").click();
  await expect(page.getByTestId("reassign-success")).toContainText("2 answer(s) were reassigned. 1 could not move");
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/5-bulk-reassign-done.png` });
  await withDb(async (c) => {
    expect((await c.query(`SELECT count(*)::int AS n FROM "TestSubmission" WHERE "testId" = $1`, [fromId])).rows[0].n).toBe(1);
    expect((await c.query(`SELECT count(*)::int AS n FROM "TestSubmissionCorrection" WHERE "toTestId" = $1`, [toId])).rows[0].n).toBe(2);
  });
});
