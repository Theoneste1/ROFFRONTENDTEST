// Olympiad Camp Invitations (owner 2026-12-06): lib/camp-invitations/rules.ts.
import { test } from "node:test";
import assert from "node:assert/strict";
import { KNOWN_FEATURES } from "../lib/api/capabilities.ts";
import { ADMIN_CAMP_INVITATIONS, MENTOR_CAMP_INVITATIONS } from "../lib/auth/navigation.ts";
import {
  MANAGE, SEND, answerProblems, campInvitationsNavVisible, campTabs, fromKigaliInput, invitationState, toKigaliInput,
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
  assert.deepEqual(answerProblems({ attending: true }), ["arrivalDate", "arrivalTime", "contactPhone"]);
  assert.deepEqual(answerProblems({ attending: true, arrivalDate: "2026-12-07", arrivalTime: "09:05", guardianPhone: "+250788" }), []);
  assert.deepEqual(answerProblems({ attending: true, arrivalDate: "7/12", arrivalTime: "9am", contactPhone: "0788" }), ["arrivalDate", "arrivalTime"]);
});

test("the deadline is entered and shown in Kigali time (UTC+2)", () => {
  assert.equal(toKigaliInput("2026-12-04T21:59:00.000Z"), "2026-12-04T23:59");
  assert.equal(fromKigaliInput("2026-12-04T23:59"), "2026-12-04T21:59:00.000Z");
  assert.equal(fromKigaliInput("not a date"), null);
  assert.equal(toKigaliInput(null), "");
});
