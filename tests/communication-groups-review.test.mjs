// Communication Groups, review fixes (2026-12-13): the website side of each fix.
//  1. camp import: only sent invitations (the wording; the backend decides — backend e2e);
//  2. e-mail privacy: a delivery without an address (a group administrator who is not an LMS administrator);
//  3. adding people: LMS administrators only;
//  4. the settings form never overwrites someone else's change;
//  5. e-mail documents: what the backend accepts (no .txt);
//  6–8. an e-mail's deliveries, the reports and the e-mail recipients: page by page;
//  9. a pin's notification opens the group (the backend sends it — backend e2e).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

function memoryStorage() {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), clear: () => m.clear() };
}
globalThis.window ??= { localStorage: memoryStorage() };

const {
  EMAIL_FILE_ACCEPT, FILE_ACCEPT, canAddMembers, deliveryLabel, draftChanged, emailFileProblem, nextSettingsState, settingsState,
} = await import("../lib/communication-groups/rules.ts");
const { communicationGroupsApi } = await import("../lib/api/communication-groups.ts");
const { resolveLink } = await import("../lib/notifications/links.ts");

const source = (path) => readFileSync(fileURLToPath(new URL(`../${path}`, import.meta.url)), "utf8");
const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
const PAGE = { data: [], meta: { total: 0, page: 2, limit: 20, totalPages: 1 } };

test("1. the camp import says it takes only invitations already sent", () => {
  const members = source("app/components/communication-groups/GroupMembers.tsx");
  assert.match(members, /Only students whose invitation was already sent/);
  assert.match(members, /invitation\{c\.invitations === 1 \? "" : "s"\} sent/);
});

test("2. a delivery without an address is named by the person, else 'Former member'; the address only when given", () => {
  assert.deepEqual(deliveryLabel({ name: "Aline Uwase", email: null }), { primary: "Aline Uwase", secondary: null });
  assert.deepEqual(deliveryLabel({ name: "Aline Uwase", email: "aline@x.rw" }), { primary: "Aline Uwase", secondary: "aline@x.rw" });
  assert.deepEqual(deliveryLabel({ name: null, email: null }), { primary: "Former member", secondary: null });
  assert.deepEqual(deliveryLabel({ name: null, email: "old@x.rw" }), { primary: "old@x.rw", secondary: null });
  assert.doesNotMatch(source("app/components/communication-groups/GroupEmails.tsx"), /x\.name \?\? x\.email/);
});

test("3. 'Add members' only for LMS administrators (the backend's `add`), never for a group role alone", () => {
  assert.equal(canAddMembers({ add: true }), true);
  assert.equal(canAddMembers({ add: false }), false);
  assert.equal(canAddMembers({}), false, "an older backend without `add`: hidden");
  const members = source("app/components/communication-groups/GroupMembers.tsx");
  assert.match(members, /\{mayAdd && <button[^>]*>.*Add members/);
  assert.match(members, /adding && mayAdd && <AddMembers/);
});

test("4. the settings form: a newer group replaces an untouched form; edits keep the version they started from", () => {
  const g = { name: "Maths Camp", description: null, postingPolicy: "ALL_MEMBERS", adminsCanEmail: true, version: 3 };
  const start = settingsState(g);
  assert.equal(nextSettingsState(start, g), null, "same version: nothing changes");
  // Someone else renamed the group; nothing typed here yet: the form shows their change and saves with version 4.
  const theirs = { ...g, name: "Mathematics Camp", version: 4 };
  assert.deepEqual(nextSettingsState(start, theirs), { base: { ...start.base, name: "Mathematics Camp", version: 4 }, form: { ...start.form, name: "Mathematics Camp" } });
  // Edits in progress: kept, still on version 3, so the save is refused (409) instead of overwriting version 4.
  const editing = { ...start, form: { ...start.form, description: "Arrive before 11:00" } };
  assert.equal(draftChanged(editing.form, editing.base), true);
  assert.equal(nextSettingsState(editing, theirs), null);
  const settings = source("app/components/communication-groups/GroupSettings.tsx");
  assert.match(settings, /expectedVersion: state\.base\.version/);
  assert.doesNotMatch(settings, /expectedVersion: group\.version/);
});

test("5. e-mail documents: only what the backend accepts (no .txt); discussion files may still be .txt", () => {
  assert.doesNotMatch(EMAIL_FILE_ACCEPT, /txt/);
  assert.match(FILE_ACCEPT, /\.txt/);
  assert.match(emailFileProblem({ name: "notes.txt", size: 100 }), /cannot be attached to an e-mail/);
  assert.match(emailFileProblem({ name: "noextension", size: 100 }), /cannot be attached/);
  for (const name of ["list.pdf", "Letter.DOCX", "slides.pptx", "photo.jpeg", "scan.heic"]) assert.equal(emailFileProblem({ name, size: 100 }), null, name);
  assert.match(emailFileProblem({ name: "big.pdf", size: 11 * 1024 * 1024 }), /larger than 10 MB/);
  assert.match(source("app/components/communication-groups/GroupEmails.tsx"), /accept=\{EMAIL_FILE_ACCEPT\}/);
});

test("6–8. the deliveries, the reports and the members are asked page by page", async () => {
  const seen = [];
  const real = globalThis.fetch;
  globalThis.fetch = async (url) => { seen.push(String(url)); return String(url).includes("/emails/") ? json(200, { deliveries: PAGE }) : json(200, PAGE); };
  try {
    await communicationGroupsApi.email("11111111-1111-4111-8111-111111111111", "22222222-2222-4222-8222-222222222222", { status: "FAILED", page: 3 });
    await communicationGroupsApi.reports("11111111-1111-4111-8111-111111111111", { status: "OPEN", page: 2 });
    await communicationGroupsApi.members("11111111-1111-4111-8111-111111111111", { search: "ali", page: 4, limit: 30 });
  } finally { globalThis.fetch = real; }
  assert.match(seen[0], /\/emails\/22222222-2222-4222-8222-222222222222\?.*page=3/);
  assert.match(seen[0], /status=FAILED/);
  assert.match(seen[1], /\/reports\?.*page=2/);
  assert.match(seen[2], /\/members\?.*page=4/);
});

test("6–8. each of the three lists shows a pager wired to its page", () => {
  const emails = source("app/components/communication-groups/GroupEmails.tsx");
  assert.match(emails, /useGroupEmail\(group\.id, emailId, status \|\| undefined, page\)/);
  assert.match(emails, /<Pagination page=\{page\} totalPages=\{d\.deliveries\.meta\.totalPages\}/);
  assert.match(emails, /useGroupMembers\(group\.id, \{ search: search\.trim\(\) \|\| undefined, page: memberPage \}\)/);
  assert.match(emails, /<Pagination page=\{memberPage\}/);
  const settings = source("app/components/communication-groups/GroupSettings.tsx");
  assert.match(settings, /useGroupReports\(group\.id, status, page, true\)/);
  assert.match(settings, /<Pagination page=\{page\} totalPages=\{reports\.data\.meta\.totalPages\}/);
});

test("9. a pin's notification opens the group's discussion or announcements in every portal", () => {
  assert.equal(resolveLink("/communication-groups/g1?tab=discussions", "STUDENT"), "/student/communication-groups/g1?tab=discussions");
  assert.equal(resolveLink("/communication-groups/g1?tab=announcements", "TEACHER"), "/teacher/communication-groups/g1?tab=announcements");
});
