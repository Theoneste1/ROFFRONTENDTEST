/**
 * Submission reports on a phone (390 px): Find a submission with its report buttons, the report viewer (summary and
 * downloads) and the share dialog (one column, schools, expiry) — no sideways page scrolling. Fixtures:
 * e2e/support/submission-reports.ts. Screenshots when REPORT_SHOTS_DIR is set.
 */
import { expect, test, type Page } from "@playwright/test";
import { signIn } from "../support/session";
import { kigaliDatePlus, submissionReportFixture, type SubmissionReportFixture } from "../support/submission-reports";

test.use({ viewport: { width: 390, height: 844 } });

const SHOTS = process.env.REPORT_SHOTS_DIR;
let f: SubmissionReportFixture;
let reportId: string;

const noSidewaysScroll = async (page: Page) =>
  expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);

test.beforeAll(async ({ request }) => {
  test.setTimeout(240_000);
  f = await submissionReportFixture(request, "m");
  // The "Corrected only" preset's definition, narrowed to this run's tests.
  const created = await request.post("/api/v1/reports", {
    headers: f.adminAuth,
    data: {
      name: `E2E Phone submission report ${f.run}`, source: "SUBMISSIONS",
      columns: ["studentName", "school", "subject", "level", "test", "submittedAt", "status", "corrected", "originalTest", "originalSubject", "originalLevel", "correctionReason", "correctedBy", "correctedAt"],
      filters: [{ field: "corrected", op: "eq", value: true }, { field: "test", op: "contains", value: f.run }], sort: [{ field: "submittedAt", dir: "desc" }],
    },
  });
  expect(created.status()).toBe(201);
  reportId = (await created.json()).id;
});

test("phone: Find a submission, the report viewer and the share dialog fit the screen", async ({ page }) => {
  await signIn(page, "admin");
  await page.goto("/admin/tests/submissions");
  await expect(page.getByTestId("submission-report-link")).toBeVisible();
  await noSidewaysScroll(page);

  await page.goto(`/admin/custom-reports/${reportId}`);
  await expect(page.getByTestId("report-table")).toContainText(f.students.a.first);
  await page.getByTestId("report-summary-toggle").click();   // hidden until asked for (owner 2026-12-26)
  await expect(page.getByTestId("report-summary-total")).toHaveText("1");
  await expect(page.getByTestId("export-pdf")).toBeVisible();
  await noSidewaysScroll(page);

  await page.getByTestId("share-report").click();
  await page.getByTestId("share-expiry").fill(kigaliDatePlus(14));
  await page.getByTestId("share-school-search").fill(f.schools.a.name);
  await page.getByTestId("share-school-result").filter({ hasText: f.schools.a.name }).click();
  const grant = page.getByTestId("share-grant").filter({ hasText: `Teachers of ${f.schools.a.name}` });
  await expect(grant).toBeVisible();
  // One column: the access choice sits under the name, not beside it.
  const nameBox = await grant.locator("p").first().boundingBox();
  const accessBox = await grant.getByTestId("grant-access").boundingBox();
  expect(accessBox!.y).toBeGreaterThan(nameBox!.y + nameBox!.height - 1);
  await noSidewaysScroll(page);
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/6-phone-share-dialog.png` });
  await grant.scrollIntoViewIfNeeded();
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/6b-phone-share-dialog-grant.png` });
  await page.getByTestId("share-tab-log").click();
  await expect(page.getByTestId("access-log")).toBeVisible();
  await noSidewaysScroll(page);
});
