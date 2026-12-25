// Google Contacts sync (owner 2026-12-14), PR 1: the menu (Super Administrators, feature on), what Google's return
// says, the report, the reasons in plain words, and the API calls (the authorisation never reaches the website).
import { test } from "node:test";
import assert from "node:assert/strict";

function memoryStorage() {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), clear: () => m.clear() };
}
globalThis.window ??= { localStorage: memoryStorage() };

const { ACTION_LABEL, REASON_TEXT, callbackMessage, googleContactsNavVisible, pollWhileRunning, reportTiles } = await import("../lib/google-contacts/rules.ts");
const { googleContactsApi } = await import("../lib/api/google-contacts.ts");
const { KNOWN_FEATURES } = await import("../lib/api/capabilities.ts");
const { ADMIN_GOOGLE_CONTACTS } = await import("../lib/auth/navigation.ts");

const detection = (features) => ({ state: "NEW", schemaVersion: 1, roles: [], features });
const params = (q) => new URLSearchParams(q);
const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

test("the menu item: Super Administrators only, and only when the backend has the feature", () => {
  assert.ok(KNOWN_FEATURES.includes("googleContacts"));
  assert.equal(ADMIN_GOOGLE_CONTACTS.href, "/admin/google-contacts");
  assert.equal(googleContactsNavVisible(detection(["googleContacts"]), "SUPER_ADMIN"), true);
  assert.equal(googleContactsNavVisible(detection(["googleContacts"]), "ADMIN"), false);
  assert.equal(googleContactsNavVisible(detection([]), "SUPER_ADMIN"), false);
  assert.equal(googleContactsNavVisible(null, "SUPER_ADMIN"), false);
});

test("Google's return in plain words: connected, every refusal, an unknown code, nothing", () => {
  assert.deepEqual(callbackMessage(params("connected=1")), { tone: "success", text: "The Google account is connected. You can run a dry run: it only reads your contacts." });
  for (const code of ["DENIED", "WRONG_ACCOUNT", "SCOPE_MISSING", "NO_REFRESH_TOKEN", "STATE_INVALID", "NOT_CONFIGURED", "DISABLED", "GOOGLE_ERROR"]) {
    const m = callbackMessage(params(`error=${code}`));
    assert.equal(m.tone, "error", code);
    assert.doesNotMatch(m.text, /_/, `${code} is said in words`);
  }
  assert.match(callbackMessage(params("error=SOMETHING_NEW")).text, /could not be connected/);
  assert.equal(callbackMessage(params("")), null);
});

test("every reason the backend gives has words; every action a label", () => {
  for (const r of ["NEW_NUMBER", "NAME_MATCHES", "NAMELESS", "ALREADY_CORRECT", "MANAGED", "DIFFERENT_NAME", "OTHER_CONVENTION_NAME", "SEVERAL_CONTACTS",
    "CONTACT_HAS_SEVERAL_PEOPLE", "SAME_PHONE_DIFFERENT_NAMES", "HEAD_TEACHER_SECOND_PHONE", "CONTACT_SAYS_HEAD_TEACHER", "PHONE_IN_SEVERAL_SCHOOLS", "NO_PHONE", "SHARED_WITH_HEAD_TEACHER"]) {
    assert.ok(REASON_TEXT[r], r);
  }
  assert.deepEqual(Object.keys(ACTION_LABEL).sort(), ["CREATE", "NONE", "RENAME", "REVIEW", "SKIP"]);
});

test("the report: the owner's list, in reading order", () => {
  const tiles = reportTiles({ schools: 831, headTeachers: 831, teachers: 900, lmsTeachers: 160, create: 1500, rename: 120, alreadyCorrect: 3, review: 60, skipped: 0, duplicatesAvoided: 733, googleContactsRead: 2400, schoolsWithChanges: 800 });
  assert.deepEqual(tiles.map((t) => t.label), ["Schools processed", "Head teachers", "Teachers", "From LMS teacher accounts", "New contacts", "Existing contacts renamed", "Already correct", "Duplicates avoided", "Skipped (no phone)", "To review", "Your contacts read", "Schools with changes"]);
  assert.equal(tiles.find((t) => t.label === "Duplicates avoided").value, 733);
});

test("a running dry run is followed every 2 seconds, then no more", () => {
  assert.equal(pollWhileRunning("RUNNING"), 2000);
  assert.equal(pollWhileRunning("SUCCEEDED"), false);
  assert.equal(pollWhileRunning(undefined), false);
});

test("the API: connect is a POST giving only Google's page; proposals and the CSV carry the filter", async () => {
  const seen = [];
  const real = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    seen.push(`${init?.method ?? "GET"} ${url}`);
    if (String(url).endsWith(".csv") || String(url).includes(".csv?")) return new Response("School,Role\n", { status: 200, headers: { "content-type": "text/csv" } });
    if (String(url).includes("/connect")) return json(200, { url: "https://accounts.google.com/o/oauth2/v2/auth?client_id=x" });
    return json(200, { data: [], meta: { total: 0, page: 1, limit: 50, totalPages: 0 } });
  };
  try {
    assert.deepEqual(await googleContactsApi.connect(), { url: "https://accounts.google.com/o/oauth2/v2/auth?client_id=x" });
    await googleContactsApi.proposals("11111111-1111-4111-8111-111111111111", { action: "REVIEW", search: "kigali", page: 2, limit: 50 });
    const file = await googleContactsApi.proposalsCsv("11111111-1111-4111-8111-111111111111", { action: "CREATE" });
    assert.ok(file.blob);
  } finally { globalThis.fetch = real; }
  assert.match(seen[0], /^POST \/api\/v1\/admin\/google-contacts\/connect$/);
  assert.match(seen[1], /^GET \/api\/v1\/admin\/google-contacts\/runs\/11111111-1111-4111-8111-111111111111\/proposals\?/);
  assert.match(seen[1], /action=REVIEW/);
  assert.match(seen[1], /search=kigali/);
  assert.match(seen[1], /page=2/);
  assert.match(seen[2], /proposals\.csv\?action=CREATE$/);
});
