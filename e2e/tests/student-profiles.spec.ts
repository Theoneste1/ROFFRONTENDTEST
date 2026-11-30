/**
 * Student public profiles (owner 2026-11-29), in a real browser against the real backend. Builds on the 2026-11-29
 * profile links (leaderboard, discussions). Protective defaults: another student sees the username, programmes and level
 * only; the student opens parts in "My public profile", becomes findable, previews; an Administrator publishes an
 * achievement. Synthetic fixtures, unique per run. Screenshots (desktop and phone) when PROFILE_SHOTS_DIR is set.
 */
import { expect, test, type Page } from "@playwright/test";
import { PASSWORD } from "../support/accounts";
import { createSchool, createStudent, idOf, withDb } from "../support/db";
import { signIn, signInWith } from "../support/session";

const run = Date.now().toString(36);
const viewer = `e2e.pv.a.${run}`;
const target = `e2e.pv.b.${run}`;
const targetFirst = `Ineza${run}`;
const SHOTS = process.env.PROFILE_SHOTS_DIR;
let targetId = "";

const shot = async (page: Page, name: string) => {
  if (!SHOTS) return;
  await page.setViewportSize({ width: 1366, height: 900 });
  await page.screenshot({ path: `${SHOTS}/${name}-desktop.png`, fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: `${SHOTS}/${name}-mobile.png`, fullPage: true });
  await page.setViewportSize({ width: 1366, height: 900 });
};

test.beforeAll(async () => {
  await withDb(async (c) => {
    const school = await createSchool(c, `E2E Profiles School ${run}`);
    await createStudent(c, viewer, `Viewer${run}`, school, "VERIFIED");
    await createStudent(c, target, targetFirst, school, "VERIFIED");
    targetId = await idOf(c, target);
    await c.query(`UPDATE "User" SET "olympiadInterests" = ARRAY['MATHEMATICS']::"OlympiadSubject"[] WHERE id = $1`, [targetId]);
  });
});

test("protective defaults: another student sees the username, programme and level; the rest is 'not shared'", async ({ page }) => {
  test.setTimeout(120_000);
  await signInWith(page, viewer, PASSWORD);
  await page.goto(`/student/profiles/${targetId}`);
  await expect(page.getByTestId("profile-name")).toHaveText(target, { timeout: 30_000 });
  expect(await page.locator("main").innerText()).not.toContain(targetFirst);
  await page.getByTestId("tab-academic").click();
  await expect(page.getByTestId("panel-academic")).toContainText("The school is not shared.");
  await expect(page.getByTestId("panel-academic")).toContainText("Mathematics");
  await page.getByTestId("tab-achievements").click();
  await expect(page.getByTestId("panel-achievements")).toContainText("Achievements is not shared.");
  // Not findable by default.
  await page.goto("/student/students");
  await page.getByTestId("student-search").fill(target);
  await page.getByTestId("student-search-go").click();
  await expect(page.getByTestId("search-empty")).toBeVisible({ timeout: 30_000 });
  // The leaderboard: every name is a link to that student's profile (or to the viewer's own).
  await page.goto("/student/leaderboard");
  const links = page.getByTestId("leaderboard-profile-link");
  if (await links.count()) expect(await links.first().getAttribute("href")).toMatch(/^\/student\/(profiles\/[0-9a-f-]{36}|profile)$/);
});

test("the student shares parts and becomes findable; an Administrator publishes an achievement; another student sees them", async ({ page, browser }) => {
  test.setTimeout(180_000);
  await signInWith(page, target, PASSWORD);
  await page.goto("/student/profile/public");
  const form = page.getByTestId("profile-settings");
  await form.getByTestId("bio").fill("I enjoy geometry and number theory, and I am preparing for the Mathematics Olympiad.");
  await form.getByTestId("vis-name").selectOption("STUDENTS");
  await form.getByTestId("vis-school").selectOption("STUDENTS");
  await form.getByTestId("vis-bio").selectOption("STUDENTS");
  await form.getByTestId("vis-achievements").selectOption("STUDENTS");
  await form.getByTestId("vis-history").selectOption("STUDENTS");
  await form.getByTestId("discoverable").check();
  await shot(page, "2-visibility-settings");
  await form.getByTestId("save-profile").click();
  await expect(page.getByText("Your profile settings were saved.")).toBeVisible({ timeout: 30_000 });

  const admin = await (await browser.newContext()).newPage();
  await signIn(admin, "admin");
  await admin.goto(`/admin/profiles/${targetId}/public-profile`);
  const add = admin.getByTestId("new-achievement");
  await add.getByTestId("achievement-title").fill("Qualified for Round 2");
  await add.locator("select").first().selectOption("QUALIFICATION");
  await add.getByTestId("save-achievement").click();
  await expect(admin.getByText("The achievement was published.")).toBeVisible({ timeout: 30_000 });
  await add.getByTestId("achievement-title").fill("Bronze medal, national Olympiad");
  await add.locator("select").first().selectOption("AWARD");
  await add.getByTestId("save-achievement").click();
  await expect(admin.getByTestId("staff-achievements")).toContainText("Bronze medal", { timeout: 30_000 });
  await shot(admin, "5-admin-achievements");
  await admin.context().close();

  await page.getByTestId("toggle-preview").click();
  await expect(page.getByTestId("public-profile")).toContainText(targetFirst, { timeout: 30_000 });

  const other = await (await browser.newContext()).newPage();
  await signInWith(other, viewer, PASSWORD);
  await other.goto("/student/students");
  await other.getByTestId("student-search").fill(targetFirst);
  await other.getByTestId("student-search-go").click();
  await expect(other.getByTestId("search-results")).toContainText(targetFirst, { timeout: 30_000 });
  await shot(other, "3-search-results");
  await other.getByTestId("search-results").getByRole("link").first().click();
  await expect(other.getByTestId("profile-name")).toContainText(targetFirst, { timeout: 30_000 });
  await expect(other.getByTestId("panel-profile")).toContainText("geometry");
  await shot(other, "1-profile");
  await other.getByTestId("tab-achievements").click();
  await expect(other.getByTestId("panel-achievements")).toContainText("Bronze medal");
  await shot(other, "4-profile-achievements");
  await other.getByTestId("tab-history").click();
  await expect(other.getByTestId("panel-history")).toContainText("Qualified for Round 2");
  // Never shown, whatever is shared: contact details or marks.
  expect(await other.locator("main").innerText()).not.toMatch(/@test\.local|marks/i);
  await other.context().close();
});
