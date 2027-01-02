import { test } from "node:test";
import assert from "node:assert/strict";
import { galleryFormProblems, photoCount, stepIndex } from "../lib/gallery/rules.ts";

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
