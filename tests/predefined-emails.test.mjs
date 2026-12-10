// Predefined e-mails (owner 2026-12-09): lib/predefined-emails/rules.ts and the menus.
import { test } from "node:test";
import assert from "node:assert/strict";
import { KNOWN_FEATURES } from "../lib/api/capabilities.ts";
import { GLOBAL_GRANTS, grantNeedsCourseDivision } from "../lib/admin-ops/overrides.ts";
import { ADMIN_PREDEFINED_EMAILS, MENTOR_PREDEFINED_EMAILS, TEACHER_PREDEFINED_EMAILS } from "../lib/auth/navigation.ts";
import {
  DELIVERY_STATUS, GROUPS, LARGE_SENDING, LIST_STEP, MANAGE, MAX_RECIPIENTS, MAX_SIGNATURE, SEND, SENDING_STATUS, SOURCE_LABEL, addGroup, addPerson,
  addSchool, addTyped, allDistricts, applyMark, emptyRecipients, finalRecipients, groupsInList, isValidEmail, listWindow, newIdempotencyKey,
  parseAddresses, predefinedAccess, predefinedEmailsNavVisible, rejectedAddresses, removeAddress, removeGroup, removeSchool, sendConfirmation,
  GROUP_DESCRIPTION_MAX, GROUP_NAME_MAX, MAX_MEMBERS_PER_ADD, addedMessage, customGroupProblem, filterMembers, isCustomGroupKey,
  memberErrors, memberKind, prepareMembers, splitGroups, normalizeSignature, sendingOpen, signaturePreviewEmail, signatureProblem, toSendRecipients, toggleSchoolAddress,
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
  assert.deepEqual(predefinedAccess(NEW, new Set([MANAGE, SEND])), { manage: true, send: true, groups: false });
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

test("groups: the permission, and the tab only with both sending and group access", () => {
  assert.equal(GROUPS, "emails.sendToGroups");
  assert.ok(GLOBAL_GRANTS.includes(GROUPS));
  assert.equal(grantNeedsCourseDivision("GRANT", GROUPS), false);
  assert.equal(MAX_RECIPIENTS, 10_000);
  assert.deepEqual(predefinedAccess(NEW, new Set([SEND, GROUPS])), { manage: false, send: true, groups: true });
  assert.equal(predefinedAccess(NEW, new Set([GROUPS])).groups, false);
  assert.equal(predefinedAccess(NEW, new Set([SEND])).groups, false);
  assert.equal(predefinedAccess(OLD, new Set([SEND, GROUPS])).groups, false);
  assert.equal(predefinedAccess(NEW, null).groups, false);
});

const TEACHERS = {
  key: "TEACHERS", label: "All teachers",
  addresses: [
    { email: "t1@s.rw", name: "T One", source: "TEACHERS" },
    { email: "Shared@X.rw", name: null, source: "TEACHERS" },
  ],
};
const SUBSCRIBERS = {
  key: "SUBSCRIBERS", label: "News subscribers",
  addresses: [
    { email: "sub@n.rw", name: null, source: "SUBSCRIBERS", subscriberId: "sb-1" },
    { email: "T1@S.RW", name: null, source: "SUBSCRIBERS", subscriberId: "sb-2" },
  ],
};

test("groups merge into the final list once each, keep the subscriber, and come out again", () => {
  let s = addSchool(emptyRecipients(), SCHOOL);
  s = addGroup(s, TEACHERS);
  s = addGroup(s, SUBSCRIBERS);
  let list = finalRecipients(s);
  assert.deepEqual(list.map((r) => r.email), ["info@gs.rw", "main@gs.rw", "Shared@X.rw", "t1@s.rw", "sub@n.rw"]);
  assert.deepEqual(list[2].from, ["Coordinating teacher", "All teachers"]);
  // In two groups: once, with both labels and the subscriber filled in.
  assert.deepEqual(list[3].from, ["All teachers", "News subscribers"]);
  assert.equal(list[3].subscriberId, "sb-2");
  assert.deepEqual(toSendRecipients(list).slice(3), [
    { email: "t1@s.rw", name: "T One", subscriberId: "sb-2" },
    { email: "sub@n.rw", subscriberId: "sb-1" },
  ]);
  assert.deepEqual(groupsInList(s), ["All teachers", "News subscribers"]);
  // Adding a group again replaces it in its place.
  s = addGroup(s, { ...TEACHERS, addresses: [TEACHERS.addresses[0]] });
  assert.deepEqual(s.groups.map((g) => g.key), ["TEACHERS", "SUBSCRIBERS"]);
  // Removing one address takes it out of every group.
  s = addGroup(s, TEACHERS);
  s = removeAddress(s, "t1@s.rw");
  assert.deepEqual(finalRecipients(s).map((r) => r.email), ["info@gs.rw", "main@gs.rw", "Shared@X.rw", "sub@n.rw"]);
  // Remove group: its addresses go, unless they also came from elsewhere.
  s = removeGroup(s, "TEACHERS");
  list = finalRecipients(s);
  assert.deepEqual(list.map((r) => r.email), ["info@gs.rw", "main@gs.rw", "Shared@X.rw", "sub@n.rw"]);
  assert.deepEqual(list[2].from, ["Coordinating teacher"]);
  // A group with every address removed is no longer named.
  s = removeAddress(s, "sub@n.rw");
  assert.deepEqual(groupsInList(s), []);
  assert.deepEqual(emptyRecipients().groups, []);
});

test("a list of 10,000 merges quickly and is rendered a page at a time", () => {
  const big = { key: "ALL_PEOPLE", label: "Everyone in the LMS", addresses: Array.from({ length: 10_000 }, (_, i) => ({ email: `p${i}@lms.rw`, name: null, source: "ALL_PEOPLE" })) };
  const students = { key: "STUDENTS", label: "All students", addresses: big.addresses.slice(0, 4000).map((a) => ({ ...a, email: a.email.toUpperCase(), source: "STUDENTS" })) };
  const t = Date.now();
  const list = finalRecipients(addGroup(addGroup(emptyRecipients(), big), students));
  assert.equal(list.length, 10_000);
  assert.ok(Date.now() - t < 1000);
  assert.equal(LIST_STEP, 200);
  assert.deepEqual(listWindow(10_000, 0), { end: 200, remaining: 9800, next: 200 });
  assert.deepEqual(listWindow(10_000, 400), { end: 400, remaining: 9600, next: 200 });
  assert.deepEqual(listWindow(450, 400), { end: 400, remaining: 50, next: 50 });
  assert.deepEqual(listWindow(450, 450), { end: 450, remaining: 0, next: 0 });
  assert.deepEqual(listWindow(30, 0), { end: 30, remaining: 0, next: 0 });
  assert.deepEqual(listWindow(30, 600), { end: 30, remaining: 0, next: 0 }); // after a narrower search
  assert.deepEqual(listWindow(0, 0), { end: 0, remaining: 0, next: 0 });
});

test("the confirmation says how many people, names the groups, and warns that large sendings take time", () => {
  assert.deepEqual(sendConfirmation({ emailName: "Q&A", recipients: 1, documents: 0, groups: [] }), [
    "1 person will receive “Q&A”.",
    "Each address receives it once. This cannot be undone.",
  ]);
  const small = sendConfirmation({ emailName: "Q&A", recipients: 12, documents: 2, groups: [] });
  assert.equal(small[0], "12 people will receive “Q&A”, with 2 documents.");
  assert.equal(small.length, 2);
  const big = sendConfirmation({ emailName: "News", recipients: 3612, documents: 1, groups: ["All teachers", "News subscribers"] });
  assert.equal(big[0], "3,612 people will receive “News”, with 1 document.");
  assert.ok(big[1].startsWith("Including whole groups: All teachers, News subscribers. "));
  assert.match(big[2], /gradually.*per hour.*hours/);
  assert.equal(big.at(-1), "Each address receives it once. This cannot be undone.");
  // Large without groups: still told it takes time; a small group sending too.
  assert.match(sendConfirmation({ emailName: "x", recipients: LARGE_SENDING, documents: 0, groups: [] })[1], /gradually/);
  assert.equal(sendConfirmation({ emailName: "x", recipients: 3, documents: 0, groups: ["All Administrators"] }).length, 4);
});

test("the signature: tidied before saving, at most 1,000 characters, previewed with the first active e-mail", () => {
  assert.equal(MAX_SIGNATURE, 1000);
  assert.equal(normalizeSignature("\n\nKind regards,  \r\nObed Nsanzimfura\r\n\r\n+250 780 215 438 \n\n"), "Kind regards,\nObed Nsanzimfura\n\n+250 780 215 438");
  assert.equal(normalizeSignature("  \n \n"), "");
  assert.equal(signatureProblem(""), null);
  assert.equal(signatureProblem("x".repeat(1000)), null);
  assert.equal(signatureProblem(`${"x".repeat(1000)}\n\n`), null); // trailing blank lines are not counted
  assert.equal(signatureProblem("x".repeat(1012)), "The signature is 12 characters too long (at most 1,000).");
  assert.deepEqual(signaturePreviewEmail([
    { subject: "Old", body: "old", isActive: false },
    { subject: "Q&A", body: "# Q&A", isActive: true },
  ]), { subject: "Q&A", body: "# Q&A" });
  const sample = signaturePreviewEmail(undefined);
  assert.equal(sample.subject, "Example e-mail");
  assert.ok(sample.body.length > 0);
  assert.deepEqual(signaturePreviewEmail([{ subject: "Old", body: "old", isActive: false }]), sample);
});

test("custom groups: name and description checked in plain words", () => {
  assert.equal(GROUP_NAME_MAX, 100);
  assert.equal(GROUP_DESCRIPTION_MAX, 500);
  assert.equal(MAX_MEMBERS_PER_ADD, 5000);
  assert.equal(customGroupProblem({ name: "Coordinators", description: "" }), null);
  assert.equal(customGroupProblem({ name: "   ", description: "" }), "Give the group a name.");
  assert.equal(customGroupProblem({ name: "x".repeat(101), description: "" }), "The name can have at most 100 characters.");
  assert.equal(customGroupProblem({ name: `  ${"y".repeat(100)}  `, description: "" }), null); // spaces around do not count
  assert.equal(customGroupProblem({ name: "A", description: "d".repeat(501) }), "The description can have at most 500 characters.");
});

test("custom groups on the sending page come after the built-in ones", () => {
  const groups = [
    { key: "TEACHERS", label: "All teachers", count: 361 },
    { key: "custom:1", label: "Coordinators", count: 12, custom: true, description: "2027" },
    { key: "SUBSCRIBERS", label: "News subscribers", count: 900 },
    { key: "custom:2", label: "Empty", count: 0 },
  ];
  const { builtIn, custom } = splitGroups(groups);
  assert.deepEqual(builtIn.map((g) => g.key), ["TEACHERS", "SUBSCRIBERS"]);
  assert.deepEqual(custom.map((g) => g.key), ["custom:1", "custom:2"]);
  assert.equal(isCustomGroupKey("custom:abc"), true);
  assert.equal(isCustomGroupKey("STUDENTS"), false);
});

test("adding members: each once, those already in the group left out and counted", () => {
  const existing = [
    { email: "jane@x.rw", userId: "u1" },
    { email: "Typed@Y.rw", userId: null },
  ];
  const { members, skipped } = prepareMembers(existing, [
    { userId: "u1" },                         // already in
    { email: "typed@y.RW" },                  // already in (case-insensitive)
    { userId: "u2" },
    { userId: "u2" },                         // twice in the batch
    { email: " new@z.rw ", name: " New " },
    { email: "NEW@z.rw" },                    // twice in the batch
    { email: "" },                            // nothing: ignored
  ]);
  assert.deepEqual(members, [{ userId: "u2" }, { email: "new@z.rw", name: "New" }]);
  assert.equal(skipped, 4);
  assert.equal(addedMessage(2, 4), "2 added, 4 already in the group.");
  assert.equal(addedMessage(1, 0), "1 added.");
  assert.equal(addedMessage(0, 3), "All 3 are already in the group: nothing added.");
  assert.equal(addedMessage(0, 1), "Already in the group: nothing added.");
  assert.equal(addedMessage(1200, 0), "1,200 added.");
});

test("members: refusals in plain words, what each member is, and the find box", () => {
  const sent = [{ email: "ok@x.rw" }, { email: "bad@x" }, { userId: "u9" }, { userId: "u8" }];
  assert.deepEqual(memberErrors({ "members[1].email": "invalid", "members[2].userId": "unknown", "members[3].userId": "unknown", other: "x" }, sent, new Map([["u9", "Jane Uwase"]])), [
    "“bad@x” is not a valid e-mail address.",
    "The account of Jane Uwase could not be found (it may have been removed).",
    "An account could not be found (it may have been removed).",
  ]);
  assert.deepEqual(memberErrors(undefined, sent), []);
  assert.equal(memberKind({ userId: "u1", role: "STUDENT" }), "Student");
  assert.equal(memberKind({ userId: null, role: null }), "E-mail address");
  const members = [
    { email: "jane@x.rw", name: "Jane", userId: "u1", role: "TEACHER" },
    { email: "info@school.rw", name: null, userId: null, role: null },
  ];
  assert.equal(filterMembers(members, "").length, 2);
  assert.deepEqual(filterMembers(members, "JANE").map((m) => m.email), ["jane@x.rw"]);
  assert.deepEqual(filterMembers(members, "e-mail address").map((m) => m.email), ["info@school.rw"]);
  assert.deepEqual(filterMembers(members, "teacher").map((m) => m.email), ["jane@x.rw"]);
});
