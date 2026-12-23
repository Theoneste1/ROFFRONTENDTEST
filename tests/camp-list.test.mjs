// RWANDA OLYMPIAD FOUNDATION DECEMBER CAMP LIST (owner 2026-12-22): the rows, the filters, the totals and the words.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const { CONFIRMED_LABEL, campListRows, campListTotals, levelText, campTabs, TAB_LABEL } = await import("../lib/camp-invitations/rules.ts");

const row = (studentName, subject, response, o = {}) => ({ studentName, username: studentName.toLowerCase().replace(/\s/g, "."), subject, schoolName: "GS Demo", gradeLevel: "S4", level: "Senior", gender: "FEMALE", response, arrivalDate: null, arrivalTime: null, arrivalPeriod: null, parentalForm: { uploaded: false }, ...o });
const ROWS = [
  row("Zoe Uwase", "Physics", "ATTENDING", { parentalForm: { uploaded: true } }),
  row("Alice Ineza", "Mathematics", "PENDING", { schoolName: "Lycee de Kigali" }),
  row("Bob Mugisha", "Mathematics", "ATTENDING"),
  row("Eric Nshuti", "Computing", "DECLINED"),
];

test("by camp then name; filters by camp, answer and search (name, username or school)", () => {
  assert.deepEqual(campListRows(ROWS, { subject: "ALL", answer: "ALL", search: "" }).map((r) => r.studentName), ["Eric Nshuti", "Alice Ineza", "Bob Mugisha", "Zoe Uwase"]);
  assert.deepEqual(campListRows(ROWS, { subject: "Mathematics", answer: "ATTENDING", search: "" }).map((r) => r.studentName), ["Bob Mugisha"]);
  assert.deepEqual(campListRows(ROWS, { subject: "ALL", answer: "ALL", search: "kigali" }).map((r) => r.studentName), ["Alice Ineza"]);
});

test("totals, words and level", () => {
  assert.deepEqual(campListTotals(ROWS), { invited: 4, confirmed: 2, notYet: 1, declined: 1, forms: 1 });
  assert.deepEqual(CONFIRMED_LABEL, { ATTENDING: "Yes", DECLINED: "No, not coming", PENDING: "Not yet" });
  assert.equal(levelText({ gradeLevel: "S4", level: "Senior" }), "S4", "never Junior / Senior");
  assert.equal(levelText({ gradeLevel: null }), "—");
});

test("the Camp list section for senders, with the page title", () => {
  assert.equal(TAB_LABEL.list, "Camp list");
  assert.equal(typeof campTabs, "function");
  const page = readFileSync(new URL("../app/components/camp-invitations/CampListTab.tsx", import.meta.url), "utf8");
  assert.ok(page.includes("Rwanda Olympiad Foundation December Camp List") && page.includes("uppercase"));
});

test("the camp contact (owner 2026-12-22): Theoneste on WhatsApp, on the students' camp screens and the camp list", async () => {
  const { CAMP_CONTACT } = await import("../lib/camp-invitations/rules.ts");
  assert.deepEqual(CAMP_CONTACT, { name: "Theoneste", phone: "+250 780 850 611", whatsapp: "https://wa.me/250780850611" });
  for (const f of ["CampListTab.tsx", "CampAnswerPrompt.tsx", "StudentCampInvitations.tsx"]) {
    assert.ok(readFileSync(new URL(`../app/components/camp-invitations/${f}`, import.meta.url), "utf8").includes("<CampContact"), f);
  }
});

test("the public site: Competitions → Camp → December 2026 List, on a backend that has the public list", async () => {
  const { homeCompetitionLinks, PUBLIC_CAMP_LIST_HREF } = await import("../lib/competitions/rules.ts");
  const base = { state: "NEW", schemaVersion: 1, roles: [], features: ["competitions", "competitionPublicResources"] };
  assert.equal(PUBLIC_CAMP_LIST_HREF, "/competitions/camp/december-2026");
  assert.equal(homeCompetitionLinks(base).some((l) => l.group === "Camp"), false);
  const links = homeCompetitionLinks({ ...base, features: [...base.features, "publicCampList"] });
  assert.deepEqual(links.at(-1), { href: "/competitions/camp/december-2026", label: "December 2026 List", group: "Camp" });
  const page = readFileSync(new URL("../app/competitions/camp/december-2026/page.tsx", import.meta.url), "utf8");
  assert.ok(page.includes("robots: { index: false, follow: false }"), "children's names: not in search engines");
});

test("the public list shows nothing about the parental form (owner 2026-12-22)", () => {
  const api = readFileSync(new URL("../lib/api/public-camp-list.ts", import.meta.url), "utf8");
  assert.ok(!/parental/i.test(api.split("export interface PublicCampStudent")[1].split("}")[0]));
  const view = readFileSync(new URL("../app/components/camp-invitations/CampListTab.tsx", import.meta.url), "utf8");
  assert.ok(view.includes("showForms={false}") && view.includes('...(showForms ? ["Parental form"] : [])'));
});

test("the camp list follows the owner's phone mockup (2026-12-22): tappable totals, student · camp · status rows, contact card", () => {
  const view = readFileSync(new URL("../app/components/camp-invitations/CampListTab.tsx", import.meta.url), "utf8");
  for (const s of ['label="Students"', 'label="Confirmed"', 'label="Pending"', "Questions about the camp?", "No matching students", "Reset filters", ">Student<", ">Camp<", ">Status<"]) {
    assert.ok(view.includes(s), s);
  }
});

test("the camp list filters are hidden until Filters is tapped; chosen filters show as removable tags (owner 2026-12-22)", () => {
  const view = readFileSync(new URL("../app/components/camp-invitations/CampListTab.tsx", import.meta.url), "utf8");
  assert.ok(view.includes("useState(false)") && view.includes("{showFilters && (") && view.includes("aria-expanded={showFilters}"));
  assert.ok(view.includes("Remove the filter"));
});

test("the public camp list shows no numbers; the totals are for Admins and Super Admins (owner 2026-12-22)", () => {
  const view = readFileSync(new URL("../app/components/camp-invitations/CampListTab.tsx", import.meta.url), "utf8");
  assert.ok(view.includes("showForms={false} showTotals={false}"));
  assert.ok(view.includes("{showTotals && (") && view.includes("{showTotals && <span") && view.includes("{showTotals ? ("));
});

test("on the staff Camp list only Administrators and Super Administrators see the totals (owner 2026-12-22)", () => {
  const view = readFileSync(new URL("../app/components/camp-invitations/CampListTab.tsx", import.meta.url), "utf8");
  assert.ok(view.includes('const showTotals = role === "ADMIN" || role === "SUPER_ADMIN";') && view.includes("showTotals={showTotals}"));
});

test("a student who said they are not coming is not on the camp list (owner 2026-12-23)", () => {
  const src = readFileSync(new URL("../app/components/camp-invitations/CampListTab.tsx", import.meta.url), "utf8");
  assert.match(src, /items\.filter\(\(r\) => r\.response !== "DECLINED"\)/);
  assert.ok(!src.includes('label="Declined"') && !src.includes('label: "Not coming" }'));
});
