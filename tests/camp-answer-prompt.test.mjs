// Owner 2026-12-22: a student who has not answered a camp invitation must answer before using the portal; a student
// who will attend is reminded to upload the signed parental form. Both only before the deadline.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const { campInvitationsAwaitingAnswer, campInvitationsMissingForm, campPromptHidden } = await import("../lib/camp-invitations/rules.ts");

const NOW = Date.parse("2026-12-22T10:00:00Z");
const inv = (id, o = {}) => ({ id, open: true, confirmationDeadline: "2026-12-22T15:08:00Z", answer: null, parentalForm: { uploaded: false }, ...o });

test("waiting for an answer: open, before the deadline, no answer; soonest deadline first", () => {
  const list = [
    inv("later", { confirmationDeadline: "2026-12-23T15:00:00Z" }),
    inv("answered", { answer: { response: "ATTENDING" } }),
    inv("declined", { answer: { response: "DECLINED" } }),
    inv("closed", { open: false }),
    inv("past", { confirmationDeadline: "2026-12-22T09:59:00Z" }),
    inv("soon"),
  ];
  assert.deepEqual(campInvitationsAwaitingAnswer(list, NOW).map((i) => i.id), ["soon", "later"]);
  assert.deepEqual(campInvitationsAwaitingAnswer(undefined, NOW), []);
  assert.deepEqual(campInvitationsAwaitingAnswer([], NOW), []);
});

test("the form reminder: attending, form missing, before the deadline; never for an older backend without the form", () => {
  const list = [
    inv("a", { answer: { response: "ATTENDING" } }),
    inv("uploaded", { answer: { response: "ATTENDING" }, parentalForm: { uploaded: true } }),
    inv("declined", { answer: { response: "DECLINED" } }),
    inv("pending"),
    inv("past", { answer: { response: "ATTENDING" }, confirmationDeadline: "2026-12-21T15:00:00Z" }),
    inv("old", { answer: { response: "ATTENDING" }, parentalForm: undefined }),
  ];
  assert.deepEqual(campInvitationsMissingForm(list, NOW).map((i) => i.id), ["a"]);
});

test("the prompt stays off the invitation page itself, and covers every other student page", () => {
  assert.equal(campPromptHidden("/student/camp-confirmation/abc"), true);
  assert.equal(campPromptHidden("/student/dashboard"), false);
  assert.equal(campPromptHidden("/student/camp-invitations"), false);
  const shell = readFileSync(new URL("../app/student/components/StudentShell.tsx", import.meta.url), "utf8");
  assert.ok(shell.includes("<CampAnswerPrompt />"));
  const prompt = readFileSync(new URL("../app/components/camp-invitations/CampAnswerPrompt.tsx", import.meta.url), "utf8");
  assert.ok(prompt.includes('aria-modal="true"') && !/onClose|Close<|Later/.test(prompt), "the window cannot be closed (only Sign out, like the other steps)");
});

test("the invitation page: the letter (hidden until the student opens it), then the answer, then the parental form", () => {
  const page = readFileSync(new URL("../app/components/camp-invitations/StudentCampInvitations.tsx", import.meta.url), "utf8");
  assert.ok(page.indexOf('aria-label="Your official letter">') < page.indexOf('aria-label="Your answer"'));
  assert.ok(page.indexOf('aria-label="Your answer"') < page.indexOf("<ParentalFormSection inv={d} />"));
  assert.ok(page.includes("useState(false);") && page.includes("View the letter"), "the letter starts hidden");
  assert.ok(page.includes('href="#answer"') && page.includes('href="#parental-form"'));
  // The list says what is left to do: accept the offer and upload the parental form.
  assert.ok(page.includes("Accept or decline the offer") && page.includes("Upload the Parental Release Form"));
  const prompt = readFileSync(new URL("../app/components/camp-invitations/CampAnswerPrompt.tsx", import.meta.url), "utf8");
  assert.ok(prompt.includes("Accept or decline the offer:") && prompt.includes("Upload the Parental Release Form"));
});
