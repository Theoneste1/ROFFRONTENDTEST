/**
 * Submission reports (owner 2026-11-28), in a real browser against the real backend and PostgreSQL:
 *  1. An Administrator opens "Submission report" from Find a submission: the builder starts with the test-submissions
 *     source and the correction columns; saved, the report lists the corrected answer with its original test, subject,
 *     level and reason, and a Summary (by status, subject, level, school, corrected).
 *  2. CSV, Excel and PDF downloads (file names and content types).
 *  3. Sharing: the blind-marking note, no Coach or Student role; school A's teachers get View only until a date.
 *  4. School A's teacher opens it from their Reports page: only school A's students, no downloads (a note says so);
 *     school B's teacher does not see it.
 *  5. The Administrator revokes the grant (kept as history, with an expired one): the teacher gets "Report not found";
 *     the access log lists the teacher's view and the Administrator's downloads.
 * Fixtures: e2e/support/submission-reports.ts (synthetic, unique per run). Screenshots when REPORT_SHOTS_DIR is set.
 */
import { expect, test, type Page } from "@playwright/test";
import { PASSWORD } from "../support/accounts";
import { withDb } from "../support/db";
import { signIn, signInWith } from "../support/session";
import { kigaliDatePlus, submissionReportFixture, type SubmissionReportFixture } from "../support/submission-reports";

const SHOTS = process.env.REPORT_SHOTS_DIR;
async function shot(page: Page, name: string) {
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: true });
}

let f: SubmissionReportFixture;
let reportName: string;
let reportId: string;

test.beforeAll(async ({ request }) => {
  test.setTimeout(240_000);
  f = await submissionReportFixture(request, "d");
  reportName = `E2E Submission report ${f.run}`;
});

test.describe.serial("Submission reports", () => {
  let admin: Page;
  test.beforeAll(async ({ browser }) => {
    admin = await (await browser.newContext({ viewport: { width: 1440, height: 1000 }, acceptDownloads: true })).newPage();
    await signIn(admin, "admin");
  });
  test.afterAll(async () => admin.context().close());

  test("Find a submission → Submission report: the builder starts with the submissions source and correction columns", async () => {
    await admin.goto("/admin/tests/submissions");
    await admin.getByTestId("submission-report-link").click();
    await admin.waitForURL(/\/admin\/custom-reports\/new\?source=SUBMISSIONS&preset=submissions/);
    await expect(admin.getByTestId("report-source-SUBMISSIONS")).toHaveAttribute("aria-checked", "true");
    const cols = admin.getByTestId("report-columns").locator("li");
    await expect(cols).toHaveCount(14);
    for (const label of ["Student name", "School", "Subject", "Level", "Test / round", "Submitted", "Status", "Corrected", "Original test", "Original subject", "Original level", "Correction reason", "Corrected by", "Corrected on"]) {
      await expect(admin.getByTestId("report-columns")).toContainText(label);
    }
    await expect(admin.getByTestId("filter-corrected-only")).toBeVisible();
    await expect(admin.getByTestId("report-name")).toHaveValue("Test submissions");
    // Only this run's answers (the database holds other specs' too): the test title contains the run tag.
    await admin.getByTestId("add-filter").click();
    const filter = admin.getByTestId("report-builder").locator("li").filter({ has: admin.getByLabel("Field") }).first();
    await filter.getByLabel("Field").selectOption("test");
    await filter.getByLabel("Condition").selectOption("contains");
    await filter.getByTestId("report-filter-text").fill(f.run);
    await admin.getByTestId("report-name").fill(reportName);
    await admin.getByTestId("report-preview").click();
    await expect(admin.getByTestId("report-table")).toContainText(f.students.a.first);
    await shot(admin, "1-builder-submissions-preset");
    await admin.getByTestId("report-save").click();
    await admin.waitForURL(/\/admin\/custom-reports\/[0-9a-f-]{36}$/);
    reportId = admin.url().split("/").pop()!;
  });

  test("the report lists the corrected answer with its original details, and a Summary", async () => {
    const table = admin.getByTestId("report-table");
    await expect(table).toContainText("2 rows");
    const row = table.locator("tbody tr").filter({ hasText: f.students.a.first });
    await expect(row).toContainText(f.tests.senior);
    await expect(row).toContainText(f.tests.junior);   // the original test
    await expect(row).toContainText("Mathematics");
    await expect(row).toContainText("Junior");          // the original level
    await expect(row).toContainText("Senior");
    await expect(row).toContainText(f.reason);
    await expect(table.locator("tbody tr").filter({ hasText: f.students.b.first })).toContainText(f.tests.junior);
    await admin.getByTestId("report-summary-toggle").click();   // hidden until asked for (owner 2026-12-26)
    const summary = admin.getByTestId("report-summary");
    await expect(summary).toBeVisible();
    await expect(admin.getByTestId("report-summary-total")).toHaveText("2");
    await expect(admin.getByTestId("report-summary-corrected")).toContainText("Yes");
    await expect(admin.getByTestId("report-summary-corrected")).toContainText("No");
    await expect(admin.getByTestId("report-summary-school")).toContainText(f.schools.a.name);
    await expect(admin.getByTestId("report-summary-level")).toContainText("Senior");
    await expect(admin.getByTestId("report-view-only")).toHaveCount(0);
    await shot(admin, "2-viewer-summary-downloads");
  });

  for (const [format, testId, type, ext] of [
    ["pdf", "export-pdf", "application/pdf", ".pdf"],
    ["xlsx", "export-xlsx", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", ".xlsx"],
    ["csv", "export-csv", "text/csv", ".csv"],
  ] as const) {
    test(`downloads ${format.toUpperCase()}`, async () => {
      const [response, download] = await Promise.all([
        admin.waitForResponse((r) => r.url().includes(`/reports/${reportId}/export`) && r.url().includes(`format=${format}`)),
        admin.waitForEvent("download"),
        admin.getByTestId(testId).click(),
      ]);
      expect(response.status()).toBe(200);
      expect(response.headers()["content-type"]).toContain(type);
      expect(download.suggestedFilename()).toMatch(new RegExp(`^e2e-submission-report-.*\\${ext}$`));
    });
  }

  test("sharing: blind-marking note, no Coach or Student role; school A's teachers get View only until a date", async ({ request }) => {
    await admin.getByTestId("share-report").click();
    await expect(admin.getByTestId("share-blind-note")).toContainText("never shared with students");
    const roles = await admin.getByTestId("share-role").locator("option").evaluateAll((os) => os.map((o) => (o as HTMLOptionElement).value));
    expect(roles).not.toContain("MENTOR");
    expect(roles).not.toContain("STUDENT");
    expect(roles).toContain("TEACHER");
    // The backend refuses it too, in plain words.
    const refused = await request.put(`/api/v1/reports/${reportId}/grants`, { headers: f.adminAuth, data: { grants: [{ role: "MENTOR", canView: true, canDownload: false, canEdit: false }] } });
    expect(refused.status()).toBe(400);
    expect((await refused.json()).code ?? (await refused.json()).error?.code).toBe("GRANTEE_NOT_ALLOWED");

    const until = kigaliDatePlus(30);
    await admin.getByTestId("share-access").selectOption("view");
    await admin.getByTestId("share-expiry").fill(until);
    await admin.getByTestId("share-school-search").fill(f.schools.a.name);
    await admin.getByTestId("share-school-result").filter({ hasText: f.schools.a.name }).click();
    const grant = admin.getByTestId("share-grant").filter({ hasText: `Teachers of ${f.schools.a.name}` });
    await expect(grant).toBeVisible();
    await expect(grant.getByTestId("grant-access")).toHaveValue("view");
    await expect(grant.getByTestId("grant-expiry")).toHaveValue(until);
    await admin.getByTestId("share-save").click();
    await expect(admin.getByTestId("share-save")).toHaveCount(0);
    const saved = () => withDb(async (c) => (await c.query(
      `SELECT "canView", "canDownload", "canEdit", to_char("expiresAt" AT TIME ZONE 'Africa/Kigali', 'YYYY-MM-DD') AS until
         FROM "CustomReportGrant" WHERE "reportId" = $1 AND grantee = $2 AND "revokedAt" IS NULL`, [reportId, `school:${f.schools.a.id}`],
    )).rows[0]);
    await expect.poll(saved, { timeout: 10_000 }).toEqual({ canView: true, canDownload: false, canEdit: false, until });
  });

  test("school A's teacher: only school A's students, no downloads", async ({ browser }) => {
    const page = await (await browser.newContext({ viewport: { width: 1440, height: 1000 } })).newPage();
    await signInWith(page, f.teachers.a, PASSWORD);
    await page.goto("/teacher/reports");
    await page.getByRole("link", { name: new RegExp(reportName) }).click();
    await expect(page.getByTestId("report-viewer")).toContainText(reportName);
    const table = page.getByTestId("report-table");
    await expect(table).toContainText(f.students.a.first);
    await expect(table).not.toContainText(f.students.b.first);
    await expect(table).toContainText("1 row");
    for (const id of ["export-csv", "export-xlsx", "export-pdf", "share-report"]) await expect(page.getByTestId(id)).toHaveCount(0);
    await expect(page.getByTestId("report-view-only")).toHaveText("You can view this report; downloading is not allowed.");
    await expect(page.getByTestId("report-summary-total")).toHaveText("1");
    await shot(page, "5-teacher-view-only");
    await page.context().close();
  });

  test("school B's teacher does not see the report", async ({ browser }) => {
    const page = await (await browser.newContext({ viewport: { width: 1440, height: 1000 } })).newPage();
    await signInWith(page, f.teachers.b, PASSWORD);
    await page.goto("/teacher/reports");
    await expect(page.getByRole("heading", { name: "Shared reports" })).toBeVisible();
    await expect(page.getByRole("link", { name: new RegExp(reportName) })).toHaveCount(0);
    await page.goto(`/teacher/reports/${reportId}`);
    await expect(page.getByText("Report not found")).toBeVisible();
    await page.context().close();
  });

  test("revoke: kept as history next to an expired grant; the access log lists the view and the downloads", async () => {
    // An expired grant (history), straight in the database: an end date cannot be chosen in the past.
    await withDb((c) => c.query(
      `INSERT INTO "CustomReportGrant" (id, "reportId", grantee, role, "canView", "canDownload", "canEdit", "expiresAt", "grantedById", "updatedAt")
       VALUES (gen_random_uuid()::text, $1, 'role:HEAD_COACH', 'HEAD_COACH', true, false, false, now() - interval '1 day', (SELECT id FROM "User" WHERE username = 'admin'), now())`, [reportId]));
    await admin.reload();
    await admin.getByTestId("share-report").click();
    const grant = admin.getByTestId("share-grant").filter({ hasText: `Teachers of ${f.schools.a.name}` });
    await expect(grant.getByTestId("grant-state")).toHaveText("Active");
    await expect(admin.getByTestId("share-history").getByTestId("share-grant-history").filter({ hasText: "All Head Coaches" }).getByTestId("grant-state")).toHaveText("Expired");
    await shot(admin, "3a-share-dialog-school-expiry-active-expired");
    await grant.getByTestId("grant-revoke").click();
    await expect(grant).toHaveCount(0);
    const revoked = admin.getByTestId("share-grant-history").filter({ hasText: `Teachers of ${f.schools.a.name}` });
    await expect(revoked.getByTestId("grant-state")).toHaveText("Revoked");
    await expect.poll(() => withDb(async (c) => (await c.query(
      `SELECT "revokedAt" IS NOT NULL AS r FROM "CustomReportGrant" WHERE "reportId" = $1 AND grantee = $2`, [reportId, `school:${f.schools.a.id}`])).rows[0].r)).toBe(true);
    await shot(admin, "3b-share-dialog-revoked-expired");

    await admin.getByTestId("share-tab-log").click();
    const log = admin.getByTestId("access-log");
    await expect(log).toBeVisible();
    const entry = (who: string, what: string) => log.getByTestId("access-log-entry").filter({ hasText: who }).filter({ has: admin.getByTestId("access-log-action").getByText(what, { exact: true }) });
    await expect(entry(`@${f.teachers.a}`, "Viewed").first()).toBeVisible();
    for (const what of ["Downloaded PDF", "Downloaded Excel", "Downloaded CSV", "Changed access", "Revoked access"]) await expect(entry("@admin", what).first()).toBeVisible();
    await expect(log).not.toContainText(`@${f.teachers.b}`);
    await shot(admin, "4-access-log");
    await admin.getByRole("button", { name: "Close" }).click();
  });

  test("after the revocation school A's teacher gets \"Report not found\"", async ({ browser }) => {
    const page = await (await browser.newContext({ viewport: { width: 1440, height: 1000 } })).newPage();
    await signInWith(page, f.teachers.a, PASSWORD);
    await page.goto(`/teacher/reports/${reportId}`);
    await expect(page.getByText("Report not found")).toBeVisible();
    await page.goto("/teacher/reports");
    await expect(page.getByRole("link", { name: new RegExp(reportName) })).toHaveCount(0);
    await page.context().close();
  });
});
