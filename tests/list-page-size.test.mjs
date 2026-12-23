import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

// Owner 2026-12-23: "To all page, list in our system, it should not show more than 15 records, there should next and
// previous to visit the other records."
const root = new URL("..", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1");
const read = (p) => readFileSync(join(root, p), "utf8");

test("one list size for the whole LMS: 15", async () => {
  const { LIST_PAGE_SIZE } = await import("../lib/list-page-size.ts");
  assert.equal(LIST_PAGE_SIZE, 15);
  const { LIST_PAGE_SIZE: book } = await import("../lib/camp/journey-2026.ts");
  assert.equal(book, LIST_PAGE_SIZE);
});

test("a list page asked for without a size gets 15 (the API client)", () => {
  const client = read("lib/api/client.ts");
  assert.match(client, /export function withListPageSize\(/);
  assert.match(client, /Object\.entries\(withListPageSize\(query\)\)/);
  assert.match(client, /asksForPage && !hasSize \? \{ \.\.\.query, limit: LIST_PAGE_SIZE \}/);
});

test("no list keeps its own page size", () => {
  const files = [];
  const walk = (dir) => {
    for (const name of readdirSync(join(root, dir))) {
      const p = `${dir}/${name}`;
      if (statSync(join(root, p)).isDirectory()) { if (name !== "_unsupported") walk(p); }
      else if (/\.tsx?$/.test(name)) files.push(p);
    }
  };
  walk("app");
  walk("lib");
  const offenders = files.filter((p) => {
    const src = read(p).replace(/LEGACY_LIMIT\s*=\s*\d+/g, "");
    // A constant page size, or a page asked for with more than 15 rows.
    return /\b(PAGE_SIZE|LIMIT)\s*=\s*\d+\s*;/.test(src) || /\bpage\b[^;\n]{0,300}\blimit:\s*(1[6-9]|[2-9]\d)\b/.test(src);
  });
  assert.deepEqual(offenders, [], "use LIST_PAGE_SIZE from lib/list-page-size.ts");
});

test("whole lists on the page are cut into pages of 15 with Previous / Next", () => {
  const hook = read("app/components/ui/usePagedRows.ts");
  assert.match(hook, /LIST_PAGE_SIZE/);
  for (const p of [
    "app/admin/countries/CountriesAdmin.tsx", "app/admin/student-requests/StudentRequestsClient.tsx", "app/admin/newsletters/NewslettersClient.tsx",
    "app/admin/schools/import/SchoolImport.tsx", "app/components/reports/ReportsHome.tsx", "app/components/reports/MarksReport.tsx",
    "app/components/camp-invitations/SchoolCampInvitations.tsx", "app/components/students/FindStudents.tsx", "app/student/resources/ResourceLibrary.tsx",
  ]) {
    const s = read(p);
    assert.match(s, /usePagedRows\(/, p);
    assert.match(s, /<Pagination \{\.\.\.[a-zA-Z.]*pager\} \/>/, p);
  }
});
