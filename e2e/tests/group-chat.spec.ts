/**
 * Group chat (owner 2026-12-19) in the browser, against the real backend: an administrator posts with @all and a
 * choice question; a student answers it, reacts, replies with an @ suggestion (Enter sends) and opens a username's
 * card (no full name for a member); the administrator sees the student's full name on the card and who chose what.
 * Messages show @usernames only. Synthetic data only (a group created for the run).
 */
import { expect, test, type APIRequestContext } from "@playwright/test";
import { ACCOUNTS, passwordOf } from "../support/accounts";
import { withDb } from "../support/db";
import { signIn } from "../support/session";

const API = () => (process.env.E2E_API_URL ?? "http://127.0.0.1:4100").replace(/\/+$/, "");
const RUN = Date.now().toString(36);

async function adminHeaders(request: APIRequestContext) {
  const res = await request.post(`${API()}/api/v1/auth/login`, { data: { username: ACCOUNTS.admin.username, password: passwordOf("admin") } });
  const body = await res.json();
  return { authorization: `Bearer ${body.access_token ?? body.accessToken}` };
}

test.describe("group chat", () => {
  let groupId = "";

  test.beforeAll(async ({ request }) => {
    const ids = await withDb(async (c) => (await c.query(`SELECT id, username FROM "User" WHERE username = ANY($1)`, [[ACCOUNTS.student.username, ACCOUNTS.coach.username]])).rows);
    const res = await request.post(`${API()}/api/v1/admin/communication-groups`, {
      headers: await adminHeaders(request),
      data: { name: `Chat ${RUN}`, memberIds: ids.map((r: { id: string }) => r.id) },
    });
    expect(res.ok(), await res.text()).toBe(true);
    groupId = (await res.json()).id;
  });

  test("post with @all and a choice question; answer, react, reply with a suggestion; member cards", async ({ browser }) => {
    test.setTimeout(180_000);
    // The administrator posts.
    const adminCtx = await browser.newContext();
    const admin = await adminCtx.newPage();
    await signIn(admin, "admin");
    await admin.goto(`/admin/communication-groups/${groupId}?tab=discussions`);
    const composer = admin.getByTestId("chat-composer");
    await composer.getByRole("combobox", { name: "Your message" }).fill(`Hello @all, please choose your camp ${RUN}.`);
    await composer.getByTestId("chat-add-poll").click();
    await composer.getByRole("textbox", { name: "Question", exact: true }).fill("Which camp are you attending?");
    await composer.getByLabel("Option 1").fill("Mathematics Camp");
    await composer.getByLabel("Option 2").fill("Computing Camp");
    await composer.getByTestId("chat-post").click();
    const post = admin.getByTestId("chat-topic").filter({ hasText: RUN });
    await expect(post).toBeVisible({ timeout: 30_000 });
    await expect(post.getByRole("button", { name: "@admin" })).toBeVisible();
    await expect(post.getByTestId("chat-body").getByText("@all")).toBeVisible();
    await expect(post.getByTestId("chat-poll")).toContainText("0 answered");

    // The student answers, reacts and replies.
    const studentCtx = await browser.newContext();
    const student = await studentCtx.newPage();
    await signIn(student, "student");
    await student.goto(`/student/communication-groups/${groupId}?tab=discussions`);
    const seen = student.getByTestId("chat-topic").filter({ hasText: RUN });
    await expect(seen).toBeVisible({ timeout: 30_000 });
    await seen.getByTestId("chat-poll-option").filter({ hasText: "Computing Camp" }).click();
    await expect(seen.getByTestId("chat-poll")).toContainText("1 answered");
    await expect(seen.getByTestId("chat-poll-option").filter({ hasText: "Computing Camp" })).toHaveAttribute("aria-checked", "true");
    await seen.getByTestId("chat-react-add").click();
    await student.getByTestId("chat-react-LIKE").click();
    await expect(seen.getByTestId("chat-reactions").getByRole("button", { name: /Like: 1, including you/ })).toBeVisible();
    await seen.getByTestId("chat-open-replies").click();
    const thread = student.getByTestId("chat-thread");
    const reply = thread.getByRole("combobox", { name: "Your reply" });
    await reply.fill("Thanks @adm");
    await expect(student.getByTestId("chat-tag-suggestions")).toContainText("@admin");
    await reply.press("Enter");          // picks the suggestion
    await expect(reply).toHaveValue("Thanks @admin ");
    await reply.pressSequentially("I chose Computing.");
    await reply.press("Enter");          // sends
    await expect(thread.getByTestId("chat-reply").filter({ hasText: "I chose Computing." })).toBeVisible({ timeout: 30_000 });
    // A member's card: no full name for a member.
    await seen.getByRole("button", { name: "@admin" }).click();
    const card = student.getByTestId("chat-member-card");
    await expect(card).toContainText("@admin");
    await expect(card).not.toContainText("Full name");
    await studentCtx.close();

    // The administrator: the student's card with the full name; who chose what.
    await admin.reload();
    const again = admin.getByTestId("chat-topic").filter({ hasText: RUN });
    await again.getByTestId("chat-open-replies").click();
    await admin.getByTestId("chat-thread").getByRole("button", { name: `@${ACCOUNTS.student.username}` }).first().click();
    await expect(admin.getByTestId("chat-member-card")).toContainText("Full name");
    await admin.keyboard.press("Escape");
    await again.getByRole("button", { name: "Who chose what" }).click();
    await expect(admin.getByTestId("chat-poll-voters")).toContainText(`@${ACCOUNTS.student.username}`);
    await adminCtx.close();
  });
});
