import { test } from "node:test";
import assert from "node:assert/strict";

const { archivedMarksCsv, marksLabel, stateLabel } = await import("../lib/api/archived-marks.ts");

const row = {
  movedAt: "2026-11-29T14:18:48.733Z", paperCode: "GQ5A-X3VU", student: "Anita KANYANA", fromSubject: "Physics", fromTest: "Physics Juniors",
  toSubject: "Computing", toTest: "Computing All", question: 2, marks: 4.5, state: "submitted", markedBy: "guylain",
  comment: 'Good, but "case 2" missing, see page 1', movedBy: "guylain", movedByRole: "MENTOR", reason: "Computing answers sent to Physics",
};

test("marks: a real zero stays 0, none given is —, decimals kept without trailing zeros", () => {
  assert.equal(marksLabel(0), "0");
  assert.equal(marksLabel(null), "—");
  assert.equal(marksLabel(4.5), "4.5");
  assert.equal(marksLabel(7.25), "7.25");
});

test("state labels read as words", () => {
  assert.equal(stateLabel("submitted"), "Submitted");
  assert.equal(stateLabel(""), "—");
});

test("CSV: header, one line per mark, quotes and commas escaped, BOM for Excel", () => {
  const csv = archivedMarksCsv([row, { ...row, question: null, marks: null, comment: null }]);
  assert.ok(csv.startsWith("﻿Moved at,Paper,Student"));
  const lines = csv.trim().split("\r\n");
  assert.equal(lines.length, 3);
  assert.ok(lines[1].includes('"Good, but ""case 2"" missing, see page 1"'));
  assert.ok(lines[1].includes(",2,4.5,Submitted,guylain,"));
  assert.ok(lines[2].includes(",,,Submitted,"));
});
