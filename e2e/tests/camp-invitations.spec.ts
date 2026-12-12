/**
 * December Camp management (owner 2026-12-11), end to end in a real browser against the real backend (its publication
 * and e-mail workers running; e-mail in dry-run) and PostgreSQL:
 *  1. the Super Administrator creates the Physics December Camp;
 *  2. selects a student (any school; no test paper needed) and assigns them;
 *  3. reviews by school, previews the letter, sets the school's recipient and publishes (in the background);
 *  4. the student finds the invitation in the menu, reads the letter and confirms with the expected arrival and the
 *     parent's or guardian's contacts;
 *  5. the school's teacher sees the student, the camp and the confirmation in the teacher portal;
 *  6. the dashboard and the invitations list show the answer; the Stream typed there is kept.
 *  7. notify (owner 2026-12-11): the ticked student shared with their school, a coach and a typed address; the history;
 *     the coach sees the student and the letter under Shared camp invitations; the ticked letters as one ZIP.
 * Fixtures (fresh per run, synthetic): a school, a student of it, the e2e Teacher assigned to it, a Physics subject.
 */
import { expect, test, type Locator, type Page } from "@playwright/test";
import { PASSWORD } from "../support/accounts";
import { assignTeacherSchool, createSchool, createStudent, idOf, withDb } from "../support/db";
import { navigateViaSidebar, signIn, signInWith } from "../support/session";

const run = Date.now().toString(36);
const campName = `E2E Physics December Camp ${run}`;
const schoolName = `E2E Camp School ${run}`;
const camper = { username: `e2e.camper.${run}`, firstName: `Camper${run}` };
/** A <select> inside its <label> (its accessible name also holds the chosen option). */
const selectIn = (scope: Page | Locator, labelStart: RegExp) => scope.locator("label", { hasText: labelStart }).locator("select").first();
const pill = (page: Page, name: string) => page.getByRole("group", { name: "Section" }).getByRole("button", { name, exact: true });

test.beforeAll(async () => {
  await withDb(async (c) => {
    const schoolId = await createSchool(c, schoolName);
    await createStudent(c, camper.username, camper.firstName, schoolId, "VERIFIED");
    await assignTeacherSchool(c, await idOf(c, "e2e.teacher"), schoolId);
    await c.query(
      `INSERT INTO "Discipline" (id, code, name, "createdAt", "updatedAt") VALUES (gen_random_uuid()::text, 'PHYSICS', 'Physics', now(), now())
       ON CONFLICT (code) DO NOTHING`,
    );
  });
});

test.describe.serial("December Camp management", () => {
  let sa: Page;
  test.beforeAll(async ({ browser }) => {
    sa = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
    await signIn(sa, "superAdmin");
  });
  test.afterAll(async () => sa.close());

  test("1. the Super Administrator creates the Physics December Camp", async () => {
    await sa.goto("/admin/camp-invitations");
    await pill(sa, "Camps").click();
    await sa.getByRole("button", { name: "New camp" }).click();
    const form = sa.locator("div").filter({ has: sa.getByRole("heading", { name: "New camp" }) }).filter({ has: sa.getByRole("button", { name: "Create camp" }) }).last();
    await form.getByLabel("Camp name").fill(campName);
    await selectIn(form, /^Subject/).selectOption({ label: "Physics" });
    await form.getByLabel("Camp dates").fill("20 – 27 December 2026");
    await form.getByLabel("Venue").fill("EXCELLA SCHOOL, Kigali");
    await form.getByLabel("Expected arrival date").fill("Sunday, 20 December 2026");
    await form.getByLabel(/Expected arrival time/).fill("before 11:00 AM (Kigali time)");
    await form.getByLabel(/Other instructions/).fill("Bring bedsheets and blankets.");
    await form.getByLabel("Confirmation deadline (Kigali time)").fill("2099-12-16T23:59");
    await form.getByLabel(/Signatory name/).fill("Obed Nsanzimfura");
    await form.getByLabel("Signatory title").fill("Program Manager");
    await form.getByRole("button", { name: "Create camp" }).click();
    await expect(sa.getByText(`${campName} created.`)).toBeVisible();
  });

  test("2. select a student (no test paper needed) and assign them", async () => {
    await pill(sa, "Select students").click();
    await selectIn(sa, /^Camp/).selectOption({ label: `${campName} (Physics)` });
    await expect(sa.getByText("Physics (this camp's subject)")).toBeVisible();
    await sa.getByLabel("Search").fill(camper.firstName);
    const row = sa.getByRole("row", { name: new RegExp(camper.firstName) });
    await expect(row).toBeVisible();
    await expect(sa.getByRole("row")).toHaveCount(2);   // the header and the one match
    await row.getByRole("checkbox").check();
    await sa.getByRole("button", { name: "Assign 1 ticked student to this camp" }).click();
    await expect(sa.getByText(/1 student assigned to the .*Nothing is sent until you publish/)).toBeVisible();
  });

  test("3. review by school, preview the letter, set the school's recipient, publish in the background", async () => {
    await pill(sa, "Review & publish").click();
    await selectIn(sa, /^Camp/).selectOption({ label: `${campName} (Physics)` });
    const school = sa.locator("div").filter({ has: sa.getByRole("heading", { name: schoolName }) }).filter({ has: sa.getByRole("button", { name: "Preview letter" }) }).last();
    await expect(school).toContainText(camper.firstName);
    await school.getByRole("button", { name: "Preview letter" }).click();
    const dialog = sa.getByRole("dialog");
    await expect(dialog.getByRole("button", { name: "Download PDF" })).toBeVisible({ timeout: 30_000 });
    await dialog.getByRole("button", { name: "Close" }).click();
    await school.getByLabel("School e-mail recipients").fill("head@e2e-camp.test");
    await sa.getByRole("button", { name: "Publish 1 invitation" }).click();
    await sa.getByRole("dialog").getByRole("button", { name: "Publish", exact: true }).click();
    await expect(sa.getByText("1 invitation queued for publication.")).toBeVisible();
    // The publication worker runs every 5 s in the backend.
    await expect(sa.getByTestId("publication-progress")).toContainText("Published", { timeout: 45_000 });
    await expect(sa.getByTestId("publication-progress")).toContainText("1 / 1 students · 1 school e-mail");
  });

  test("4. the student finds the invitation, reads the letter and confirms with the parent's contacts", async ({ browser }) => {
    const st = await browser.newPage({ viewport: { width: 1280, height: 900 } });
    await signInWith(st, camper.username, PASSWORD);
    await st.getByTestId("sidebar-nav").getByRole("link", { name: "Camp invitations" }).click();
    await expect(st).toHaveURL(/\/student\/camp-invitations$/);
    await st.getByRole("link", { name: new RegExp(campName) }).click();
    await expect(st).toHaveURL(/\/student\/camp-confirmation\/[0-9a-f-]{36}$/);
    await expect(st.getByRole("region", { name: "Camp details" })).toContainText("EXCELLA SCHOOL, Kigali");
    await expect(st.getByRole("region", { name: "Camp details" })).toContainText(schoolName);
    await expect(st.getByRole("region", { name: "Your official letter" }).getByRole("button", { name: "Download PDF" })).toBeVisible();
    const answer = st.getByRole("region", { name: "Your answer" });
    await answer.getByText("Yes, I confirm my attendance").click();
    await answer.getByLabel("Expected arrival date").fill("2026-12-20");
    await answer.getByLabel("Expected arrival time").fill("10:30");
    // The parent's or guardian's name and phone are required.
    await answer.getByRole("button", { name: "Send my answer" }).click();
    await expect(answer.getByText("Give your parent's or guardian's name.")).toBeVisible();
    await answer.getByLabel("Parent or guardian name").fill("Marie Uwase");
    await answer.getByLabel("Parent or guardian phone").fill("+250788123456");
    await answer.getByRole("button", { name: "Send my answer" }).click();
    await expect(answer.getByText(/Thank you, your answer has been received/)).toBeVisible();
    await expect(answer.getByTestId("camp-answer")).toContainText("Expected arrival: 2026-12-20 at 10:30.");
    await st.close();
  });

  test("5. the school's teacher sees the student, the camp and the confirmation", async ({ browser }) => {
    const tp = await browser.newPage({ viewport: { width: 1280, height: 900 } });
    await signIn(tp, "teacher");
    await tp.getByTestId("sidebar-nav").getByRole("link", { name: "Camp invitations" }).click();
    await expect(tp).toHaveURL(/\/teacher\/camp-invitations$/);
    const row = tp.getByTestId("school-camp-invitations").getByRole("row", { name: new RegExp(camper.firstName) });
    await expect(row).toContainText(campName);
    await expect(row).toContainText("Will attend");
    await expect(row).toContainText("2026-12-20 at 10:30");
    await expect(row).not.toContainText("+250788123456");   // never the family's phone
    await row.getByRole("button", { name: "Letter", exact: true }).click();
    await expect(tp.getByRole("region", { name: new RegExp(`Letter of ${camper.firstName}`) })).toBeVisible({ timeout: 30_000 });
    await tp.close();
  });

  test("6. the dashboard and the invitations list show the answer; the Stream is kept", async () => {
    await pill(sa, "Dashboard").click();
    await selectIn(sa, /^Camp/).selectOption({ label: `${campName} (Physics)` });
    await expect(sa.getByText(/^Confirmed\s*1$/)).toBeVisible();   // the dashboard tile
    await pill(sa, "Invitations").click();
    await sa.getByLabel("Student or reference").fill(camper.firstName);
    const row = sa.getByRole("row", { name: new RegExp(camper.firstName) });
    await expect(row).toContainText("Will attend");
    await expect(row).toContainText("2026-12-20 at 10:30");
    await expect(row).toContainText("Marie Uwase, +250788123456");
    await row.getByLabel("Stream").fill("Stream A");
    await row.getByRole("button", { name: "Save" }).click();
    await expect(row.getByRole("button", { name: "Save" })).toHaveCount(0);
    await sa.reload();
    await pill(sa, "Invitations").click();
    await sa.getByLabel("Student or reference").fill(camper.firstName);
    await expect(sa.getByRole("row", { name: new RegExp(camper.firstName) }).getByLabel("Stream")).toHaveValue("Stream A");
  });

  test("7. notify: tick the student, tell the school, a coach and an address; the coach sees the student; the letters as a ZIP", async ({ browser }) => {
    await pill(sa, "Invitations").click();
    await sa.getByLabel("Student or reference").fill(camper.firstName);
    const row = sa.getByRole("row", { name: new RegExp(camper.firstName) });
    await row.getByLabel(`Tick ${camper.firstName}`, { exact: false }).check();
    const bar = sa.getByTestId("camp-ticked-bar");
    await expect(bar).toContainText("1 student ticked");
    // The ticked letters as one ZIP.
    const download = sa.waitForEvent("download");
    await bar.getByRole("button", { name: /Download letters \(ZIP\)/ }).click();
    expect((await download).suggestedFilename()).toBe("camp-letters.zip");
    // Notify: the school (its own students, school letter), a coach in the LMS and a typed address.
    await bar.getByRole("button", { name: /Notify/ }).click();
    const dialog = sa.getByRole("dialog");
    await expect(dialog.getByLabel(/Their schools/)).toBeChecked();
    await dialog.getByLabel(/People in the LMS/).fill("e2e.coach");
    await dialog.getByRole("button", { name: /Coach/ }).first().click();
    await dialog.getByLabel(/Other e-mail addresses/).fill("partner@example.org");
    await dialog.getByLabel(/Message/).fill("For the camp team.");
    await dialog.getByRole("button", { name: "Send the notice" }).click();
    await expect(sa.getByText(/1 student shared with 1 school, 1 person in the LMS and 1 e-mail address, letters attached\./)).toBeVisible();
    await expect(sa.getByTestId("camp-ticked-bar")).toHaveCount(0);
    // The identical notice again (e.g. after a page refresh): the backend asks first; confirmed, it goes out.
    await row.getByLabel(`Tick ${camper.firstName}`, { exact: false }).check();
    await sa.getByTestId("camp-ticked-bar").getByRole("button", { name: /Notify/ }).click();
    const again = sa.getByRole("dialog");
    await again.getByLabel(/People in the LMS/).fill("e2e.coach");
    await again.getByRole("button", { name: /Coach/ }).first().click();
    await again.getByLabel(/Other e-mail addresses/).fill("partner@example.org");
    await again.getByLabel(/Message/).fill("For the camp team.");
    await again.getByRole("button", { name: "Send the notice" }).click();
    await expect(again.getByTestId("identical-notice")).toContainText("You already sent this same notice");
    await again.getByRole("button", { name: "Send it again" }).click();
    await expect(sa.getByText(/1 student shared with 1 school, 1 person in the LMS and 1 e-mail address, letters attached\./)).toBeVisible();
    // The history.
    await pill(sa, "Notices").click();
    await expect(sa.getByTestId("camp-notice")).toHaveCount(2);   // the notice and the confirmed repeat, nothing more
    const notice = sa.getByTestId("camp-notice").first();
    await expect(notice).toContainText("For the camp team.");
    await expect(notice).toContainText(schoolName);
    await expect(notice).toContainText("partner@example.org");
    await expect(notice.getByRole("button", { name: "Withdraw" })).toHaveCount(1);
    // The coach finds the student under Shared camp invitations, with the letter, never the family's phone.
    const cp = await browser.newPage({ viewport: { width: 1280, height: 900 } });
    await signIn(cp, "coach");
    // The menu item appears once the shared students are loaded (it may be under More).
    await expect(cp.getByTestId("sidebar-nav").first().locator('a[href="/mentor/camp-shared"]')).toHaveCount(1);
    await navigateViaSidebar(cp, "/mentor/camp-shared");
    const shared = cp.getByTestId("shared-camp-invitations");
    await expect(shared).toContainText(camper.firstName);
    await expect(shared).toContainText("For the camp team.");
    await expect(shared).not.toContainText("+250788123456");
    await shared.getByRole("row", { name: new RegExp(camper.firstName) }).getByRole("button", { name: "Letter", exact: true }).click();
    await expect(cp.getByRole("region", { name: new RegExp(`Letter of ${camper.firstName}`) })).toBeVisible({ timeout: 30_000 });
    await cp.close();
  });
});
