import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

test("the journey book: cover, contents, then the chapters; every page has its own address", async () => {
  const { JOURNEY_PAGES, JOURNEY_PAGE_COUNT, journeyHashOf, journeyPageFromHash, JOURNEY_STAGES } = await import("../lib/camp/journey-2026.ts");
  assert.equal(JOURNEY_PAGE_COUNT, JOURNEY_PAGES.length + 2);
  assert.equal(new Set(JOURNEY_PAGES.map((p) => p.slug)).size, JOURNEY_PAGES.length, "unique addresses");
  for (let i = 0; i < JOURNEY_PAGE_COUNT; i++) assert.equal(journeyPageFromHash(journeyHashOf(i)), i);
  assert.equal(journeyPageFromHash("#nothing"), 0);
  assert.deepEqual(JOURNEY_STAGES.slice(0, 5).map((s) => s.students), ["56,000+", "13,000+", "600", "150", "200"]);
  assert.ok(JOURNEY_PAGES.some((p) => p.title === "A Message to the Students Selected for December Camp"));
});

test("the homepage footer links to the journey (owner 2026-12-22)", async () => {
  const { JOURNEY_HREF } = await import("../lib/camp/journey-2026.ts");
  assert.ok(readFileSync(new URL("../app/components/home/HomeFooter.tsx", import.meta.url), "utf8").includes(`href: "${JOURNEY_HREF}"`));
});

test("each camp's student list: by name, each student once, nothing about answers (owner 2026-12-22)", async () => {
  const { journeyRoster, JOURNEY_PAGES } = await import("../lib/camp/journey-2026.ts");
  const rows = journeyRoster([
    { studentName: "Zawadi B", subject: "Computing", schoolName: "GS A", gradeLevel: "S4" },
    { studentName: "agakiza eden", subject: "Computing", schoolName: "AOA", gradeLevel: "S4" },
    { studentName: "Agakiza  Eden", subject: "Computing", schoolName: "AOA", gradeLevel: "S4" },
    { studentName: "Agakiza Eden", subject: "Mathematics", schoolName: "AOA", gradeLevel: "S4" },
  ], "Computing");
  assert.deepEqual(rows.map((r) => r.name), ["agakiza eden", "Zawadi B"]);
  assert.deepEqual(JOURNEY_PAGES.filter((p) => p.blocks.some((b) => "roster" in b)).map((p) => p.slug), ["students-mathematics", "students-physics", "students-computing"]);
});

test("the students are written in the book: Mathematics, Physics, Computing; each student once per Olympiad, not those who said they are not coming (owner 2026-12-23)", async () => {
  const { JOURNEY_CAMP_STUDENTS, journeyRoster } = await import("../lib/camp/journey-2026.ts");
  const count = (s) => journeyRoster(JOURNEY_CAMP_STUDENTS, s).length;
  assert.deepEqual([count("Mathematics"), count("Physics"), count("Computing")], [37, 12, 31]);
  assert.equal(JOURNEY_CAMP_STUDENTS.length, 80, "no student twice in one Olympiad");
  assert.ok(!readFileSync(new URL("../app/components/camp/CampJourneyBook.tsx", import.meta.url), "utf8").includes("usePublicCampList"), "nothing to load");
});

test("photos go in the middle of a page, never first or last, never right after a heading (owner 2026-12-22)", async () => {
  const { JOURNEY_PAGES, journeyPhotoSlot } = await import("../lib/camp/journey-2026.ts");
  for (const p of JOURNEY_PAGES) {
    const n = p.blocks.length;
    if (p.photo) {
      const k = journeyPhotoSlot(p.blocks);
      assert.ok(k >= 1 && (n < 2 || k < n), `${p.slug}: slot ${k} of ${n}`);
      assert.ok(!("h" in p.blocks[k - 1]), `${p.slug}: not right after a heading`);
    }
    const first = p.blocks[0], last = p.blocks[n - 1];
    assert.ok(!("gallery" in first || "figure" in first), `${p.slug} starts with a photo`);
    assert.ok(!("gallery" in last || "figure" in last), `${p.slug} ends with a photo`);
  }
});

test("lists show at most 15 rows with Previous / Next; the book ends with useful links (owner 2026-12-23)", async () => {
  const { LIST_PAGE_SIZE, JOURNEY_LINKS, JOURNEY_PAGES } = await import("../lib/camp/journey-2026.ts");
  assert.equal(LIST_PAGE_SIZE, 15);
  assert.deepEqual(JOURNEY_LINKS.map((l) => l.href), ["/competitions/camp/december-2026", "/competitions/check", "/competitions/register", "/competitions/resources/primary", "/competitions/resources/juniors", "/competitions/resources/seniors"]);
  assert.equal(JOURNEY_PAGES.at(-1).slug, "useful-links");
  const list = readFileSync(new URL("../app/components/camp-invitations/CampListTab.tsx", import.meta.url), "utf8");
  assert.ok(list.includes("rows.slice(start, start + LIST_PAGE_SIZE)") && list.includes("Previous") && list.includes("Next"));
  assert.ok(readFileSync(new URL("../app/components/competitions/RegisteredSchools.tsx", import.meta.url), "utf8").includes("const PAGE_SIZE = LIST_PAGE_SIZE;"));
});
