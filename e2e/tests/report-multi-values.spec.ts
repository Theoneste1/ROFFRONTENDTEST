/**
 * Several values in one report filter (owner 2026-12-01: "filter the schools based on their codes … put many codes";
 * screenshot "School name contains byimana,hope"), in a real browser against the real backend: the Administrator builds
 * a Schools report, types several codes (commas and a new line) and gets exactly those schools; then several names.
 * Synthetic schools, unique per run.
 */
import { expect, test } from "@playwright/test";
import { withDb } from "../support/db";
import { signIn } from "../support/session";

const run = Date.now().toString(36);
const base = 900000 + (Date.now() % 90000);
const schools = [
  { name: `Byimana${run} Multi School`, code: String(base) },
  { name: `Hope${run} Multi Academy`, code: String(base + 1) },
  { name: `Other${run} Multi School`, code: String(base + 2) },
];

test.beforeAll(async () => {
  await withDb(async (c) => {
    for (const s of schools) await c.query(`INSERT INTO "School" (id, name, location, code) VALUES (gen_random_uuid()::text, $1, 'Huye', $2)`, [s.name, s.code]);
  });
});

test("an Administrator filters a Schools report by several codes, then by several names", async ({ page }) => {
  test.setTimeout(120_000);
  await signIn(page, "admin");
  await page.goto("/admin/custom-reports/new");
  await page.getByTestId("report-source-SCHOOLS").click();
  for (const key of ["name", "code"]) {
    const add = page.getByTestId(`add-column-${key}`);
    if (await add.count()) await add.first().click();
  }
  await page.getByTestId("add-filter").click();
  const filter = page.getByTestId("report-builder").locator("li").filter({ has: page.getByLabel("Field") }).first();
  await filter.getByLabel("Field").selectOption("code");
  await filter.getByLabel("Condition").selectOption("eq");
  const box = filter.getByTestId("report-filter-text");
  await expect(filter.getByTestId("report-filter-count")).toContainText("Several values?");
  await box.fill(`${schools[0].code}, ${schools[1].code}`);
  await expect(filter.getByTestId("report-filter-count")).toHaveText("2 values — any of them matches.");
  await page.getByTestId("report-preview").click();
  const table = page.getByTestId("report-table");
  await expect(table).toContainText(schools[0].name);
  await expect(table).toContainText(schools[1].name);
  await expect(table).not.toContainText(schools[2].name);
  await expect(table.locator("tbody tr")).toHaveCount(2);

  // One per line (a column pasted from Excel).
  await box.fill(`${schools[1].code}\n${schools[2].code}`);
  await page.getByTestId("report-preview").click();
  await expect(table).toContainText(schools[2].name);
  await expect(table).not.toContainText(schools[0].name);

  // Names, as in the owner's screenshot.
  await filter.getByLabel("Field").selectOption("name");
  await filter.getByLabel("Condition").selectOption("contains");
  await filter.getByTestId("report-filter-text").fill(`byimana${run},hope${run}`);
  await page.getByTestId("report-preview").click();
  await expect(table).toContainText(schools[0].name);
  await expect(table).toContainText(schools[1].name);
  await expect(table).not.toContainText(schools[2].name);
});
