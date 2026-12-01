// PDFs are drawn by pdf.js (app/components/ui/PdfPages.tsx) so they show on phones too (2026-12-01). Its worker is
// served from our own site: public/pdf.worker.min.mjs must be the exact worker of the installed pdfjs-dist (pdf.js
// refuses a worker of another version). After upgrading pdfjs-dist, copy
// node_modules/pdfjs-dist/legacy/build/pdf.worker.min.mjs to public/.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

test("public/pdf.worker.min.mjs is the installed pdfjs-dist legacy worker", () => {
  const ours = readFileSync(new URL("../public/pdf.worker.min.mjs", import.meta.url));
  const installed = readFileSync(new URL("../node_modules/pdfjs-dist/legacy/build/pdf.worker.min.mjs", import.meta.url));
  assert.ok(ours.equals(installed), "copy node_modules/pdfjs-dist/legacy/build/pdf.worker.min.mjs to public/");
});
