// December Camp management (owner 2026-12-06/10/11): lib/camp-invitations/rules.ts.
import { test } from "node:test";
import assert from "node:assert/strict";
import { KNOWN_FEATURES } from "../lib/api/capabilities.ts";
import { ADMIN_CAMP_INVITATIONS, MENTOR_CAMP_INVITATIONS, MENTOR_CAMP_SHARED, STUDENT_CAMP_INVITATIONS, TEACHER_CAMP_INVITATIONS } from "../lib/auth/navigation.ts";
import {
  MANAGE, SEND, SELECT, answerProblems, arrivalOf, campInvitationsNavVisible, campTabs, fromKigaliInput, invitationState, parsePeriods, parseRecipients,
  schoolCampNavVisible, sharedCampNavVisible, studentCampNavVisible, toKigaliInput, EMAIL_KIND_LABEL, MAX_ATTACHED_LETTERS, MAX_ZIP_LETTERS,
} from "../lib/camp-invitations/rules.ts";
import { newRequestKey } from "../lib/camp-invitations/request-key.ts";

const NEW = { state: "NEW", features: ["campInvitations", "campManagement", "studentCampInvitations"], roles: [] };
const OLD = { state: "NEW", features: ["campInvitations"], roles: [] };
const EXACT = { arrivalMode: "EXACT_TIME", arrivalPeriods: [] };
const PERIODS = { arrivalMode: "PERIODS", arrivalPeriods: ["Morning (8:00–12:00)", "Afternoon (12:00–17:00)"] };

test("the features are known; the menu items exist in every portal", () => {
  for (const f of ["campInvitations", "campManagement", "studentCampInvitations"]) assert.ok(KNOWN_FEATURES.includes(f), f);
  assert.deepEqual([ADMIN_CAMP_INVITATIONS.label, ADMIN_CAMP_INVITATIONS.href], ["Camps", "/admin/camp-invitations"]);
  assert.equal(MENTOR_CAMP_INVITATIONS.href, "/mentor/camp-invitations");
  assert.equal(STUDENT_CAMP_INVITATIONS.href, "/student/camp-invitations");
  assert.equal(TEACHER_CAMP_INVITATIONS.href, "/teacher/camp-invitations");
});

test("tabs follow the two permissions: senders Dashboard, Select, Review & publish, Invitations; managers Camps, Letter text, Access", () => {
  assert.deepEqual(campTabs(NEW, new Set([SEND])), ["dashboard", "list", "select", "publish", "invitations", "notices"]);
  assert.deepEqual(campTabs(NEW, new Set([MANAGE])), ["camps", "template", "access"]);
  assert.deepEqual(campTabs(NEW, new Set([MANAGE, SEND])), ["dashboard", "list", "select", "publish", "invitations", "notices", "camps", "template", "access"]);
  // Nothing without a permission, while permissions are unknown, or on an older backend (without campManagement).
  assert.deepEqual(campTabs(NEW, new Set(["users.manage"])), []);
  assert.deepEqual(campTabs(NEW, null), []);
  assert.deepEqual(campTabs(OLD, new Set([MANAGE, SEND])), []);
  assert.equal(campInvitationsNavVisible(NEW, new Set([SEND])), true);
  assert.equal(campInvitationsNavVisible(OLD, new Set([SEND])), false);
  // Owner 2026-12-27: a chosen Coach with "select students only" sees just Select students (and the menu item).
  assert.deepEqual(campTabs(NEW, new Set([SELECT])), ["select"]);
  assert.deepEqual(campTabs(NEW, new Set([SEND, SELECT])), ["dashboard", "list", "select", "publish", "invitations", "notices"]);
  assert.equal(campInvitationsNavVisible(NEW, new Set([SELECT])), true);
});

test("the students' and the teachers' menu items: the feature AND an invitation, or the page open", () => {
  assert.equal(studentCampNavVisible(NEW, 1, false), true);
  assert.equal(studentCampNavVisible(NEW, 0, false), false);
  assert.equal(studentCampNavVisible(NEW, 0, true), true);
  assert.equal(studentCampNavVisible(OLD, 3, true), false);
  assert.equal(schoolCampNavVisible(NEW, 2, false), true);
  assert.equal(schoolCampNavVisible(NEW, 0, false), false);
  assert.equal(schoolCampNavVisible(OLD, 2, false), false);
  // Shared camp invitations (owner 2026-12-11): coaches and staff with students shared in a notice (or on the page).
  assert.equal(MENTOR_CAMP_SHARED.href, "/mentor/camp-shared");
  assert.equal(sharedCampNavVisible(NEW, 3, false), true);
  assert.equal(sharedCampNavVisible(NEW, 0, false), false);
  assert.equal(sharedCampNavVisible(NEW, 0, true), true);
  assert.equal(sharedCampNavVisible(OLD, 3, false), false);
  // The backend's limits and the notice e-mail's label.
  assert.deepEqual([MAX_ATTACHED_LETTERS, MAX_ZIP_LETTERS, EMAIL_KIND_LABEL.NOTICE], [30, 300, "Notice"]);
});

test("an invitation's state for staff", () => {
  const s = (status, emailState, response) => invitationState({ status, emailState, response }).label;
  assert.equal(s("ASSIGNED", "NONE", "PENDING"), "Assigned (not sent)");
  assert.equal(s("QUEUED", "NONE", "PENDING"), "Being sent");
  assert.equal(s("PUBLISHED", "SENT", "ATTENDING"), "Will attend");
  assert.equal(s("PUBLISHED", "FAILED", "DECLINED"), "Declined");
  assert.equal(s("PUBLISHED", "FAILED", "PENDING"), "E-mail failed");
  assert.equal(s("PUBLISHED", "NONE", "PENDING"), "No e-mail address");
  assert.equal(s("PUBLISHED", "SENT", "PENDING"), "Awaiting answer");
});

test("the student's answer: the arrival as the camp asks for it and the parent's contacts; a reason to decline", () => {
  const parent = { guardianName: "Marie", guardianPhone: "+250788" };
  assert.deepEqual(answerProblems({ attending: false }, EXACT), ["declineReason"]);
  assert.deepEqual(answerProblems({ attending: false, declineReason: "Family event" }, EXACT), []);
  assert.deepEqual(answerProblems({ attending: true }, EXACT), ["arrivalDate", "arrivalTime", "guardianName", "guardianPhone"]);
  assert.deepEqual(answerProblems({ attending: true, arrivalDate: "2026-12-20", arrivalTime: "09:05", ...parent }, EXACT), []);
  assert.deepEqual(answerProblems({ attending: true, arrivalDate: "2026-12-20", arrivalTime: "09:05", ...parent }, PERIODS), ["arrivalPeriod"]);
  assert.deepEqual(answerProblems({ attending: true, arrivalDate: "2026-12-20", arrivalPeriod: "Evening", ...parent }, PERIODS), ["arrivalPeriod"]);
  assert.deepEqual(answerProblems({ attending: true, arrivalDate: "2026-12-20", arrivalPeriod: "Morning (8:00–12:00)", ...parent }, PERIODS), []);
  assert.equal(arrivalOf({ arrivalDate: "2026-12-20", arrivalTime: "10:30", arrivalPeriod: null }), "2026-12-20 at 10:30");
  assert.equal(arrivalOf({ arrivalDate: "2026-12-20", arrivalTime: null, arrivalPeriod: "Morning (8:00–12:00)" }), "2026-12-20, Morning (8:00–12:00)");
  assert.equal(arrivalOf({ arrivalDate: null, arrivalTime: null, arrivalPeriod: null }), "—");
});

test("arrival periods and school recipients typed by staff", () => {
  assert.deepEqual(parsePeriods("Morning\n\n Afternoon \nMorning"), ["Morning", "Afternoon"]);
  assert.deepEqual(parseRecipients("Head@School.rw, office@school.rw\nnot-an-email; head@school.rw"), { emails: ["head@school.rw", "office@school.rw"], invalid: ["not-an-email"] });
  assert.deepEqual(parseRecipients(""), { emails: [], invalid: [] });
});

test("the deadline is entered and shown in Kigali time (UTC+2)", () => {
  assert.equal(toKigaliInput("2026-12-04T21:59:00.000Z"), "2026-12-04T23:59");
  assert.equal(fromKigaliInput("2026-12-04T23:59"), "2026-12-04T21:59:00.000Z");
  assert.equal(fromKigaliInput("not a date"), null);
  assert.equal(toKigaliInput(null), "");
});

test("a notice's one-time key: a new UUID v4 each time (the backend never sends twice for one key)", () => {
  const keys = new Set(Array.from({ length: 50 }, () => newRequestKey()));
  assert.equal(keys.size, 50);
  for (const k of keys) assert.match(k, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
});
