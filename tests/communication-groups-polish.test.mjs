// Communication Groups, found in the local full-application test (2026-12-13):
//  - filters beside a search box were full width (`field` is w-full; adding w-auto does not win): fieldAuto / fieldSmall;
//  - a paged list kept showing the previous page's rows under the new page's footer while loading: dimmed + aria-busy.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const source = (name) => readFileSync(fileURLToPath(new URL(`../app/components/communication-groups/${name}`, import.meta.url)), "utf8");
const FILES = ["GroupsHome.tsx", "GroupMembers.tsx", "GroupDiscussion.tsx", "GroupEmails.tsx", "GroupSettings.tsx"];

test("no field is made narrow by adding w-auto to the full-width field (fieldAuto / fieldSmall instead)", () => {
  for (const f of FILES) assert.doesNotMatch(source(f), /\$\{field\}[^`]*w-auto/, f);
  const shared = source("shared.tsx");
  assert.match(shared, /export const fieldAuto = `w-auto /);
  assert.doesNotMatch(shared.match(/export const fieldAuto = `[^`]*`/)[0], /w-full/);
});

test("every paged list is dimmed and marked busy while its next page loads", () => {
  const lists = {
    "GroupsHome.tsx": ["list"], "GroupMembers.tsx": ["members"], "GroupDiscussion.tsx": ["list"],
    "GroupEmails.tsx": ["history", "members", "detail"], "GroupSettings.tsx": ["reports"],
  };
  for (const [f, queries] of Object.entries(lists)) {
    const s = source(f);
    for (const q of queries) {
      assert.match(s, new RegExp(`dim\\(${q}\\.isPlaceholderData\\)`), `${f}: ${q} dimmed`);
      assert.match(s, new RegExp(`aria-busy=\\{${q}\\.isPlaceholderData\\}`), `${f}: ${q} aria-busy`);
    }
  }
});
