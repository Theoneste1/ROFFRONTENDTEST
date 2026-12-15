// Sharing a Registration data view with people through Reports (owner 2026-12-15).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

function memoryStorage() {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), clear: () => m.clear() };
}
globalThis.window ??= { localStorage: memoryStorage() };
const { registrationDataApi } = await import("../lib/admin/registration-data.ts");
const source = (p) => readFileSync(fileURLToPath(new URL(`../${p}`, import.meta.url)), "utf8");

test("Share with people: one POST for the saved filter, answering the report to open", async () => {
  const seen = [];
  const real = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    seen.push(`${init?.method ?? "GET"} ${url}`);
    return new Response(JSON.stringify({ reportId: "r1", created: true }), { status: 200, headers: { "content-type": "application/json" } });
  };
  try {
    assert.deepEqual(await registrationDataApi.shareFilter("11111111-1111-4111-8111-111111111111"), { reportId: "r1", created: true });
  } finally { globalThis.fetch = real; }
  assert.deepEqual(seen, ["POST /api/v1/admin/registration-data/saved-filters/11111111-1111-4111-8111-111111111111/report"]);
});

test("Registration data: the Share button is for your own saved filter, and opens the report's sharing", () => {
  const s = source("app/admin/registration-data/RegistrationDataClient.tsx");
  assert.match(s, /\{current\?\.mine && \(\s*<button[\s\S]{0,120}data-testid="share-filter"/);
  assert.match(s, /router\.push\(`\/admin\/custom-reports\/\$\{reportId\}\?share=1`\)/);
});

test("Reports: such a report is named Registration data, changed there, and its sharing opens on arrival", () => {
  const home = source("app/components/reports/ReportsHome.tsx");
  assert.match(home, /REGISTRATION_VIEW: "Registration data"/);
  const viewer = source("app/components/reports/ReportViewer.tsx");
  assert.match(viewer, /r\.source === "REGISTRATION_VIEW" && r\.myAccess\.manage/);
  assert.match(viewer, /href="\/admin\/registration-data"/);
  assert.match(viewer, /openShare && !shareOpened && report\.data\?\.myAccess\.manage/);
  for (const p of ["app/admin/custom-reports/[id]/page.tsx", "app/mentor/reports/[id]/page.tsx"]) assert.match(source(p), /openShare=\{share === "1"\}/, p);
});
