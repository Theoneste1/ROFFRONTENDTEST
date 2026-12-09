// Predefined e-mails (owner 2026-12-09): lib/predefined-emails/rules.ts and the menus.
import { test } from "node:test";
import assert from "node:assert/strict";
import { KNOWN_FEATURES } from "../lib/api/capabilities.ts";
import { GLOBAL_GRANTS, grantNeedsCourseDivision } from "../lib/admin-ops/overrides.ts";
import { ADMIN_PREDEFINED_EMAILS, MENTOR_PREDEFINED_EMAILS, TEACHER_PREDEFINED_EMAILS } from "../lib/auth/navigation.ts";
import {
  DELIVERY_STATUS, MANAGE, SEND, SENDING_STATUS, SOURCE_LABEL, addPerson, addSchool, addTyped, allDistricts, applyMark, emptyRecipients,
  finalRecipients, isValidEmail, newIdempotencyKey, parseAddresses, predefinedAccess, predefinedEmailsNavVisible, rejectedAddresses,
  removeAddress, removeSchool, sendingOpen, toSendRecipients, toggleSchoolAddress,
} from "../lib/predefined-emails/rules.ts";

const NEW = { state: "NEW", features: ["predefinedEmails"], roles: [] };
const OLD = { state: "NEW", features: [], roles: [] };

test("the feature and the permission are known; the menus exist in the three portals", () => {
  assert.ok(KNOWN_FEATURES.includes("predefinedEmails"));
  assert.equal(MANAGE, "email.bulkSend");
  assert.equal(SEND, "emails.sendPredefined");
  assert.ok(GLOBAL_GRANTS.includes(SEND));
  assert.equal(grantNeedsCourseDivision("GRANT", SEND), false);
  assert.equal(ADMIN_PREDEFINED_EMAILS.href, "/admin/predefined-emails");
  assert.equal(MENTOR_PREDEFINED_EMAILS.href, "/mentor/predefined-emails");
  assert.equal(TEACHER_PREDEFINED_EMAILS.href, "/teacher/predefined-emails");
  assert.equal(MENTOR_PREDEFINED_EMAILS.label, "Send e-mails");
});

test("menus: Administrators with either permission; coaches and teachers only with the sending permission; never without the feature", () => {
  assert.equal(predefinedEmailsNavVisible(NEW, new Set([MANAGE]), "admin"), true);
  assert.equal(predefinedEmailsNavVisible(NEW, new Set([SEND]), "admin"), true);
  assert.equal(predefinedEmailsNavVisible(NEW, new Set(["users.manage"]), "admin"), false);
  assert.equal(predefinedEmailsNavVisible(NEW, new Set([SEND]), "mentor"), true);
  assert.equal(predefinedEmailsNavVisible(NEW, new Set([MANAGE]), "mentor"), false);
  assert.equal(predefinedEmailsNavVisible(NEW, new Set([SEND]), "teacher"), true);
  assert.equal(predefinedEmailsNavVisible(NEW, new Set(), "teacher"), false);
  assert.equal(predefinedEmailsNavVisible(OLD, new Set([MANAGE, SEND]), "admin"), false);
  assert.equal(predefinedEmailsNavVisible(null, new Set([SEND]), "mentor"), false);
  assert.equal(predefinedEmailsNavVisible(NEW, null, "admin"), false);
  assert.deepEqual(predefinedAccess(NEW, new Set([MANAGE, SEND])), { manage: true, send: true });
});

test("Sidebar Menu Management lists the three menus, and help covers the pages", async () => {
  const { SIDEBAR_CATALOGUE } = await import("../lib/navigation/sidebar-visibility.ts");
  for (const [portal, nav] of [["/admin", ADMIN_PREDEFINED_EMAILS], ["/mentor", MENTOR_PREDEFINED_EMAILS], ["/teacher", TEACHER_PREDEFINED_EMAILS]]) {
    assert.ok(SIDEBAR_CATALOGUE[portal].some((i) => i.href === nav.href), `${nav.href} in the ${portal} catalogue`);
  }
  const { topicFor } = await import("../lib/help/rules.ts");
  assert.ok(topicFor("ADMIN", "/admin/predefined-emails"));
  assert.equal(topicFor("ADMIN", "/admin/predefined-emails/send").id, topicFor("ADMIN", "/admin/predefined-emails").id);
  assert.ok(topicFor("COACH", "/mentor/predefined-emails"));
  assert.ok(topicFor("HEAD_COACH", "/mentor/predefined-emails"));
  assert.ok(topicFor("TEACHER", "/teacher/predefined-emails"));
});

test("labels in plain words for every address source and status", () => {
  assert.deepEqual(Object.keys(SOURCE_LABEL).sort(), ["CONTACT", "COORDINATOR", "HEAD_TEACHER", "MAIN_TEACHER", "SCHOOL", "TEACHER"]);
  assert.equal(SOURCE_LABEL.SCHOOL, "School e-mail");
  assert.equal(SOURCE_LABEL.COORDINATOR, "Coordinating teacher");
  assert.equal(SOURCE_LABEL.HEAD_TEACHER, "Head teacher");
  for (const s of ["PENDING", "IN_PROGRESS", "COMPLETED", "PARTIAL_FAILURE", "FAILED"]) assert.ok(SENDING_STATUS[s].label, s);
  for (const s of ["PENDING", "SENT", "FAILED"]) assert.ok(DELIVERY_STATUS[s].label, s);
  assert.equal(sendingOpen("PENDING"), true);
  assert.equal(sendingOpen("IN_PROGRESS"), true);
  assert.equal(sendingOpen("PARTIAL_FAILURE"), false);
});

test("addresses: valid ones only, split on commas, semicolons and new lines, each once, names kept", () => {
  for (const ok of ["a@b.rw", "first.last+tag@school.ac.rw", "X_Y@sub.domain.com"]) assert.equal(isValidEmail(ok), true, ok);
  for (const bad of ["", "a@b", "a b@c.rw", "@c.rw", "a@.rw", "a@b.", "a@@b.rw", "a@-b.rw"]) assert.equal(isValidEmail(bad), false, bad);
  const r = parseAddresses("one@a.rw, Two@A.rw\nthree@b.rw; not-an-address\n\n ONE@a.rw ,Jane Uwase <jane@c.rw>, \"Head\" <head@d.rw>, mailto:m@e.rw");
  assert.deepEqual(r.valid, [
    { email: "one@a.rw", name: null },
    { email: "Two@A.rw", name: null },
    { email: "three@b.rw", name: null },
    { email: "jane@c.rw", name: "Jane Uwase" },
    { email: "head@d.rw", name: "Head" },
    { email: "m@e.rw", name: null },
  ]);
  assert.deepEqual(r.invalid, ["not-an-address"]);
  assert.deepEqual(parseAddresses("  \n , "), { valid: [], invalid: [] });
});

const SCHOOL = {
  id: "s1", name: "GS Kigali",
  addresses: [
    { email: "info@gs.rw", name: null, source: "SCHOOL" },
    { email: "main@gs.rw", name: "Main T", source: "MAIN_TEACHER" },
    { email: "Shared@X.rw", name: "Coordinator", source: "COORDINATOR" },
  ],
};

test("the final list: school addresses ticked by default, then people, then typed; each address once", () => {
  let s = addSchool(emptyRecipients(), SCHOOL);
  s = addPerson(s, { id: "u1", name: "Alice", email: "shared@x.rw", school: "GS Kigali" });
  s = addPerson(s, { id: "u2", name: "Bob", email: "bob@x.rw", school: null });
  s = addPerson(s, { id: "u2", name: "Bob", email: "bob@x.rw", school: null }); // twice: once
  s = addTyped(s, [{ email: "BOB@x.rw", name: null }, { email: "new@y.rw", name: "New" }]);
  s = addTyped(s, [{ email: "new@Y.rw", name: null }]); // already typed
  const list = finalRecipients(s);
  assert.deepEqual(list.map((r) => r.email), ["info@gs.rw", "main@gs.rw", "Shared@X.rw", "bob@x.rw", "new@y.rw"]);
  const shared = list[2];
  assert.equal(shared.name, "Coordinator");
  assert.equal(shared.schoolId, "s1");
  assert.deepEqual(shared.from, ["Coordinating teacher", "LMS account"]);
  assert.deepEqual(list[3].from, ["LMS account", "Typed"]);
  assert.deepEqual(toSendRecipients(list), [
    { email: "info@gs.rw", schoolId: "s1" },
    { email: "main@gs.rw", name: "Main T", schoolId: "s1" },
    { email: "Shared@X.rw", name: "Coordinator", schoolId: "s1" },
    { email: "bob@x.rw", name: "Bob" },
    { email: "new@y.rw", name: "New" },
  ]);
});

test("unticking, removing an address everywhere, removing and re-adding a school", () => {
  let s = addSchool(emptyRecipients(), SCHOOL);
  s = toggleSchoolAddress(s, "s1", "INFO@gs.rw");
  assert.deepEqual(finalRecipients(s).map((r) => r.email), ["main@gs.rw", "Shared@X.rw"]);
  s = toggleSchoolAddress(s, "s1", "info@gs.rw");
  assert.equal(finalRecipients(s).length, 3);
  // An address in a school, a person and typed: removed from the list wherever it came from.
  s = addPerson(s, { id: "u1", name: "Alice", email: "shared@x.rw", school: null });
  s = addTyped(s, [{ email: "SHARED@x.rw", name: null }]);
  s = removeAddress(s, "shared@X.RW");
  assert.deepEqual(finalRecipients(s).map((r) => r.email), ["info@gs.rw", "main@gs.rw"]);
  assert.deepEqual(s.schools[0].unticked, ["shared@x.rw"]);
  assert.equal(s.people.length, 0);
  assert.equal(s.typed.length, 0);
  // Re-adding the school ticks everything again (fresh addresses), in its place.
  s = addSchool(s, { id: "s2", name: "Other", addresses: [{ email: "o@o.rw", name: null, source: "TEACHER" }] });
  s = addSchool(s, SCHOOL);
  assert.deepEqual(s.schools.map((x) => x.id), ["s1", "s2"]);
  assert.equal(finalRecipients(s).length, 4);
  s = removeSchool(s, "s1");
  assert.deepEqual(finalRecipients(s).map((r) => r.email), ["o@o.rw"]);
});

test("the backend's refusals point at the addresses sent", () => {
  const sent = [{ email: "a@a.rw" }, { email: "b@b" }, { email: "c@c" }];
  assert.deepEqual(rejectedAddresses({ "recipients[1].email": "not valid", "recipients[2].email": "not valid", other: "x" }, sent), ["b@b", "c@c"]);
  assert.deepEqual(rejectedAddresses(null, sent), []);
  assert.deepEqual(rejectedAddresses({ "recipients[9].email": "x" }, sent), []);
});

test("districts of the official list, sorted and once; an idempotency key is a UUID", () => {
  assert.deepEqual(allDistricts([
    { province: "Kigali", districts: [{ district: "Nyarugenge", sectors: [] }, { district: "Gasabo", sectors: [] }] },
    { province: "North", districts: [{ district: "Musanze", sectors: [] }, { district: "Gasabo", sectors: [] }] },
  ]), ["Gasabo", "Musanze", "Nyarugenge"]);
  assert.deepEqual(allDistricts(undefined), []);
  const k = newIdempotencyKey();
  assert.match(k, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  assert.notEqual(k, newIdempotencyKey());
});

test("the body toolbar inserts the marks of the body format", () => {
  // Bold: around the selection, or a placeholder selected.
  assert.deepEqual(applyMark("Hello world", 6, 11, "bold"), { text: "Hello **world**", selectionStart: 8, selectionEnd: 13 });
  const b = applyMark("Hi ", 3, 3, "bold");
  assert.equal(b.text, "Hi **bold text**");
  assert.equal(b.text.slice(b.selectionStart, b.selectionEnd), "bold text");
  // Line marks apply to every selected line, replacing another line mark.
  assert.equal(applyMark("a\nb\nc", 0, 3, "bullet").text, "- a\n- b\nc");
  assert.equal(applyMark("a\nb", 0, 3, "numbered").text, "1. a\n2. b");
  assert.equal(applyMark("x\n- item", 4, 4, "heading").text, "x\n## item");
  assert.equal(applyMark("first\nsecond", 8, 8, "note").text, "first\n> second");
  // Link: the selected words become the text, the address is selected to type.
  const l = applyMark("see here", 4, 8, "link");
  assert.equal(l.text, "see [here](https://)");
  assert.equal(l.text.slice(l.selectionStart, l.selectionEnd), "https://");
  assert.equal(applyMark("https://rof.rw", 0, 14, "link").text, "[link text](https://rof.rw)");
  // Blocks go on their own lines with blank lines around.
  assert.equal(applyMark("above", 5, 5, "separator").text, "above\n\n---");
  const t = applyMark("intro\n\nend", 6, 6, "table");
  assert.equal(t.text, "intro\n\n| Column 1 | Column 2 |\n|---|---|\n| Cell | Cell |\n\nend");
  assert.equal(t.text.slice(t.selectionStart, t.selectionEnd), "Column 1");
  assert.equal(applyMark("", 0, 0, "separator").text, "---");
});
