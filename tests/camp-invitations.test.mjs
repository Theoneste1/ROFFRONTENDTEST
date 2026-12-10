// Olympiad Camp Invitations (owner 2026-12-06): lib/camp-invitations/rules.ts.
import { test } from "node:test";
import assert from "node:assert/strict";
import { KNOWN_FEATURES } from "../lib/api/capabilities.ts";
import { ADMIN_CAMP_INVITATIONS, MENTOR_CAMP_INVITATIONS, STUDENT_CAMP_INVITATIONS } from "../lib/auth/navigation.ts";
import {
  MANAGE, SEND, answerProblems, campInvitationsNavVisible, campTabs, fromKigaliInput, invitationState, studentCampNavVisible, toKigaliInput,
} from "../lib/camp-invitations/rules.ts";

const NEW = { state: "NEW", features: ["campInvitations"], roles: [] };
const OLD = { state: "NEW", features: [], roles: [] };

test("the feature is known; the menu items exist in both portals", () => {
  assert.ok(KNOWN_FEATURES.includes("campInvitations"));
  assert.equal(ADMIN_CAMP_INVITATIONS.href, "/admin/camp-invitations");
  assert.equal(MENTOR_CAMP_INVITATIONS.href, "/mentor/camp-invitations");
});

test("tabs follow the two permissions: senders Send and Responses; managers Template, Camp details and Access", () => {
  assert.deepEqual(campTabs(NEW, new Set([SEND])), ["send", "responses"]);
  assert.deepEqual(campTabs(NEW, new Set([MANAGE])), ["template", "camps", "access"]);
  assert.deepEqual(campTabs(NEW, new Set([MANAGE, SEND])), ["send", "responses", "template", "camps", "access"]);
  // Nothing without a permission, while permissions are unknown, or on an older backend.
  assert.deepEqual(campTabs(NEW, new Set(["users.manage"])), []);
  assert.deepEqual(campTabs(NEW, null), []);
  assert.deepEqual(campTabs(OLD, new Set([MANAGE, SEND])), []);
  assert.equal(campInvitationsNavVisible(NEW, new Set([SEND])), true);
  assert.equal(campInvitationsNavVisible(NEW, new Set()), false);
});

test("an invitation's state for the sender", () => {
  assert.deepEqual(invitationState(null), { label: "Not sent", tone: "gray" });
  assert.equal(invitationState({ studentDelivery: "FAILED", teacherDeliveries: [], response: "PENDING" }).label, "E-mail failed");
  assert.equal(invitationState({ studentDelivery: "SENT", teacherDeliveries: ["FAILED"], response: "PENDING" }).label, "Coordinator copy failed");
  assert.equal(invitationState({ studentDelivery: "SENT", teacherDeliveries: ["SENT"], response: "ATTENDING" }).label, "Will attend");
  assert.equal(invitationState({ studentDelivery: "SENT", teacherDeliveries: [], response: "DECLINED" }).label, "Declined");
  assert.equal(invitationState({ studentDelivery: "PENDING", teacherDeliveries: [], response: "PENDING" }).label, "Queued");
});

test("the student's answer: attending needs the arrival date and time and a phone (theirs or a guardian's)", () => {
  assert.deepEqual(answerProblems({ attending: false }), []);
  // Attending: the arrival and the parent's or guardian's name and phone (owner 2026-12-10); the student's phone is optional.
  assert.deepEqual(answerProblems({ attending: true }), ["arrivalDate", "arrivalTime", "guardianName", "guardianPhone"]);
  assert.deepEqual(answerProblems({ attending: true, arrivalDate: "2026-12-07", arrivalTime: "09:05", guardianName: "Marie", guardianPhone: "+250788" }), []);
  assert.deepEqual(answerProblems({ attending: true, arrivalDate: "2026-12-07", arrivalTime: "09:05", contactPhone: "0788" }), ["guardianName", "guardianPhone"]);
  assert.deepEqual(answerProblems({ attending: true, arrivalDate: "7/12", arrivalTime: "9am", guardianName: "M", guardianPhone: "0788" }), ["arrivalDate", "arrivalTime"]);
});

test("the deadline is entered and shown in Kigali time (UTC+2)", () => {
  assert.equal(toKigaliInput("2026-12-04T21:59:00.000Z"), "2026-12-04T23:59");
  assert.equal(fromKigaliInput("2026-12-04T23:59"), "2026-12-04T21:59:00.000Z");
  assert.equal(fromKigaliInput("not a date"), null);
  assert.equal(toKigaliInput(null), "");
});

test("the private link: the code comes only from the fragment (#token=), well formed", async () => {
  const { parseLinkToken } = await import("../lib/camp-invitations/rules.ts");
  const code = "A".repeat(20) + "b_c-" + "9".repeat(19);   // 43 characters
  assert.equal(parseLinkToken(`#token=${code}`), code);
  assert.equal(parseLinkToken(`token=${code}`), code);
  assert.equal(parseLinkToken(""), "");
  assert.equal(parseLinkToken("#token=short"), "");
  assert.equal(parseLinkToken(`#token=${code}'--`), "");
  assert.equal(parseLinkToken("#other=1"), "");
});

test("the private link: the code is removed from the address at once; a ?token= query is never used and is removed", async () => {
  const { takeLinkToken } = await import("../lib/camp-invitations/rules.ts");
  const code = "x".repeat(43);
  const fake = (search, hash) => {
    const calls = [];
    return { calls, win: { location: { pathname: "/camp/confirm", search, hash }, history: { state: { k: 1 }, replaceState: (s, u, url) => calls.push([s, url]) } } };
  };
  let f = fake("", `#token=${code}`);
  assert.equal(takeLinkToken(f.win), code);
  assert.deepEqual(f.calls, [[{ k: 1 }, "/camp/confirm"]]);   // no fragment left; the history state is kept
  f = fake(`?token=${code}`, "");
  assert.equal(takeLinkToken(f.win), "");                     // a query code would have reached the server: never used
  assert.deepEqual(f.calls, [[{ k: 1 }, "/camp/confirm"]]);
  f = fake("?lang=en&token=abc", "");
  takeLinkToken(f.win);
  assert.deepEqual(f.calls, [[{ k: 1 }, "/camp/confirm?lang=en"]]);
  f = fake("", "");
  assert.equal(takeLinkToken(f.win), "");
  assert.deepEqual(f.calls, []);                              // nothing to remove: the address is not touched
});

test("Sidebar Menu Management: the Camp Invitations menu is in both catalogues, can be hidden per role, and hiding removes it", async () => {
  const { SIDEBAR_CATALOGUE, effectiveHidden, hiddenToSave, protectedMenus, withoutHidden } = await import("../lib/navigation/sidebar-visibility.ts");
  for (const [portal, nav] of [["/admin", ADMIN_CAMP_INVITATIONS], ["/mentor", MENTOR_CAMP_INVITATIONS]]) {
    assert.ok(SIDEBAR_CATALOGUE[portal].some((i) => i.href === nav.href), `${nav.href} in the ${portal} catalogue`);
    assert.ok(!protectedMenus(portal).includes(nav.href), "not a protected menu");
    assert.deepEqual(hiddenToSave(portal, new Set([nav.href])), [nav.href]);
    const items = [{ href: `${portal}/dashboard` }, { href: nav.href }];
    assert.deepEqual(withoutHidden(items, effectiveHidden([nav.href], portal)).map((i) => i.href), [`${portal}/dashboard`]);
  }
});

test("the student's Camp invitations item (owner 2026-12-10): the portal feature AND an invitation, or the page open", () => {
  const PORTAL = { state: "NEW", features: ["campInvitations", "studentCampInvitations"], roles: [] };
  assert.ok(KNOWN_FEATURES.includes("studentCampInvitations"));
  assert.equal(STUDENT_CAMP_INVITATIONS.href, "/student/camp-invitations");
  assert.equal(studentCampNavVisible(PORTAL, 1, false), true);
  assert.equal(studentCampNavVisible(PORTAL, 0, false), false);   // never an empty menu
  assert.equal(studentCampNavVisible(PORTAL, 0, true), true);     // reached from the notification or the e-mail
  assert.equal(studentCampNavVisible(NEW, 3, true), false);       // an older backend: the e-mail link only
  assert.equal(studentCampNavVisible(null, 3, true), false);
});
