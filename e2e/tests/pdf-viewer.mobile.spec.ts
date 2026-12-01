/**
 * PDFs on a phone (Pixel 7; owner report 2026-12-01: "This content is blocked" on Android). Phones have no PDF viewer
 * inside a page, so the app draws PDFs itself (pdf.js): the coach's "whole answer paper" when the student uploaded a
 * PDF, and the document viewer (a test's question paper). Each check proves real pixels were drawn (a black box in
 * the fixture), not an empty frame. Backend with QUESTION_MARKING_ENABLED=true. Fixtures synthetic, unique per run.
 */
import { expect, test, type APIRequestContext, type Locator } from "@playwright/test";
import { PASSWORD } from "../support/accounts";
import { createSchool, createStudent, idOf, withDb } from "../support/db";
import { signIn } from "../support/session";

const run = Date.now().toString(36);
const student = `e2e.pdfm.${run}`;
let testId = "";
let code = "";

/** A valid one-page PDF (correct xref offsets) with a black box in the middle. */
function pdfWithBox(): Buffer {
  const content = "0 0 0 rg 60 80 180 120 re f";
  const objs = [
    "<</Type/Catalog/Pages 2 0 R>>",
    "<</Type/Pages/Kids[3 0 R]/Count 1>>",
    "<</Type/Page/Parent 2 0 R/MediaBox[0 0 300 280]/Contents 4 0 R/Resources<<>>>>",
    `<</Length ${content.length}>>stream\n${content}\nendstream`,
  ];
  let out = "%PDF-1.4\n";
  const offsets: number[] = [];
  objs.forEach((o, i) => { offsets.push(out.length); out += `${i + 1} 0 obj\n${o}\nendobj\n`; });
  const xref = out.length;
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${offsets.map((o) => `${String(o).padStart(10, "0")} 00000 n \n`).join("")}`;
  out += `trailer\n<</Size ${objs.length + 1}/Root 1 0 R>>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(out, "latin1");
}

async function token(request: APIRequestContext, username: string, password: string) {
  const r = await request.post("/api/v1/auth/login", { data: { username, password } });
  expect(r.status()).toBe(200);
  return (await r.json()).access_token as string;
}

/** The PDF finished drawing, a page canvas is on screen, it fits the phone, and it holds dark pixels (the box). */
async function expectDrawn(viewer: Locator, testId: string) {
  await expect(viewer).toHaveAttribute("data-status", "ready", { timeout: 30_000 });
  const canvas = viewer.getByTestId(`${testId}-page`).first();
  await expect(canvas).toBeVisible();
  const dark = await canvas.evaluate((c: HTMLCanvasElement) => {
    const d = c.getContext("2d")!.getImageData(0, 0, c.width, c.height).data;
    let n = 0;
    for (let i = 0; i < d.length; i += 4) if (d[i] < 60 && d[i + 1] < 60 && d[i + 2] < 60 && d[i + 3] > 200) n++;
    return n;
  });
  expect(dark).toBeGreaterThan(1000);
  const overflow = await viewer.page().evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(1);
}

test.beforeAll(async ({ request }) => {
  test.setTimeout(180_000);
  let coachId = "";
  await withDb(async (c) => {
    const school = await createSchool(c, `E2E PDF Phone School ${run}`);
    await createStudent(c, student, `Pdf${run}`, school, "VERIFIED");
    coachId = await idOf(c, "e2e.coach");
  });
  const auth = { Authorization: `Bearer ${await token(request, "admin", process.env.E2E_ADMIN_PASSWORD ?? "E2e-Admin-2026!")}` };
  const physics = (await (await request.get("/api/v1/admin/tests/subjects", { headers: auth })).json()).find((s: { code: string }) => s.code === "PHYSICS").id;
  expect([201, 409]).toContain((await request.post("/api/v1/admin/test-markers", { headers: auth, data: { coachId, subjectId: physics } })).status());
  const created = await request.post("/api/v1/admin/tests", {
    headers: auth,
    data: {
      title: `E2E PDF phone ${run}`, subjectId: physics, division: "ALL", answerFormat: "BOTH", maxMarks: 10,
      opensAt: new Date(Date.now() - 3_600_000).toISOString(), closesAt: new Date(Date.now() + 3_600_000).toISOString(),
      questions: [{ prompt: "Define velocity.", maxMarks: 10 }],
    },
  });
  expect(created.status()).toBe(201);
  testId = (await created.json()).id;
  expect((await request.put(`/api/v1/admin/tests/${testId}/files/paper`, { headers: auth, multipart: { file: { name: "Question paper.pdf", mimeType: "application/pdf", buffer: pdfWithBox() } } })).status()).toBe(200);
  expect((await request.post(`/api/v1/admin/tests/${testId}/publish`, { headers: auth })).status()).toBe(200);
  const s = { Authorization: `Bearer ${await token(request, student, PASSWORD)}` };
  const key = crypto.randomUUID();
  const up = await request.post(`/api/v1/me/tests/${testId}/uploads/${key}/pages/1`, { headers: s, multipart: { file: { name: "answer.pdf", mimeType: "application/pdf", buffer: pdfWithBox() } } });
  expect([200, 201], await up.text()).toContain(up.status());
  const sub = await request.post(`/api/v1/me/tests/${testId}/submission`, { headers: s, data: { clientKey: key, pageCount: 1 } });
  expect(sub.status(), await sub.text()).toBe(201);
  await withDb((c) => c.query(`UPDATE "Test" SET "closesAt" = (clock_timestamp() AT TIME ZONE 'UTC') - interval '1 second', "opensAt" = (clock_timestamp() AT TIME ZONE 'UTC') - interval '2 hours' WHERE id = $1`, [testId]));
  const q = `/api/v1/admin/tests/${testId}/question-marking`;
  expect((await request.patch(`${q}/mode`, { headers: auth, data: { mode: "QUESTION" } })).status()).toBe(200);
  const markers = await (await request.get(`${q}/markers`, { headers: auth })).json();
  for (const question of markers.questions) {
    expect((await request.put(`${q}/questions/${question.id}/markers`, { headers: auth, data: { add: [coachId] } })).status()).toBe(200);
  }
  expect((await request.post(`${q}/tasks/generate`, { headers: auth })).status()).toBe(200);
  code = (await withDb((c) => c.query(`SELECT "publicCode" FROM "TestSubmission" WHERE "testId" = $1`, [testId]))).rows[0].publicCode;
});

test("a coach on a phone sees the student's PDF answer paper drawn (not \"This content is blocked\")", async ({ page, request }) => {
  test.setTimeout(120_000);
  const blocked: string[] = [];
  page.on("console", (m) => { if (/Content Security Policy|Refused to/i.test(m.text())) blocked.push(m.text()); });
  // Take the question through the API (a coach holds at most a few at a time: give back any left by earlier runs).
  const coach = { Authorization: `Bearer ${await token(request, "e2e.coach", PASSWORD)}` };
  const held = (await withDb((c) => c.query(
    `SELECT s."publicCode" AS code, q."order" AS n FROM "TestQuestionTask" t JOIN "TestSubmission" s ON s.id = t."submissionId" JOIN "TestQuestion" q ON q.id = t."questionId"
       JOIN "User" u ON u.id = t."holderId" WHERE u.username = 'e2e.coach' AND t.status = 'IN_PROGRESS'`))).rows as Array<{ code: string; n: number }>;
  for (const h of held) await request.post(`/api/v1/marking/tasks/${h.code}/q${h.n}/release`, { headers: coach });
  const claim = await request.post(`/api/v1/marking/tasks/${code}/q1/claim`, { headers: coach });
  expect([200, 201], await claim.text()).toContain(claim.status());
  await signIn(page, "coach");
  await page.goto(`/mentor/marking/q/${code}/q1`);
  await expect(page.getByText("The whole answer paper")).toBeVisible();
  await expect(page.locator("iframe")).toHaveCount(0);
  await expectDrawn(page.getByTestId("page-pdf"), "page-pdf");
  // Zoom and rotate apply to PDFs too.
  await page.getByRole("button", { name: "Rotate the page" }).click();
  await expectDrawn(page.getByTestId("page-pdf"), "page-pdf");
  expect(blocked).toEqual([]);
  await request.post(`/api/v1/marking/tasks/${code}/q1/release`, { headers: coach });
});

test("an Administrator on a phone opens a PDF question paper in the document viewer", async ({ page }) => {
  test.setTimeout(120_000);
  const blocked: string[] = [];
  page.on("console", (m) => { if (/Content Security Policy|Refused to/i.test(m.text())) blocked.push(m.text()); });
  await signIn(page, "admin");
  await page.goto(`/admin/tests/${testId}`);
  await page.getByTestId("tab-files").click();
  await page.getByTestId("file-open").first().click();
  const viewer = page.getByTestId("document-viewer");
  await expectDrawn(viewer.getByTestId("document-viewer-pdf"), "document-viewer-pdf");
  await expect(viewer.locator("iframe")).toHaveCount(0);
  expect(blocked).toEqual([]);
});
