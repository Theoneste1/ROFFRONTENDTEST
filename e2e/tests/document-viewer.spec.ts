/**
 * Documents open inside the LMS by default (owner 2026-11-29), in a real browser against the real backend:
 *  - an Administrator opens a test's question paper (PDF) and marking guide (image) in the viewer over the page; closing
 *    returns to the same tab of the same test; Download still saves the file;
 *  - a student opens a Word (.docx) course resource as text inside the LMS, and a PowerPoint resource says why it is
 *    downloaded instead;
 *  - files keep coming through the signed-in API (no storage URL on the page).
 * Synthetic fixtures, unique per run.
 */
import JSZip from "jszip";
import { expect, test, type APIRequestContext } from "@playwright/test";
import { createSchool, withDb } from "../support/db";
import { signIn } from "../support/session";

const run = Date.now().toString(36);
const SHOTS = process.env.VIEWER_SHOTS_DIR;
const PDF = Buffer.from("%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj 2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj 3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 300 200]>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF\n");
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==", "base64");
let testId = "";
const docTitle = `E2E Word notes ${run}`;
const pptTitle = `E2E Slides ${run}`;

async function docx(text: string): Promise<Buffer> {
  const z = new JSZip();
  z.file("[Content_Types].xml", '<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>');
  z.file("_rels/.rels", '<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>');
  z.file("word/document.xml", `<?xml version="1.0" encoding="UTF-8"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>${text}</w:t></w:r></w:p></w:body></w:document>`);
  return z.generateAsync({ type: "nodebuffer" });
}

async function pptx(): Promise<Buffer> {
  const z = new JSZip();
  z.file("[Content_Types].xml", '<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/ppt/presentation.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml"/></Types>');
  z.file("_rels/.rels", '<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="ppt/presentation.xml"/></Relationships>');
  z.file("ppt/presentation.xml", '<?xml version="1.0" encoding="UTF-8"?><p:presentation xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"/>');
  return z.generateAsync({ type: "nodebuffer" });
}

async function auth(request: APIRequestContext) {
  const r = await request.post("/api/v1/auth/login", { data: { username: "admin", password: process.env.E2E_ADMIN_PASSWORD ?? "E2e-Admin-2026!" } });
  expect(r.status()).toBe(200);
  return { Authorization: `Bearer ${(await r.json()).access_token as string}` };
}

test.beforeAll(async ({ request }) => {
  test.setTimeout(120_000);
  const admin = await auth(request);
  const subjects = await (await request.get("/api/v1/admin/tests/subjects", { headers: admin })).json();
  const created = await request.post("/api/v1/admin/tests", { headers: admin, data: {
    title: `E2E Viewer ${run}`, subjectId: subjects.find((s: { code: string }) => s.code === "MATHEMATICS").id, division: "ALL", answerFormat: "BOTH", maxMarks: 10,
    opensAt: new Date(Date.now() + 3_600_000).toISOString(), closesAt: new Date(Date.now() + 7_200_000).toISOString(), questions: [{ prompt: "Q1", maxMarks: 10 }],
  } });
  expect(created.status()).toBe(201);
  testId = (await created.json()).id;
  expect((await request.put(`/api/v1/admin/tests/${testId}/files/paper`, { headers: admin, multipart: { file: { name: "Question paper.pdf", mimeType: "application/pdf", buffer: PDF } } })).status()).toBe(200);
  expect((await request.put(`/api/v1/admin/tests/${testId}/files/marking-guide`, { headers: admin, multipart: { file: { name: "Marking guide.png", mimeType: "image/png", buffer: PNG } } })).status()).toBe(200);
  // Course resources for the student's level: a Word document and a PowerPoint.
  const { courseId, divisionId } = await withDb(async (c) => {
    await createSchool(c, `E2E Viewer School ${run}`);
    const st = (await c.query(`SELECT "divisionId" FROM "User" WHERE username = 'e2e.student'`)).rows[0];
    const course = (await c.query(`SELECT id FROM "Course" WHERE status = 'PUBLISHED' ORDER BY "sortOrder" LIMIT 1`)).rows[0];
    return { courseId: course.id as string, divisionId: st.divisionId as string };
  });
  for (const [title, name, mimeType, buffer] of [
    [docTitle, `Notes-${run}.docx`, "application/vnd.openxmlformats-officedocument.wordprocessingml.document", await docx(`Viewer check ${run}: Newton's second law.`)],
    [pptTitle, `Slides-${run}.pptx`, "application/vnd.openxmlformats-officedocument.presentationml.presentation", await pptx()],
  ] as const) {
    const r = await request.post(`/api/v1/courses/${courseId}/resources`, { headers: admin, multipart: { divisionId, type: "NOTE", title, file: { name, mimeType, buffer } } });
    expect([200, 201], await r.text()).toContain(r.status());
    const resourceId = (await r.json()).id as string;
    expect((await request.patch(`/api/v1/courses/${courseId}/resources/${resourceId}/publish`, { headers: admin })).status()).toBe(200);
  }
});

test("Administrator: the paper (PDF) and the guide (image) open inside the page; closing returns to the same place; Download still saves", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await signIn(page, "admin");
  await page.goto(`/admin/tests/${testId}`);
  await page.getByTestId("tab-files").click();
  const at = page.url();
  await page.getByTestId("file-open").nth(0).click();
  const viewer = page.getByTestId("document-viewer");
  await expect(viewer.getByTestId("document-viewer-pdf")).toBeVisible({ timeout: 30_000 });
  // Drawn by the app (pdf.js) so it shows on phones too: at least one page canvas with pixels.
  await expect(viewer.getByTestId("document-viewer-pdf")).toHaveAttribute("data-status", "ready", { timeout: 30_000 });
  await expect(viewer.getByTestId("document-viewer-pdf-page").first()).toBeVisible();
  expect(page.context().pages()).toHaveLength(1);                        // no new tab
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/1-pdf-in-lms.png` });
  await viewer.getByTestId("document-viewer-close").click();
  await expect(viewer).toHaveCount(0);
  expect(page.url()).toBe(at);
  await expect(page.getByTestId("tab-files")).toHaveAttribute("aria-selected", "true");
  await page.getByTestId("file-open").nth(1).click();
  await expect(page.getByTestId("document-viewer-image")).toBeVisible();
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByTestId("document-viewer-download").click()]);
  expect(download.suggestedFilename()).toMatch(/\.png$/);
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("document-viewer")).toHaveCount(0);
  const html = await page.content();
  expect(html).not.toMatch(/r2\.cloudflarestorage|X-Amz-Signature|amazonaws\.com/);
});

test("Student: a Word resource shows as text inside the LMS; a PowerPoint says why it is downloaded instead", async ({ page }) => {
  await signIn(page, "student");
  await page.goto("/student/resources");
  await expect(page.getByText(docTitle)).toBeVisible({ timeout: 30_000 });
  await page.getByRole("button", { name: `Open Notes-${run}.docx` }).click();
  await expect(page.getByTestId("document-viewer-docx")).toContainText(`Viewer check ${run}: Newton's second law.`, { timeout: 30_000 });
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/2-docx-in-lms.png` });
  await page.getByTestId("document-viewer-close").click();
  await page.getByRole("button", { name: `Open Slides-${run}.pptx` }).click();
  await expect(page.getByTestId("document-viewer-download-only")).toContainText("PowerPoint presentations cannot be shown inside the LMS");
  await page.getByTestId("document-viewer-close").click();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("button", { name: `Open Notes-${run}.docx` }).click();
  await expect(page.getByTestId("document-viewer-docx")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/3-phone.png` });
});
