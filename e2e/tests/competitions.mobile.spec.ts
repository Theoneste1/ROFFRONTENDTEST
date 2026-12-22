/**
 * Competitions on a phone (Pixel 7, 412px; amendment E): the home Competitions menu, the public registration form
 * (sections, review, confirmation) and the check page fit the screen (no horizontal scroll) with tap targets of 40px or
 * more. The Competitions API is mocked here (page.route), so the spec runs before the backend ships the feature; the
 * capabilities answer advertises `competitions`.
 */
import { expect, test, type Page, type Route } from "@playwright/test";

const EDITION = {
  id: "ed1", year: 2027, name: "ROF Competitions 2027", status: "OPEN",
  registrationOpensAt: "2026-12-01T06:00:00.000Z", registrationClosesAt: "2027-03-01T15:00:00.000Z", registrationState: "OPEN", message: null,
};
const LOCATIONS = [{ province: "Kigali City", districts: [{ district: "Gasabo", sectors: ["Remera"] }] }];
const SCHOOLS = [{ id: "s1", code: "110101", name: "GS Remera", location: "Remera, Gasabo", district: "Gasabo", sector: "Remera", levels: ["PR", "OL"], ownership: "PUBLIC" }];

async function mock(page: Page) {
  const json = (route: Route, body: unknown, status = 200) => route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
  await page.route("**/api/v1", (r) => json(r, { name: "ROF LMS API", version: "1.0.0", docs: "/api/docs", health: "/health", capabilities: { schemaVersion: 1, roles: [], features: ["competitions"] } }));
  await page.route("**/api/v1/competitions/editions/current", (r) => json(r, { edition: EDITION }));
  await page.route("**/api/v1/competitions/banks", (r) => json(r, { banks: [{ name: "Umwalimu SACCO", minDigits: 12, maxDigits: 12, instruction: "Exactly 12 digits." }] }));
  await page.route("**/api/v1/schools/locations", (r) => json(r, LOCATIONS));
  await page.route("**/api/v1/schools/search**", (r) => json(r, SCHOOLS));
  await page.route("**/api/v1/competitions/registrations/check**", (r) =>
    json(r, { edition: { id: "ed1", year: 2027, name: EDITION.name }, school: { id: "s1", name: "GS Remera", code: "110101", district: "Gasabo" }, registered: false, registration: null }));
  await page.route("**/api/v1/competitions/registrations/registered-schools**", (r) =>
    json(r, { edition: { id: "ed1", year: 2027, name: EDITION.name }, data: [
      { schoolName: "EP Kacyiru", schoolCode: "110100", province: "Kigali City", district: "Gasabo", sector: "Kacyiru", status: "APPROVED", submittedAt: "2026-12-07T09:00:00.000Z" },
      { schoolName: "GS Remera", schoolCode: "110101", province: "Kigali City", district: "Gasabo", sector: "Remera", status: "SUBMITTED", submittedAt: "2026-12-08T10:00:00.000Z" },
    ], meta: { total: 2, page: 1, limit: 20, totalPages: 1 } }));
  await page.route("**/api/v1/competitions/registrations", (r) =>
    json(r, { registration: { id: "r1", reference: "ROC27-000123", status: "SUBMITTED", schoolName: "GS Remera", editionName: EDITION.name, submittedAt: "2026-12-08T10:00:00.000Z" }, replayed: false }, 201));
}

async function expectFits(page: Page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(1);
}

async function expectTapTargets(page: Page, selector: string) {
  const small = await page.locator(selector).evaluateAll((els) =>
    els.filter((e) => (e as HTMLElement).offsetParent !== null).map((e) => [e.textContent?.trim() || (e as HTMLInputElement).name || e.tagName, Math.round(e.getBoundingClientRect().height)] as const).filter(([, h]) => h < 40),
  );
  expect(small).toEqual([]);
}

test.beforeEach(async ({ page }) => mock(page));

test("home: the Competitions menu opens in the phone menu with its five links", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Open menu" }).click();
  await page.getByRole("button", { name: "Competitions" }).click();
  for (const name of ["Register your school", "Check registered schools", "Primary School", "Juniors", "Seniors"]) await expect(page.getByRole("link", { name })).toBeVisible();
  await expectFits(page);
});

test("registration: sections fit the phone, then review; after submitting, the school finds itself on the registered list", async ({ page }) => {
  await page.goto("/competitions/register");
  await expect(page.getByRole("heading", { name: "Register your school" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Estimated number of students" })).toBeVisible();
  await expectFits(page);
  await expectTapTargets(page, "[data-competition-form] input:not([type=radio]):not([type=checkbox]), [data-competition-form] select, [data-competition-form] button");

  const you = page.locator("#section-you");
  await you.getByLabel("First name").fill("Aline");
  await you.getByLabel("Last name").fill("Uwase");
  await you.getByLabel("E-mail address").fill("aline@example.rw");
  await you.getByLabel("Phone number").fill("0788123456");
  await you.getByLabel("Your role at the school").selectOption("TEACHER");
  const school = page.locator("#section-school");
  await school.getByTestId("competition-province").selectOption("Kigali City");
  await school.getByTestId("competition-district").selectOption("Gasabo");
  await school.getByTestId("competition-sector").selectOption("Remera");
  await school.getByTestId("competition-school").click();
  await page.getByRole("option", { name: /GS Remera/ }).click();
  await expect(school.getByLabel("Type of school")).toHaveValue("PUBLIC");
  await school.getByLabel("First name").fill("Jean");
  await school.getByLabel("Last name").fill("Mugabo");
  await school.getByLabel("E-mail address").fill("head@example.rw");
  await school.getByLabel("Phone number").fill("0788000111");
  const teacher = page.locator("#section-teacher");
  await teacher.getByLabel("First name").fill("Eric");
  await teacher.getByLabel("Last name").fill("Habimana");
  await teacher.getByLabel("E-mail address").fill("eric@example.rw");
  await teacher.getByLabel("Phone number").fill("0722000111");
  await teacher.getByRole("button", { name: "Use the teacher's e-mail" }).click();
  await page.getByLabel("Estimated students in S1–S3").fill("40");

  await page.getByTestId("competition-review").click();
  await expect(page.getByTestId("competition-review-summary")).toBeVisible();
  await expect(page.getByText("Estimated S1–S3")).toBeVisible();
  await expectFits(page);
  await page.getByTestId("competition-submit").click();
  // Owner 2026-12-08: after registering, the school lands on the check page and finds itself on the list.
  await page.waitForURL("**/competitions/check?registered=110101");
  await expect(page.getByTestId("competition-reference")).toHaveText("ROC27-000123");
  const mine = page.getByTestId("registered-schools").locator("[data-mine]");
  await expect(mine).toHaveCount(1);
  await expect(mine).toContainText("GS Remera");
  await expect(mine).toContainText("Your school");
  await expectFits(page);
});

test("check: by code, registered or not and the date only", async ({ page }) => {
  await page.goto("/competitions/check");
  await page.getByRole("button", { name: "Check one school" }).click();
  await page.getByRole("tab", { name: "School code" }).click();
  await page.getByLabel("School code").fill("110101");
  await page.getByRole("button", { name: "Check" }).click();
  await expect(page.getByTestId("check-not-registered")).toBeVisible();
  await expectFits(page);
});
