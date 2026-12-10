/**
 * Olympiad camps (owner 2026-12-10), in a real browser against the real backend and PostgreSQL:
 *  1. the Super Administrator creates the camp ("Olympiad December Camp": every subject together);
 *  2. on Send, filters the students, ticks a student of any school (no test paper needed), chooses the subject and invites;
 *  3. the student finds "Camp invitations" in the menu, reads the camp details and confirms attendance with the expected
 *     arrival and the parent's or guardian's name and phone (required);
 *  4. Responses shows the answer and the parent's contacts; the Stream typed there is kept.
 * Fixtures (fresh per run, synthetic): a school and a student of it; a Mathematics subject if none exists.
 */
import { expect, test, type Page } from "@playwright/test";
import { PASSWORD } from "../support/accounts";
import { createSchool, createStudent, withDb } from "../support/db";
import { signIn, signInWith } from "../support/session";

const run = Date.now().toString(36);
/** The Camp picker (a <select> inside its <label>: its accessible name also holds the chosen camp). */
const campPicker = (page: Page) => page.locator("label", { hasText: /^Camp/ }).locator("select");
const campName = `E2E December Camp ${run}`;
const camper = { username: `e2e.camper.${run}`, firstName: `Camper${run}` };

test.beforeAll(async () => {
  await withDb(async (c) => {
    const schoolId = await createSchool(c, `E2E Camp School ${run}`);
    await createStudent(c, camper.username, camper.firstName, schoolId, "VERIFIED");
    await c.query(
      `INSERT INTO "Discipline" (id, code, name, "createdAt", "updatedAt") VALUES (gen_random_uuid()::text, 'MATHEMATICS', 'Mathematics', now(), now())
       ON CONFLICT (code) DO NOTHING`,
    );
  });
});

test.describe.serial("Olympiad camps", () => {
  let sa: Page;
  test.beforeAll(async ({ browser }) => {
    sa = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
    await signIn(sa, "superAdmin");
  });
  test.afterAll(async () => sa.close());

  test("the Super Administrator creates the camp", async () => {
    await sa.goto("/admin/camp-invitations");
    await sa.getByRole("button", { name: "Camp details", exact: true }).click();
    await sa.getByRole("button", { name: "New camp" }).click();
    // The card of the new camp (other camps of earlier runs have the same fields).
    const form = sa.locator("div").filter({ has: sa.getByRole("heading", { name: "New camp" }) }).filter({ has: sa.getByRole("button", { name: "Create camp" }) }).last();
    await form.getByLabel("Camp name").fill(campName);
    await form.getByLabel(/Camp dates/).fill("20/12/2026 to 27/12/2026");
    await form.getByLabel("Venue").fill("EXCELLA SCHOOL, Kigali");
    await form.getByLabel("Arrival (reporting) date").fill("20/12/2026");
    await form.getByLabel("Arrival (reporting) time").fill("11:00 AM");
    await form.getByLabel("Confirmation deadline (Kigali time)").fill("2099-12-16T23:59");
    await form.getByRole("button", { name: "Create camp" }).click();
    await expect(sa.getByText(`${campName} created.`)).toBeVisible();
    await expect(sa.getByRole("heading", { name: campName })).toBeVisible();
  });

  test("Send: filter, tick a student with no test paper, choose the subject, invite", async () => {
    await sa.getByRole("button", { name: "Send", exact: true }).click();
    await campPicker(sa).selectOption({ label: campName });
    await sa.getByLabel("Subject of the campers you tick").selectOption({ label: "Mathematics" });
    await sa.getByLabel("Search").fill(camper.firstName);
    const row = sa.getByRole("row", { name: new RegExp(camper.firstName) });
    await expect(row).toBeVisible();
    await expect(sa.getByRole("row")).toHaveCount(2);   // the header and the one match
    await row.getByRole("checkbox").check();
    await sa.getByRole("button", { name: "Invite 1 ticked to Mathematics" }).click();
    const dialog = sa.getByRole("dialog");
    await expect(dialog).toContainText(campName);
    await dialog.getByRole("button", { name: "Send", exact: true }).click();
    await expect(sa.getByText("1 invitation queued for sending.")).toBeVisible();
    // Already invited: no longer listed among "Not yet invited", shown when "Already invited" is chosen.
    await expect(row).toHaveCount(0);
    await sa.getByLabel("Invited to this camp").selectOption("yes");
    await expect(sa.getByRole("row", { name: new RegExp(camper.firstName) })).toContainText(/Mathematics · ROF\/CAMP\/\d{4}\/MATH\/\d{4}/);
  });

  test("the student finds the invitation in the menu and confirms, with the parent's details", async ({ browser }) => {
    const st = await browser.newPage({ viewport: { width: 1280, height: 900 } });
    await signInWith(st, camper.username, PASSWORD);
    await st.getByTestId("sidebar-nav").getByRole("link", { name: "Camp invitations" }).click();
    await expect(st).toHaveURL(/\/student\/camp-invitations$/);
    const card = st.getByRole("region", { name: campName });
    await expect(card).toContainText("EXCELLA SCHOOL, Kigali");
    await expect(card).toContainText("Mathematics");
    await card.getByText("Yes, I will attend").click();
    await card.getByLabel("Expected arrival date").fill("2026-12-20");
    await card.getByLabel("Expected arrival time").fill("10:30");
    // The parent's or guardian's name and phone are required.
    await card.getByRole("button", { name: "Send my answer" }).click();
    await expect(card.getByText("Give your parent's or guardian's name.")).toBeVisible();
    await card.getByLabel("Parent or guardian name").fill("Marie Uwase");
    await card.getByLabel("Parent or guardian phone").fill("+250788123456");
    await card.getByRole("button", { name: "Send my answer" }).click();
    await expect(card.getByText("Thank you, your answer has been received.")).toBeVisible();
    await expect(card.getByTestId("camp-answer")).toContainText("Expected arrival: 2026-12-20 at 10:30.");
    await st.close();
  });

  test("Responses: the answer, the parent's contacts and the Stream", async () => {
    await sa.getByRole("button", { name: "Responses", exact: true }).click();
    await campPicker(sa).selectOption({ label: campName });
    const row = sa.getByRole("row", { name: new RegExp(camper.firstName) });
    await expect(row).toContainText("Will attend");
    await expect(row).toContainText("2026-12-20 at 10:30");
    await expect(row).toContainText("Marie Uwase, +250788123456");
    await row.getByLabel("Stream").fill("Stream A");
    await row.getByRole("button", { name: "Save" }).click();
    await expect(row.getByRole("button", { name: "Save" })).toHaveCount(0);
    await sa.reload();
    await sa.getByRole("button", { name: "Responses", exact: true }).click();
    await campPicker(sa).selectOption({ label: campName });
    await expect(sa.getByRole("row", { name: new RegExp(camper.firstName) }).getByLabel("Stream")).toHaveValue("Stream A");
  });
});
