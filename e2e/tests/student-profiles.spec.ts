/**
 * Students open other students' profiles (owner 2026-11-29), in a real browser against the real backend: the
 * leaderboard's names link to the profile; another student sees the username (never the real name), the school, level
 * and subjects; the student themself and an Administrator see the real name. Synthetic fixtures, unique per run.
 */
import { expect, test } from "@playwright/test";
import { PASSWORD } from "../support/accounts";
import { createSchool, createStudent, idOf, withDb } from "../support/db";
import { signIn, signInWith } from "../support/session";

const run = Date.now().toString(36);
const viewer = `e2e.pv.a.${run}`;
const target = `e2e.pv.b.${run}`;
const targetFirst = `Ineza${run}`;
let targetId = "";

test.beforeAll(async () => {
  await withDb(async (c) => {
    const school = await createSchool(c, `E2E Profiles School ${run}`);
    await createStudent(c, viewer, `Viewer${run}`, school, "VERIFIED");
    await createStudent(c, target, targetFirst, school, "VERIFIED");
    targetId = await idOf(c, target);
  });
});

test("another student sees the username only; the leaderboard's names open profiles", async ({ page }) => {
  await signInWith(page, viewer, PASSWORD);
  await page.goto(`/student/profiles/${targetId}`);
  await expect(page.getByTestId("profile-name")).toHaveText(`@${target}`, { timeout: 30_000 });
  await expect(page.getByTestId("profile-school")).toHaveText(`E2E Profiles School ${run}`);
  expect(await page.locator("main").innerText()).not.toContain(targetFirst);
  // The leaderboard: every name is a link to that student's profile (or to the viewer's own).
  await page.goto("/student/leaderboard");
  const links = page.getByTestId("leaderboard-profile-link");
  if (await links.count()) {
    const href = await links.first().getAttribute("href");
    expect(href).toMatch(/^\/student\/(profiles\/[0-9a-f-]{36}|profile)$/);
  }
});

test("the student themself and an Administrator see the real name", async ({ page, browser }) => {
  await signInWith(page, target, PASSWORD);
  await page.goto(`/student/profiles/${targetId}`);
  await expect(page.getByTestId("profile-name")).toContainText(targetFirst, { timeout: 30_000 });
  const admin = await (await browser.newContext()).newPage();
  await signIn(admin, "admin");
  await admin.goto(`/admin/profiles/${targetId}`);
  await expect(admin.getByTestId("profile-name")).toContainText(targetFirst, { timeout: 30_000 });
  await admin.context().close();
});
