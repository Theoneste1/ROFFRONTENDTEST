import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

test("school initials skip short joining words", async () => {
  const { schoolInitials } = await import("../lib/competitions/rules.ts");
  assert.equal(schoolInitials("Groupe Scolaire Kagarama"), "GS");
  assert.equal(schoolInitials("Lycée de Kigali"), "LK");
  assert.equal(schoolInitials("ES Nyakabanda"), "EN");
  assert.equal(schoolInitials(""), "?");
});

test("the registration day is the Kigali day, split for phones", async () => {
  const { registeredDayParts } = await import("../lib/competitions/rules.ts");
  // 23:30 UTC on 1 Dec is 01:30 on 2 Dec in Kigali.
  assert.deepEqual(registeredDayParts("2026-12-01T23:30:00Z"), { day: "2 Dec", year: "2026" });
  assert.deepEqual(registeredDayParts(null), { day: "—", year: "" });
});

test("the 'Showing' line", async () => {
  const { registeredSchoolsShowing } = await import("../lib/competitions/rules.ts");
  assert.equal(registeredSchoolsShowing({ total: 124, page: 1, limit: 20 }, 20, false), "Showing 1–20 of 124 schools");
  assert.equal(registeredSchoolsShowing({ total: 124, page: 7, limit: 20 }, 4, false), "Showing 121–124 of 124 schools");
  assert.equal(registeredSchoolsShowing({ total: 1, page: 1, limit: 20 }, 1, true), "Showing 1–1 of 1 school found");
  assert.equal(registeredSchoolsShowing({ total: 0, page: 1, limit: 20 }, 0, true), "No schools found");
});

test("registered schools (owner 2026-12-22): no status in the list or the check answer; red Register button; WhatsApp for questions only", () => {
  const list = read("app/components/competitions/RegisteredSchools.tsx");
  const listPart = list.slice(list.indexOf("export function RegisteredSchoolsList"));
  assert.ok(!/REGISTRATION_STATUS|s.status|>Status</.test(listPart), "the list never shows a status");
  assert.ok(listPart.includes("aria-expanded={showFilters}") && listPart.includes("useState(false)"), "filters hidden by default");
  const page = read("app/competitions/check/CheckRegistration.tsx");
  const result = page.slice(page.indexOf("function CheckResult"));
  assert.ok(!/REGISTRATION_STATUS_LABEL|>Status</.test(result), "the check answer shows no status");
  assert.ok(page.includes("bg-red-600") && page.includes("hover:bg-red-700"), "the site's red");
  assert.ok(page.includes("Your school is not on the list?") && page.includes("Any question? Contact"));
  const card = page.slice(page.lastIndexOf("<article", page.indexOf("Your school is not on the list?")), page.indexOf("</article>", page.indexOf("Your school is not on the list?")));
  assert.ok(card.includes('href="/competitions/register"') && !/whatsapp/i.test(card), "the not-on-the-list card sends to registration, not WhatsApp");
});

test("the registered schools page has its own full-width frame, not the sign-in frame", () => {
  assert.ok(!read("app/components/shell/AuthShell.tsx").includes("/competitions/check"));
  assert.ok(read("app/competitions/check/CheckRegistration.tsx").includes("<PublicCompetitionsHeader />"));
});
