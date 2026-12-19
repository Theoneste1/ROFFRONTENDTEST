// Group chat (owner 2026-12-19): reactions, @tags and choice questions on the website (lib/communication-groups/chat.ts),
// and the discussion showing usernames only, pictures and a member's card (source checks of the component).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { REACTIONS, insertTag, percent, pollOptions, pollProblem, pollStatus, tagBeingTyped, votersCsv, withTags } from "../lib/communication-groups/chat.ts";
import { KNOWN_FEATURES } from "../lib/api/capabilities.ts";

const NOW = new Date("2026-12-19T10:00:00Z");

test("the groupChat capability is known; five reactions, each with a label", () => {
  assert.ok(KNOWN_FEATURES.includes("groupChat"));
  assert.deepEqual(REACTIONS.map((r) => r.type), ["LIKE", "LOVE", "CELEBRATE", "LAUGH", "QUESTION"]);
  for (const r of REACTIONS) assert.ok(r.emoji && r.label);
});

test("a choice question: 2 to 10 distinct options, empty boxes ignored, a future closing time", () => {
  assert.equal(pollProblem("Which camp?", ["Mathematics", "", "Computing"], null, NOW), null);
  assert.match(pollProblem("Which camp?", ["Mathematics", ""], null, NOW), /at least 2 options/);
  assert.match(pollProblem("Which camp?", ["Yes", "yes"], null, NOW), /there twice/);
  assert.match(pollProblem("x", ["A", "B"], null, NOW), /Write the question/);
  assert.match(pollProblem("Which?", Array.from({ length: 11 }, (_, i) => `O${i}`), null, NOW), /at most 10 options/);
  assert.match(pollProblem("Which?", ["A", "B"], "2026-12-19T09:00:00Z", NOW), /in the future/);
  assert.equal(pollProblem("Which?", ["A", "B"], "2026-12-19T12:00:00Z", NOW), null);
  assert.deepEqual(pollOptions(["  Mathematics   Camp ", "", "Computing"]), ["Mathematics Camp", "Computing"]);
  assert.equal(percent(1, 3), 33);
  assert.equal(percent(0, 0), 0);
  assert.equal(pollStatus({ open: false, closesAt: null }, String), "Closed");
  assert.equal(pollStatus({ open: true, closesAt: null }, String), null);
  assert.equal(pollStatus({ open: true, closesAt: "X" }, (x) => `on ${x}`), "Closes on X");
});

test("@tags: only members the backend found tagged (and @all when tagged) become tags; e-mail addresses never", () => {
  const parts = withTags("Hi @Grace.Uwase and @stranger, mail ann@example.org. @all!", [{ id: "u1", username: "grace.uwase" }], true);
  assert.deepEqual(parts.filter((p) => p.tag).map((p) => [p.text, p.tag.userId]), [["@Grace.Uwase", "u1"], ["@all", null]]);
  assert.equal(parts.map((p) => p.text).join(""), "Hi @Grace.Uwase and @stranger, mail ann@example.org. @all!");
  assert.deepEqual(withTags("Hello @all", [], false).filter((p) => p.tag), []);
});

test("@ suggestions: the name being typed, and inserting the chosen username", () => {
  assert.deepEqual(tagBeingTyped("Hi @gr", 6), { start: 3, query: "gr" });
  assert.deepEqual(tagBeingTyped("Hi @", 4), { start: 3, query: "" });
  assert.equal(tagBeingTyped("mail ann@ex", 11), null);
  assert.equal(tagBeingTyped("Hi there", 8), null);
  assert.deepEqual(insertTag("Hi @gr and more", 6, "grace.uwase"), { text: "Hi @grace.uwase  and more", caret: 16 });
});

test("who chose what downloads as CSV", () => {
  const csv = votersCsv([{ label: "Mathematics, Camp", voters: [{ username: "grace", role: "STUDENT", answeredAt: "2026-12-19T10:00:00Z" }, { username: null, role: null, answeredAt: "t" }] }]);
  assert.equal(csv, 'Option,Username,Role,Answered at\n"Mathematics, Camp",@grace,STUDENT,2026-12-19T10:00:00Z\n"Mathematics, Camp",Former member,,t');
});

test("the discussion shows usernames only (never display names), pictures, and opens a member's card", () => {
  const src = readFileSync(new URL("../app/components/communication-groups/GroupDiscussion.tsx", import.meta.url), "utf8");
  assert.doesNotMatch(src, /displayName/);
  assert.match(src, /AvatarBadge/);
  assert.match(src, /MemberCardDialog/);
  assert.match(src, /data-testid="chat-thread"/);
});
