/**
 * The one public registration page (/register, owner 2026-12-17): "I am registering as a" first and no form; choosing a
 * role shows that role's existing form on the same page (the address follows: /register?as=…); the list works with the
 * keyboard; the old addresses (/register/teacher, /apply, /apply?as=teacher) open the same forms; ROC 2027 school
 * registration (/competitions/register) is a separate page and is not affected. Nothing is sent by choosing a role.
 * Against the real backend; synthetic data only (nothing is submitted here).
 */
import { expect, test } from "@playwright/test";

test.describe("one registration page", () => {
  test("first the role, no form; choosing shows that role's form on the same page; nothing is sent", async ({ page }) => {
    const sent: string[] = [];
    page.on("request", (r) => {
      if (r.method() === "POST" && /\/(auth\/register|mentor-requests)/.test(r.url())) sent.push(r.url());
    });
    await page.goto("/register");
    await expect(page.getByRole("heading", { level: 1, name: "Create your ROF LMS account" })).toBeVisible();
    await expect(page.getByTestId("role-select")).toContainText("Choose your role");
    await expect(page.getByTestId("signup-form")).toHaveCount(0);
    await expect(page.getByRole("link", { name: "ROC 2027 registration" })).toHaveAttribute("href", "/competitions/register");

    await page.getByTestId("role-select").click();
    const options = page.getByRole("listbox").getByRole("option");
    await expect(options).toHaveCount(3);
    await expect(options.nth(0)).toContainText("Student");
    await expect(options.nth(1)).toContainText("Teacher");
    await expect(options.nth(2)).toContainText("Coach");
    await page.getByTestId("role-option-student").click();

    await expect(page).toHaveURL(/\/register\?as=student$/);
    await page.locator('input[name="firstName"]').waitFor({ timeout: 60_000 });
    await expect(page.getByTestId("role-select")).toContainText("Student");
    await expect(page.getByTestId("role-instructions")).toContainText("Before you start");
    await expect(page.getByRole("button", { name: "Create my account" })).toBeVisible();

    // Back: the choice again.
    await page.goBack();
    await expect(page.getByTestId("register-choose")).toBeVisible();
    expect(sent).toEqual([]);
  });

  test("the list works with the keyboard; Escape closes it without choosing", async ({ page }) => {
    await page.goto("/register");
    const select = page.getByTestId("role-select");
    await select.focus();
    await page.keyboard.press("ArrowDown");
    await expect(page.getByRole("listbox")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("listbox")).toHaveCount(0);
    await expect(select).toBeFocused();
    await expect(page.getByTestId("signup-form")).toHaveCount(0);

    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("End");
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/\/register\?as=coach$/);
    await expect(page.getByRole("button", { name: "Apply as a coach" })).toBeVisible({ timeout: 60_000 });
  });

  test("changing the role after typing asks first; keeping the form keeps what was typed", async ({ page }) => {
    await page.goto("/register?as=coach");
    await page.locator('input[name="firstName"]').waitFor({ timeout: 60_000 });
    await page.locator('input[name="firstName"]').fill("Keza");
    await page.getByTestId("role-select").click();
    await page.getByTestId("role-option-student").click();
    await expect(page.getByTestId("role-switch-confirm")).toContainText("Nothing has been sent");
    await page.getByTestId("role-switch-no").click();
    await expect(page.getByTestId("role-switch-confirm")).toHaveCount(0);
    await expect(page).toHaveURL(/\/register\?as=coach$/);
    await expect(page.locator('input[name="firstName"]')).toHaveValue("Keza");
  });

  for (const [from, to] of [
    ["/register/teacher", "/register?as=teacher"],
    ["/apply", "/register?as=coach"],
    ["/apply?as=teacher", "/register?as=teacher"],
    ["/register?as=nobody", "/register?as=nobody"],
  ] as const) {
    test(`${from} opens ${to}`, async ({ page }) => {
      await page.goto(from);
      await expect(page).toHaveURL(new RegExp(`${to.replace(/[?]/g, "\\?")}$`));
      if (to.endsWith("nobody")) await expect(page.getByTestId("register-choose")).toBeVisible();
      else await expect(page.getByTestId("role-select")).toContainText(to.endsWith("coach") ? "Coach" : "Teacher");
    });
  }

  test("ROC 2027 school registration is its own page, unchanged", async ({ page }) => {
    await page.goto("/competitions/register");
    await expect(page).toHaveURL(/\/competitions\/register$/);
    await expect(page.getByTestId("role-select")).toHaveCount(0);
  });

  test("on a phone: the list and the form fit the window, nothing scrolls sideways", async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 640 });
    await page.goto("/register");
    await page.getByTestId("role-select").click();
    await expect(page.getByTestId("role-options")).toBeInViewport();
    const sideways = () => page.evaluate(() => document.scrollingElement!.scrollWidth - document.scrollingElement!.clientWidth);
    expect(await sideways()).toBeLessThanOrEqual(0);
    await page.getByTestId("role-option-teacher").click();
    await expect(page.getByTestId("role-select")).toContainText("Teacher");
    expect(await sideways()).toBeLessThanOrEqual(0);
  });
});
