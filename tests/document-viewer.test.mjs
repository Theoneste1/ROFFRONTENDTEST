// The in-LMS document viewer (owner 2026-11-29; lib/documents/viewer.ts): how each stored type is shown, why some are
// downloaded instead, and the links and images a converted Word document may keep.
import { test } from "node:test";
import assert from "node:assert/strict";

import { MAX_DOCX_BYTES, MAX_TEXT_BYTES, documentKind, downloadReason, safeHref, safeImageSrc } from "../lib/documents/viewer.ts";

const DOCX = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

test("shown inside the LMS: PDF, common images, text and Word .docx (by type, or by name when the type is generic)", () => {
  assert.equal(documentKind("application/pdf", "paper.pdf", 1000), "pdf");
  assert.equal(documentKind("application/octet-stream", "Paper.PDF", 1000), "pdf");
  for (const m of ["image/jpeg", "image/png", "image/webp", "image/gif"]) assert.equal(documentKind(m, "x", 10), "image", m);
  assert.equal(documentKind("text/plain", "notes.txt", 100), "text");
  assert.equal(documentKind(DOCX, "brief.docx", 1000), "docx");
});

test("downloaded instead, with the reason: HEIC photos, PowerPoint, old Word, ZIP, e-books, very large text or Word files", () => {
  for (const [m, n] of [["image/heic", "IMG_1.HEIC"], ["application/vnd.openxmlformats-officedocument.presentationml.presentation", "s.pptx"], ["application/vnd.ms-powerpoint", "s.ppt"],
    ["application/msword", "old.doc"], ["application/zip", "all.zip"], ["application/epub+zip", "book.epub"]]) {
    assert.equal(documentKind(m, n, 1000), "download", n);
    assert.match(downloadReason(m, n, 1000), /Download it/, n);
  }
  assert.equal(documentKind("text/plain", "big.txt", MAX_TEXT_BYTES + 1), "download");
  assert.match(downloadReason("text/plain", "big.txt", MAX_TEXT_BYTES + 1), /too large/);
  assert.equal(documentKind(DOCX, "big.docx", MAX_DOCX_BYTES + 1), "download");
  assert.match(downloadReason(DOCX, "big.docx", MAX_DOCX_BYTES + 1), /too large/);
  assert.match(downloadReason("image/heic", "a.heic"), /iPhone photo/);
  assert.match(downloadReason("application/vnd.ms-powerpoint", "s.ppt"), /PowerPoint/);
});

test("a converted Word document keeps web and e-mail links only, and embedded raster images only", () => {
  assert.equal(safeHref("https://rwandaolympiadfoundation.org"), "https://rwandaolympiadfoundation.org");
  assert.equal(safeHref("mailto:info@example.org"), "mailto:info@example.org");
  for (const bad of ["javascript:alert(1)", " JavaScript:alert(1)", "data:text/html,<b>x</b>", "file:///etc/passwd", "", null, undefined]) assert.equal(safeHref(bad), null, String(bad));
  assert.equal(safeImageSrc("data:image/png;base64,iVBORw0KGgo="), "data:image/png;base64,iVBORw0KGgo=");
  for (const bad of ["data:image/svg+xml;base64,PHN2Zz4=", "https://tracker.example/pixel.png", "javascript:x", null]) assert.equal(safeImageSrc(bad), null, String(bad));
});
