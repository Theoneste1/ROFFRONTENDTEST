// Competitions (2026-12-08): lib/competitions/registration.ts — the public form's rules, body and error mapping.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  NAME_MESSAGE, NO_STUDENTS_MESSAGE, PHONE_MESSAGE, accountNumberProblem, bankProblems, buildRegistration, editionNotice, emailProblem, emptyDraft,
  fieldErrorsFromDetails, firstSectionWithError, levelWarnings, nameProblem, newIdempotencyKey, parseCount, phoneProblem, schoolCodeProblem, sectionOf,
  tidyPhone, validateRegistration,
} from "../lib/competitions/registration.ts";
import { ApiError } from "../lib/api/errors.ts";

const BANKS = [
  { name: "Bank of Kigali Plc", minDigits: null, maxDigits: null, instruction: "As the bank shows it." },
  { name: "Umwalimu SACCO", minDigits: 12, maxDigits: 12, instruction: "Umwalimu SACCO account numbers must contain exactly 12 digits." },
  { name: "Range Bank", minDigits: 10, maxDigits: 14, instruction: "10 to 14 digits." },
];

function valid() {
  const d = emptyDraft();
  const p = { firstName: "Aline", lastName: "Uwase", email: "aline@example.rw", phone: "0788123456" };
  d.contact = { ...p, role: "TEACHER", roleOther: "" };
  d.school = { ...d.school, mode: "listed", province: "Kigali City", district: "Gasabo", sector: "Remera", schoolId: "s1", schoolName: "GS Remera", schoolCode: "110101" };
  d.schoolType = "PUBLIC";
  d.headTeacher = { firstName: "Jean", lastName: "Mugabo", email: "head@example.rw", phone: "+250788000111" };
  d.coordinator = { firstName: "Eric", lastName: "Habimana", email: "eric@example.rw", phone: "0722000111", testDeliveryEmail: "tests@example.rw", record: null };
  d.studentCounts = { primaryP5P6: "", juniorS1S3: "40", seniorS4S5: "0" };
  return d;
}

test("names: accented, apostrophe, hyphen, period and other scripts are accepted; digits and symbols are not", () => {
  for (const ok of ["Aline", "Ange-Marie", "N'Guessan", "O’Brien", "Jean-Paul II".replace("II", "Jr."), "Émilie", "Zoë", "Ntawukuriryayo", "José María", "Дмитрий", "  Uwase   Aline "]) {
    assert.equal(nameProblem(ok), undefined, ok);
  }
  for (const bad of ["Aline2", "R2-D2", "John_Doe", "<b>", "a@b", "---", "'.", "😀"]) assert.equal(nameProblem(bad), NAME_MESSAGE, bad);
  assert.equal(nameProblem("   "), "Enter a first name.");
  assert.equal(nameProblem("", "last name"), "Enter a last name.");
  assert.equal(nameProblem("a".repeat(61)), "Use at most 60 characters.");
  // NFC: a decomposed accent counts as one letter and is accepted.
  assert.equal(nameProblem("Émilie"), undefined);
});

test("e-mails: one @, a domain with a dot and a TLD of 2+ letters, no spaces", () => {
  for (const ok of ["a@b.rw", " Name.Surname@School.AC.RW ", "x+y@mail.example.com"]) assert.equal(emailProblem(ok), undefined, ok);
  for (const bad of ["a@b", "a@b.c", "a b@c.rw", "a@@b.rw", "@b.rw", "a@.rw", "a@b.r2", `${"a".repeat(250)}@b.rw`]) assert.ok(emailProblem(bad), bad);
  assert.equal(emailProblem(""), "Enter an e-mail address.");
});

test("phones: the existing normaliser; Rwanda numbers become E.164 on blur", () => {
  for (const ok of ["0788123456", "+250788123456", "250 788 123 456", "+44 20 7946 0958"]) assert.equal(phoneProblem(ok), undefined, ok);
  for (const bad of ["0788", "0688123456", "+2507881234567", "hello"]) assert.equal(phoneProblem(bad), PHONE_MESSAGE, bad);
  assert.equal(tidyPhone("078 812 3456"), "+250788123456");
  assert.equal(tidyPhone("0788"), "0788");
});

test("school code: exactly 6 digits (spaces ignored)", () => {
  assert.equal(schoolCodeProblem("110101"), undefined);
  assert.equal(schoolCodeProblem("110 101"), undefined);
  for (const bad of ["11010", "1101011", "11O101", "abcdef"]) assert.equal(schoolCodeProblem(bad), "A school code is exactly 6 digits.", bad);
  assert.ok(schoolCodeProblem(""));
});

test("bank account: only the API's rule per bank (min/max digits), else the general rule; spaces and hyphens ignored", () => {
  assert.equal(accountNumberProblem(BANKS[1], "1234 5678 9012"), undefined);
  assert.equal(accountNumberProblem(BANKS[1], "12345678901"), BANKS[1].instruction);
  assert.equal(accountNumberProblem(BANKS[2], "1234-56789-0"), undefined);
  assert.equal(accountNumberProblem(BANKS[2], "123456789012345"), "10 to 14 digits.");
  assert.equal(accountNumberProblem(BANKS[2], "12345ABCDE"), "10 to 14 digits.");
  // No rule: 5–40 letters / digits / spaces / hyphens, with a digit.
  assert.equal(accountNumberProblem(BANKS[0], "AB-12345"), undefined);
  assert.ok(accountNumberProblem(BANKS[0], "ABCDEF"));
  assert.ok(accountNumberProblem(BANKS[0], "12"));
  // Both empty is fine (optional); either alone needs the other; the bank must be from the list.
  assert.deepEqual(bankProblems({ bankName: "", accountNumber: "" }, BANKS), {});
  assert.ok(bankProblems({ bankName: "Umwalimu SACCO", accountNumber: "" }, BANKS).accountNumber);
  assert.ok(bankProblems({ bankName: "", accountNumber: "123456789012" }, BANKS).bankName);
  assert.ok(bankProblems({ bankName: "Unknown Bank", accountNumber: "123456789012" }, BANKS).bankName);
});

test("estimated counts: whole numbers 0–5000 (blank = 0), and at least one student", () => {
  assert.equal(parseCount(""), 0);
  assert.equal(parseCount(" 25 "), 25);
  assert.equal(parseCount("5000"), 5000);
  for (const bad of ["5001", "-1", "2.5", "ten"]) assert.equal(parseCount(bad), null, bad);
  const d = valid();
  d.studentCounts = { primaryP5P6: "0", juniorS1S3: "", seniorS4S5: "0" };
  assert.equal(validateRegistration(d, BANKS).studentCounts, NO_STUDENTS_MESSAGE);
  d.studentCounts.seniorS4S5 = "abc";
  const e = validateRegistration(d, BANKS);
  assert.ok(e["studentCounts.seniorS4S5"]);
  assert.equal(e.studentCounts, undefined);
});

test("a complete draft is valid; the body is cleaned and has only the contract's fields", () => {
  const d = valid();
  d.contact.email = " Aline@Example.RW ";
  d.contact.firstName = "  aline   marie ";
  d.comments = "  Hello\u0007 ";
  d.schoolBank = { bankName: "Umwalimu SACCO", accountNumber: "1234-5678-9012" };
  assert.deepEqual(validateRegistration(d, BANKS), {});
  const body = buildRegistration(d, "ed1");
  assert.deepEqual(Object.keys(body).sort(), ["comments", "contact", "coordinator", "editionId", "headTeacher", "school", "schoolBank", "schoolType", "studentCounts"]);
  assert.equal(body.contact.email, "aline@example.rw");
  assert.equal(body.contact.firstName, "aline marie");
  assert.equal(body.contact.phone, "+250788123456");
  assert.equal("roleOther" in body.contact, false);
  assert.deepEqual(body.school, { schoolId: "s1" });
  assert.deepEqual(body.schoolBank, { bankName: "Umwalimu SACCO", accountNumber: "123456789012" });
  assert.deepEqual(body.studentCounts, { primaryP5P6: 0, juniorS1S3: 40, seniorS4S5: 0 });
  assert.equal(body.comments, "Hello");
});

test("not listed: name, 6-digit code and place required, cell optional; role Other needs a description", () => {
  const d = valid();
  d.school = { ...d.school, mode: "notListed", schoolId: "", sector: "", notListed: { name: "GS", code: "12", cell: "" } };
  d.contact.role = "OTHER";
  const e = validateRegistration(d, BANKS);
  assert.ok(e["school.notListed.name"] && e["school.notListed.code"] && e["school.notListed.sector"] && e["contact.roleOther"]);
  d.school = { ...d.school, sector: "Remera", notListed: { name: "GS Nyabisindu", code: "110 999", cell: "Kibaza" } };
  d.contact.roleOther = "Bursar";
  assert.deepEqual(validateRegistration(d, BANKS), {});
  const body = buildRegistration(d, "ed1");
  assert.deepEqual(body.school, { notListed: { name: "GS Nyabisindu", code: "110999", province: "Kigali City", district: "Gasabo", sector: "Remera", cell: "Kibaza" } });
  assert.equal(body.contact.roleOther, "Bursar");
  // No school chosen at all.
  assert.ok(validateRegistration({ ...d, school: { ...d.school, mode: "" } }, BANKS)["school.schoolId"]);
});

test("sections: field paths map to the five sections; the first section with a problem", () => {
  assert.equal(sectionOf("contact.phone"), "you");
  assert.equal(sectionOf("headTeacher.email"), "school");
  assert.equal(sectionOf("schoolBank.accountNumber"), "school");
  assert.equal(sectionOf("coordinator.testDeliveryEmail"), "teacher");
  assert.equal(sectionOf("studentCounts"), "students");
  assert.equal(sectionOf("comments"), "extra");
  assert.equal(firstSectionWithError({ comments: "x", "coordinator.phone": "y" }), "teacher");
  assert.equal(firstSectionWithError({}), null);
});

test("the backend's field errors (dotted paths) come back to the fields, whatever their shape", () => {
  assert.deepEqual(fieldErrorsFromDetails({ "headTeacher.phone": "Bad phone", "contact.email": ["Bad e-mail"], unknownField: "x" }), { "headTeacher.phone": "Bad phone", "contact.email": "Bad e-mail" });
  assert.deepEqual(fieldErrorsFromDetails({ errors: { "school.notListed.code": "Taken" } }), { "school.notListed.code": "Taken" });
  assert.deepEqual(fieldErrorsFromDetails([{ path: "coordinator.testDeliveryEmail", message: "Invalid" }]), { "coordinator.testDeliveryEmail": "Invalid" });
  assert.deepEqual(fieldErrorsFromDetails(["studentCounts.juniorS1S3 must not be greater than 5000"]), { "studentCounts.juniorS1S3": "studentCounts.juniorS1S3 must not be greater than 5000" });
  assert.deepEqual(fieldErrorsFromDetails(null), {});
  // A body with `errors` and no `details` keeps them; a 409 keeps its submittedAt.
  assert.deepEqual(ApiError.fromBody(422, { statusCode: 422, code: "VALIDATION_FAILED", message: "x", errors: { "contact.phone": "Bad" } }, "f").details, { "contact.phone": "Bad" });
  assert.deepEqual(ApiError.fromBody(409, { statusCode: 409, code: "ALREADY_REGISTERED", message: "x", submittedAt: "2027-01-02T00:00:00Z" }, "f").details, { submittedAt: "2027-01-02T00:00:00Z" });
  assert.equal(ApiError.fromBody(404, { statusCode: 404, code: "NOT_FOUND", message: "x" }, "f").details, undefined);
});

test("level mismatch is a soft warning, only when the school's levels are known", () => {
  const counts = { primaryP5P6: "10", juniorS1S3: "20", seniorS4S5: "0" };
  assert.deepEqual(levelWarnings(null, counts), {});
  assert.deepEqual(levelWarnings([], counts), {});
  assert.deepEqual(Object.keys(levelWarnings(["OL", "AL"], counts)), ["primaryP5P6"]);
  assert.equal(levelWarnings(["OL"], counts).primaryP5P6, "Our records do not list primary classes at this school — please check the number.");
  assert.deepEqual(levelWarnings([{ code: "pr" }, { code: "OL" }], counts), {});
  assert.deepEqual(Object.keys(levelWarnings(["PR"], { ...counts, seniorS4S5: "5" })), ["juniorS1S3", "seniorS4S5"]);
});

test("one Idempotency-Key per session: a UUID v4", () => {
  const k = newIdempotencyKey();
  assert.match(k, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  assert.notEqual(newIdempotencyKey(), k);
});

test("the edition's notice: open, not yet open (with its date), closed (the administrators' message)", () => {
  const day = (iso) => iso.slice(0, 10);
  const base = { name: "ROC 2027", registrationOpensAt: "2027-01-10T08:00:00Z", message: null };
  assert.equal(editionNotice(null, day).tone, "none");
  assert.deepEqual(editionNotice({ ...base, registrationState: "OPEN" }, day), { tone: "open", text: "" });
  assert.equal(editionNotice({ ...base, registrationState: "NOT_YET_OPEN" }, day).text, "Registration for ROC 2027 opens on 2027-01-10.");
  assert.equal(editionNotice({ ...base, registrationState: "CLOSED", message: "See you next year." }, day).text, "See you next year.");
});

test("\"Use our records\": only a phone (when none is on record) and an optional tests e-mail; the body asks the server to fill the rest", () => {
  const hint = { name: "C. Ingabire", email: "r***y@school.rw", phone: "+250••••••566", hasPhone: true };
  const d = valid();
  d.coordinator = { firstName: "", lastName: "", email: "", phone: "", testDeliveryEmail: "", record: hint };
  assert.deepEqual(validateRegistration(d, BANKS), {});
  assert.deepEqual(buildRegistration(d, "ed1").coordinator, { useSchoolRecord: true });
  d.coordinator.phone = "0733 111 222";
  d.coordinator.testDeliveryEmail = " Exams@School.RW ";
  assert.deepEqual(buildRegistration(d, "ed1").coordinator, { useSchoolRecord: true, phone: "+250733111222", testDeliveryEmail: "exams@school.rw" });
  d.coordinator.testDeliveryEmail = "not-an-email";
  assert.ok(validateRegistration(d, BANKS)["coordinator.testDeliveryEmail"]);
  // No phone on record: a phone is required.
  d.coordinator = { firstName: "", lastName: "", email: "", phone: "", testDeliveryEmail: "", record: { ...hint, phone: null, hasPhone: false } };
  assert.ok(validateRegistration(d, BANKS)["coordinator.phone"]);
  // The record is never sent as names or e-mails.
  d.coordinator.phone = "0733111222";
  const text = JSON.stringify(buildRegistration(d, "ed1"));
  for (const v of ["Ingabire", "r***y", "566"]) assert.ok(!text.includes(v), v);
});
