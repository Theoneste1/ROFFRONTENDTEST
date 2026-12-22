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
  assert.deepEqual(JOURNEY_PAGES.filter((p) => p.blocks.some((b) => "roster" in b)).map((p) => p.slug), ["students-computing", "students-mathematics", "students-physics"]);
});
