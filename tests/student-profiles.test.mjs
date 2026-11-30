import { test } from "node:test";
import assert from "node:assert/strict";

const { initials, settingKey, visibleSections, PROFILE_PARTS, VISIBILITY_LABEL, PART_LABEL } = await import("../lib/api/student-profiles.ts");

test("student public profiles: initials from the shown name or the username", () => {
  assert.equal(initials("Aline Uwase"), "AU");
  assert.equal(initials("student.j"), "SJ");
  assert.equal(initials("kalisa"), "KA");
  assert.equal(initials(""), "?");
});

test("every part has a settings key, a label and the three visibility choices in plain words", () => {
  assert.deepEqual(PROFILE_PARTS.map(settingKey), ["showName", "showPicture", "showSchool", "showBio", "showAchievements", "showHistory"]);
  for (const p of PROFILE_PARTS) assert.ok(PART_LABEL[p]);
  assert.deepEqual(Object.values(VISIBILITY_LABEL), ["Other students", "ROF staff only", "Only me"]);
});

test("the four sections are always offered: hidden ones say 'not shared', empty ones say so", () => {
  const hidden = { name: true, picture: true, school: true, bio: true, achievements: true, history: true };
  assert.deepEqual(visibleSections({ achievements: null, history: null, hidden }), ["profile", "academic", "achievements", "history"]);
  const shown = { ...hidden, achievements: false, history: false };
  assert.deepEqual(visibleSections({ achievements: [], history: [], hidden: shown }), ["profile", "academic", "achievements", "history"]);
});
