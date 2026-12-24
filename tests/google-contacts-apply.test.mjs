// Google Contacts sync (owner 2026-12-14), PR 2: the choices offered per entry, what saving does, the result words, and
// the API calls (choices, summary, apply, changes, undo, automatic saving, "not saved").
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

function memoryStorage() {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), clear: () => m.clear() };
}
globalThis.window ??= { localStorage: memoryStorage() };

const { REASON_TEXT, applyLine, choiceOptions, effectiveChoice, progressLine } = await import("../lib/google-contacts/rules.ts");
const { googleContactsApi } = await import("../lib/api/google-contacts.ts");

const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

test("the choices per entry: create / rename can be skipped; a review offers only what is possible; nothing for the rest", () => {
  assert.deepEqual(choiceOptions({ action: "CREATE", canRename: false, phone: "+250788000001" }).map((o) => o.value), ["", "SKIP"]);
  assert.deepEqual(choiceOptions({ action: "RENAME", canRename: true, phone: "+250788000001" }).map((o) => o.value), ["", "SKIP"]);
  assert.deepEqual(choiceOptions({ action: "REVIEW", canRename: true, phone: "+250788000001" }).map((o) => o.value), ["", "CREATE", "RENAME", "SKIP"]);
  assert.deepEqual(choiceOptions({ action: "REVIEW", canRename: false, phone: "+250788000001" }).map((o) => o.value), ["", "CREATE", "SKIP"]);
  assert.deepEqual(choiceOptions({ action: "NONE", canRename: true, phone: "+250788000001" }), []);
  assert.deepEqual(choiceOptions({ action: "SKIP", canRename: false, phone: "" }), []);
  assert.equal(choiceOptions({ action: "REVIEW", canRename: true, phone: "+1" })[0].label, "Choose…");
});

test("what saving does: the choice, otherwise create / rename as proposed; a review waits; a skip is never saved", () => {
  assert.equal(effectiveChoice({ action: "CREATE", choice: null }), "CREATE");
  assert.equal(effectiveChoice({ action: "RENAME", choice: "SKIP" }), null);
  assert.equal(effectiveChoice({ action: "REVIEW", choice: null }), null);
  assert.equal(effectiveChoice({ action: "REVIEW", choice: "RENAME" }), "RENAME");
  assert.equal(effectiveChoice({ action: "NONE", choice: null }), null);
});

test("results in words", () => {
  assert.equal(applyLine({ toApply: 5, created: 3, renamed: 1, changed: 1, failed: 0 }), "3 created · 1 renamed · 1 left as they are (changed in Google)");
  assert.equal(applyLine({ toApply: 3, created: 3, renamed: 0, changed: 0, failed: 0, waitingForYou: 2 }), "3 created · 0 renamed · 2 waiting for your review");
  assert.equal(progressLine({ toApply: 10, created: 4, renamed: 1, changed: 0, failed: 0 }), "5 of 10 done (4 created, 1 renamed)");
  assert.equal(progressLine(null), "Starting…");
  assert.match(REASON_TEXT.OWNER_SKIPPED, /chose not to save/);
});

test("the API calls", async () => {
  const calls = [];
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (url, init) => { calls.push([init?.method ?? "GET", String(url).replace(/^.*\/api\/v1/, ""), init?.body ? JSON.parse(init.body) : null]); return json(200, {}); };
  try {
    await googleContactsApi.choose("r1", ["p1", "p2"], "SKIP");
    await googleContactsApi.choose("r1", ["p1"], null);
    await googleContactsApi.summary("r1");
    await googleContactsApi.apply("r1");
    await googleContactsApi.changes("a1", { page: 2, status: "KEPT" });
    await googleContactsApi.undo("a1");
    await googleContactsApi.setAutoSync(true);
    await googleContactsApi.skips({ search: "alice" });
    await googleContactsApi.removeSkip("s1");
  } finally {
    globalThis.fetch = realFetch;
  }
  assert.deepEqual(calls, [
    ["POST", "/admin/google-contacts/runs/r1/choices", { ids: ["p1", "p2"], choice: "SKIP" }],
    ["POST", "/admin/google-contacts/runs/r1/choices", { ids: ["p1"], choice: null }],
    ["GET", "/admin/google-contacts/runs/r1/summary", null],
    ["POST", "/admin/google-contacts/runs/r1/apply", null],
    ["GET", "/admin/google-contacts/runs/a1/changes?page=2&status=KEPT&limit=15", null],
    ["POST", "/admin/google-contacts/runs/a1/undo", null],
    ["PATCH", "/admin/google-contacts/settings", { autoSync: true }],
    ["GET", "/admin/google-contacts/skips?search=alice", null],
    ["DELETE", "/admin/google-contacts/skips/s1", null],
  ]);
});

test("the page: choices only on the latest unsaved dry run; saving asks for a backup first; undo explained", () => {
  const page = readFileSync(new URL("../app/admin/google-contacts/GoogleContactsClient.tsx", import.meta.url), "utf8");
  assert.ok(page.includes("const editable = pr2 && latest && !r.appliedBy;"));
  const panels = readFileSync(new URL("../app/admin/google-contacts/SavePanels.tsx", import.meta.url), "utf8");
  assert.ok(panels.includes("Export → Google CSV"));
  assert.ok(panels.includes("A contact you changed in Google since is left as it is."));
});
