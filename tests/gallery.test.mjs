import { test } from "node:test";
import assert from "node:assert/strict";
import { categoriesIn, categoryLabel, galleryFormProblems, inCategory, pageCount, pageOf, pageRange, pageStart, clampPage, photoCount, stepIndex } from "../lib/gallery/rules.ts";

const ok = { title: "December Camp 2026 Full Cohort", year: "2026", place: "Kigali", caption: "", sortOrder: "" };

test("gallery: counts and moving through the viewer (wraps around)", () => {
  assert.equal(photoCount(1), "1 photo");
  assert.equal(photoCount(3), "3 photos");
  assert.equal(stepIndex(0, -1, 3), 2);
  assert.equal(stepIndex(2, 1, 3), 0);
  assert.equal(stepIndex(1, 1, 3), 2);
  assert.equal(stepIndex(0, 1, 0), 0);
});

test("gallery: a photo needs a title, a year and an image (JPEG, PNG, WebP, at most 10 MB)", () => {
  assert.deepEqual(galleryFormProblems(ok, { type: "image/jpeg", size: 1000 }, true), {});
  assert.ok(galleryFormProblems({ ...ok, title: " " }).title);
  assert.ok(galleryFormProblems({ ...ok, year: "1999" }).year);
  assert.ok(galleryFormProblems({ ...ok, year: "twenty" }).year);
  assert.ok(galleryFormProblems({ ...ok, sortOrder: "-1" }).sortOrder);
  assert.ok(galleryFormProblems(ok, null, true).file);
  assert.ok(galleryFormProblems(ok, { type: "application/pdf", size: 10 }, true).file);
  assert.ok(galleryFormProblems(ok, { type: "image/png", size: 11 * 1024 * 1024 }, true).file);
  assert.deepEqual(galleryFormProblems(ok), {});   // editing: no file needed
});

test("gallery: many photos at once start with a title from their file name", async () => {
  const { titleFromFileName, GALLERY_BATCH_MAX } = await import("../lib/gallery/rules.ts");
  assert.equal(titleFromFileName("uch_7934-camp.JPG"), "Uch 7934 camp");
  assert.equal(titleFromFileName("december camp.jpeg"), "December camp");
  assert.equal(titleFromFileName(".png"), "Photo");
  assert.equal(titleFromFileName("a.png"), "Photo A");
  assert.equal(titleFromFileName("x".repeat(200) + ".jpg").length, 120);
  assert.equal(GALLERY_BATCH_MAX, 50);
});

test("gallery: big camera photos are shrunk before upload (longest side 2,560 px), small ones go as they are", async () => {
  const { shrinkSize, needsShrink } = await import("../lib/gallery/rules.ts");
  assert.deepEqual(shrinkSize(6000, 4000), { width: 2560, height: 1707 });
  assert.deepEqual(shrinkSize(4000, 6000), { width: 1707, height: 2560 });
  assert.deepEqual(shrinkSize(1200, 800), { width: 1200, height: 800 });   // never enlarged
  assert.equal(needsShrink(14.9 * 1024 * 1024, 6000, 4000), true);
  assert.equal(needsShrink(2 * 1024 * 1024, 3000, 2000), true);          // too wide
  assert.equal(needsShrink(1 * 1024 * 1024, 2000, 1500), false);
});

test("gallery: positioning a photo in its card frame (drag moves the frame's centre, within 0–100)", async () => {
  const { focusPosition, dragFocus, coverOverflow } = await import("../lib/gallery/rules.ts");
  assert.equal(focusPosition({}), "50% 30%");
  assert.equal(focusPosition({ focusX: 40, focusY: 10 }), "40% 10%");
  // A tall photo (portrait) in a 4:3 frame: only up and down can move.
  assert.deepEqual(coverOverflow(3000, 4000, 400, 300), { x: 0, y: 233.33333333333337 });
  assert.equal(dragFocus(30, 100, 200), 0);     // dragging the photo down shows more of its top
  assert.equal(dragFocus(30, -50, 200), 55);
  assert.equal(dragFocus(50, 80, 0), 50);       // no room that way: unchanged
  assert.equal(dragFocus(95, -400, 100), 100);
});

test("gallery: what a photo is for; the filter offers only the categories a year has, All by default", () => {
  const photos = [{ id: "a", category: "COMPETITIONS" }, { id: "b", category: "DECEMBER_CAMP" }, { id: "c" }, { id: "d", category: "DECEMBER_CAMP" }];
  assert.deepEqual(categoriesIn(photos), ["DECEMBER_CAMP", "COMPETITIONS", "OTHER"]);
  assert.equal(inCategory(photos, "ALL").length, 4);
  assert.deepEqual(inCategory(photos, "DECEMBER_CAMP").map((p) => p.id), ["b", "d"]);
  assert.deepEqual(inCategory(photos, "OTHER").map((p) => p.id), ["c"]);
  assert.equal(categoryLabel("SUMMER_CAMP"), "Summer Camp");
  assert.equal(categoryLabel(undefined), "Other");
});

test("gallery: 12 photos a page, Previous / Next", () => {
  const thirty = Array.from({ length: 30 }, (_, i) => i);
  assert.equal(pageCount(0), 1);
  assert.equal(pageCount(12), 1);
  assert.equal(pageCount(30), 3);
  assert.deepEqual(pageOf(thirty, 0), thirty.slice(0, 12));
  assert.deepEqual(pageOf(thirty, 2), [24, 25, 26, 27, 28, 29]);
  assert.equal(pageStart(1, 30), 12);
  assert.equal(pageRange(1, 30), "Photos 13–24 of 30");
  assert.equal(pageRange(2, 30), "Photos 25–30 of 30");
  // A page past the end (a photo was removed) falls back to the last page.
  assert.equal(clampPage(3, 24), 1);
  assert.equal(clampPage(-1, 24), 0);
});
