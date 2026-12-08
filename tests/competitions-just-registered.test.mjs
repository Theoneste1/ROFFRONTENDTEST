// Competitions (owner 2026-12-08): after registering, the school lands on the check page and finds itself on the list.
import { test } from "node:test";
import assert from "node:assert/strict";
import { checkUrlAfterRegistration, parseJustRegistered, registeredCodeFrom } from "../lib/competitions/just-registered.ts";

const RECEIPT = {
  reference: "ROC27-000123", schoolName: "GS Remera", schoolCode: "110101", editionName: "Rwanda Olympiad Competition 2027",
  submittedAt: "2026-12-08T10:00:00.000Z", status: "SUBMITTED", counts: { primaryP5P6: 0, juniorS1S3: 40, seniorS4S5: 25 },
};

test("the redirect after registering carries the school's 6-digit code, or a plain marker", () => {
  assert.equal(checkUrlAfterRegistration("110101"), "/competitions/check?registered=110101");
  assert.equal(checkUrlAfterRegistration(""), "/competitions/check?registered=1");
  assert.equal(checkUrlAfterRegistration("12ab"), "/competitions/check?registered=1");
});

test("the check page reads only a 6-digit code from the address", () => {
  assert.equal(registeredCodeFrom("110101"), "110101");
  assert.equal(registeredCodeFrom("1"), "");
  assert.equal(registeredCodeFrom("<script>"), "");
  assert.equal(registeredCodeFrom(null), "");
});

test("a stored receipt is read back whole; zero students in a level is kept as 0", () => {
  assert.deepEqual(parseJustRegistered(JSON.stringify(RECEIPT)), RECEIPT);
  assert.deepEqual(parseJustRegistered(JSON.stringify(RECEIPT), "110101"), RECEIPT);
});

test("a receipt for another school, a broken or an empty one is ignored", () => {
  assert.equal(parseJustRegistered(JSON.stringify(RECEIPT), "220202"), null);
  assert.equal(parseJustRegistered("{not json"), null);
  assert.equal(parseJustRegistered(null), null);
  assert.equal(parseJustRegistered(JSON.stringify({ schoolName: "x" })), null);
});

test("the receipt holds no contact or bank details", () => {
  const keys = Object.keys(parseJustRegistered(JSON.stringify({ ...RECEIPT, email: "a@b.rw", schoolBank: { accountNumber: "1" } })));
  assert.deepEqual(keys.sort(), ["counts", "editionName", "reference", "schoolCode", "schoolName", "status", "submittedAt"]);
});
