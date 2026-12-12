// Newsletters (owner 2026-12-10): the Super Administrator's drafts page helpers (lib/admin/newsletters.ts).
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  BUILT_IN_IMAGES, SECTION_ORDER, SECTION_SPECS, moved, newSection, newslettersNavVisible, placeholderCount, previewFileIds, previewImageSrc,
  sectionSummary, stylesFromHtml, withImageSrcs,
} from "@/lib/admin/newsletters";
import { KNOWN_FEATURES } from "@/lib/api/capabilities";
import { SIDEBAR_CATALOGUE } from "@/lib/navigation/sidebar-visibility";
import { SUPER_ADMIN_GUIDE } from "@/lib/help/content-admins";

const FILE = "3f2b8c1e-1d2a-4c3b-9e8f-0a1b2c3d4e5f";
const detection = (features) => ({ state: "NEW", features, roles: [] });

test("the menu: Super Administrators only, with a backend advertising newsletters", () => {
  assert.ok(KNOWN_FEATURES.includes("newsletters"));
  const on = detection(["newsletters"]);
  assert.equal(newslettersNavVisible(on, "SUPER_ADMIN"), true);
  assert.equal(newslettersNavVisible(on, "ADMIN"), false);
  assert.equal(newslettersNavVisible(detection([]), "SUPER_ADMIN"), false);
  assert.ok(SIDEBAR_CATALOGUE["/admin"].some((i) => i.href === "/admin/newsletters"));
  assert.ok(SUPER_ADMIN_GUIDE.topics.some((t) => t.paths?.includes("/admin/newsletters")));
});

test("every section type has a form, and a new section has every field and a fresh id", () => {
  assert.deepEqual([...SECTION_ORDER].sort(), Object.keys(SECTION_SPECS).sort());
  const ids = new Set(["people-1"]);
  const s = newSection("people", ids);
  assert.equal(s.id, "people-2");
  assert.equal(s.type, "people");
  for (const f of SECTION_SPECS.people.fields) assert.ok(f.key in s, f.key);
  assert.equal(s.items.length, 1);
  assert.equal(newSection("stats", new Set()).tone, "blue");
  assert.equal(newSection("hero", new Set()).image, null);
});

test("moving sections and items; summaries; placeholders still to fill in", () => {
  assert.deepEqual(moved(["a", "b", "c"], 0, 1), ["b", "a", "c"]);
  assert.deepEqual(moved(["a", "b", "c"], 0, -1), ["a", "b", "c"]);
  assert.deepEqual(moved(["a", "b", "c"], 2, 1), ["a", "b", "c"]);
  assert.equal(sectionSummary({ id: "x", type: "text", heading: "", body: "**Merry** Christmas", align: "center" }), "Merry Christmas");
  assert.equal(sectionSummary({ id: "x", type: "hero", kicker: "", title: "", text: "", image: null }), "(empty)");
  const c = { subject: "S [x]", preheader: "", issueLabel: "", sections: [
    { id: "a", type: "people", kicker: "", title: "", intro: "", items: [{ image: null, name: "Edmond [surname]", detail: "[Olympiads]", label: "", highlight: "MIT", sub: "" }] },
  ] };
  assert.equal(placeholderCount(c), 3);
});

test("the preview: inline styles are lifted out (the page's security policy would block them), scripts and handlers dropped", () => {
  const html = `<html><head><style>.a{color:red}</style></head><body style="margin:0;font-family:'Segoe UI'">`
    + `<p style="color:#00428C" onclick="alert(1)">x &amp; y</p><td style="background-image:url('rof-image:builtin:pamo-stage')">b</td>`
    + `<script>alert(1)</script></body></html>`;
  const r = stylesFromHtml(html);
  assert.ok(!/style=/.test(r.html.replace(/data-nl-style/g, "")), r.html);
  assert.ok(!/<style|<script|onclick/i.test(r.html));
  assert.equal(r.css, ".a{color:red}");
  assert.deepEqual(r.styles, ["margin:0;font-family:'Segoe UI'", "color:#00428C", "background-image:url('rof-image:builtin:pamo-stage')"]);
  assert.match(r.html, /<p data-nl-style="1">x &amp; y<\/p>/);
});

test("the preview's photos: the logo, built-in ROF photos, and uploaded photos once loaded", () => {
  const files = new Map([[FILE, "blob:http://lms/abc"]]);
  assert.equal(previewImageSrc("rof-image:logo", files), "/logo.png");
  assert.equal(previewImageSrc("rof-image:builtin:pamo-stage", files), "/newsletter/pamo-stage.jpg");
  assert.equal(previewImageSrc("rof-image:builtin:../secret", files), null);
  assert.equal(previewImageSrc(`rof-image:file:${FILE}`, files), "blob:http://lms/abc");
  assert.equal(previewImageSrc(`rof-image:file:${FILE.replace("3f", "4f")}`, files), null);
  const html = `<img src="rof-image:logo"><td background="rof-image:file:${FILE}"><img src="rof-image:file:${FILE}">`;
  assert.deepEqual(previewFileIds(html), [FILE]);
  assert.equal(withImageSrcs(html, files), `<img src="/logo.png"><td background="blob:http://lms/abc"><img src="blob:http://lms/abc">`);
  for (const b of BUILT_IN_IMAGES) assert.match(b.key, /^[a-z-]+$/);
});
