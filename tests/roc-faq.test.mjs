// The public ROC 2027 Q&A (lib/site/roc-faq.ts, app/(auth)/competitions/faq): content, links and where it is linked from.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { FAQ_PATH, ROC_FAQ, ROC_ROUNDS } from "../lib/site/roc-faq.ts";
import { PUBLIC_PAGES } from "../lib/site/seo.ts";

const root = (p) => fileURLToPath(new URL(`../${p}`, import.meta.url));

const links = ROC_FAQ.flatMap((f) => f.blocks.flatMap((b) => {
  const parts = b.kind === "p" ? b.parts : b.kind === "list" ? b.items.flat() : [];
  return parts.filter((p) => typeof p === "object");
}));

/** A page of this app for an LMS path, in any route group. */
function pageExists(path) {
  const segs = path.replace(/^\//, "");
  return [`app/${segs}/page.tsx`, `app/(auth)/${segs}/page.tsx`].some((p) => existsSync(root(p)));
}

test("the 20 questions of the owner's production e-mail, in order, each with an answer and a unique anchor", () => {
  assert.equal(ROC_FAQ.length, 20);
  assert.equal(new Set(ROC_FAQ.map((f) => f.id)).size, 20);
  for (const f of ROC_FAQ) {
    assert.match(f.id, /^[a-z0-9-]+$/);
    assert.ok(f.question.endsWith("?"), f.question);
    assert.ok(f.blocks.length > 0, f.id);
  }
  assert.equal(ROC_FAQ[0].question, "What is the purpose of ROC 2027?");
  assert.equal(ROC_FAQ[19].question, "Where can I get technical support for the LMS?");
  // Owner 2026-12-11: no NESA question (its letter is attached only to the e-mail); the ROC contact e-mail.
  assert.ok(!ROC_FAQ.some((f) => /NESA|MINEDUC/.test(f.question)));
  const contact = ROC_FAQ.find((f) => f.id === "contact").blocks[0];
  assert.deepEqual(contact.lines, ["theoneste.n@rwandaolympiadfoundation.org", "WhatsApp: +250 780 850 611"]);
});

test("the round dates: Rounds 1 and 2 at school, Round 3 in two centres per province", () => {
  assert.deepEqual(ROC_ROUNDS.map((r) => r.date), ["15 January 2027", "12 February 2027", "14 May 2027"]);
  assert.deepEqual(ROC_ROUNDS.map((r) => r.place), ["At school", "At school", "Two centres in each province"]);
  const table = ROC_FAQ.find((f) => f.id === "dates").blocks.find((b) => b.kind === "table");
  assert.deepEqual(table.rows.map((r) => [r[0], r[3]]), [["15 January 2027", "Schools"], ["12 February 2027", "Schools"], ["14 May 2027", "Two centres in each province"]]);
});

test("every link is an existing LMS page or an https address", () => {
  assert.ok(links.length >= 10);
  for (const l of links) {
    if (l.href.startsWith("/")) assert.ok(pageExists(l.href), `${l.href} has no page`);
    else assert.match(l.href, /^https:\/\//, l.href);
  }
});

test("the page is public: in the sitemap, outside the signed-in areas, linked from the home page footer", () => {
  assert.ok(pageExists(FAQ_PATH));
  assert.ok(PUBLIC_PAGES.includes(FAQ_PATH));
  const footer = readFileSync(root("app/components/home/HomeFooter.tsx"), "utf8");
  assert.equal(footer.split(`"${FAQ_PATH}"`).length - 1, 2, "in Learning resources and in the bottom bar");
  const shell = readFileSync(root("app/components/shell/AuthShell.tsx"), "utf8");
  assert.match(shell, /"\/competitions\/faq": \{ title: "ROC 2027 Q&A"/);
  // The two ROC photographs (owner 2026-12-11): the introduction and the brand panel.
  for (const photo of ["public/home/roc-exam-hall.jpg", "public/home/roc-classroom.jpg"]) assert.ok(existsSync(root(photo)), `${photo} is missing`);
  assert.match(shell, /"\/competitions\/faq": \{ src: "\/home\/roc-classroom\.jpg"/);
});

test("the questions open on click (owner 2026-12-11): one <details> per question, bold only when open, and a show-all control", () => {
  const page = readFileSync(root("app/(auth)/competitions/faq/page.tsx"), "utf8");
  assert.match(page, /<details key=\{f\.id\} id=\{f\.id\} data-faq-item/);
  assert.match(page, /font-normal[^"]*group-open:font-bold/);
  const controls = readFileSync(root("app/(auth)/competitions/faq/FaqControls.tsx"), "utf8");
  assert.match(controls, /Show all answers/);
  assert.match(controls, /window\.location\.hash/);
});
