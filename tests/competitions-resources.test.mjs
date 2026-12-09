// Competitions (2026-12-08): lib/competitions/resources.ts and lib/competitions/admin.ts.
import { test } from "node:test";
import assert from "node:assert/strict";
import { RESOURCE_FILE_RULES, emptyResourceDraft, groupResources, resourceFormData, validateResource, withEdition } from "../lib/competitions/resources.ts";
import { DEFAULT_RESOURCE_LANGUAGE, RESOURCE_LANGUAGES, RESOURCE_LANGUAGE_LABEL } from "../lib/competitions/rules.ts";
import { changedSections, defaultEdition, editionBody, validateEdition } from "../lib/competitions/admin.ts";
import { fromKigaliInput } from "../lib/camp-invitations/rules.ts";

test("resource form: title 3–150, category / subject / type, year 2000–next year, a question paper to create", () => {
  const d = { ...emptyResourceDraft(2026), title: "Model questions 2026", category: "JUNIOR", subject: "PHYSICS", type: "MODEL_QUESTIONS" };
  assert.deepEqual(validateResource(d, 2026, { needsQuestionPaper: true, hasQuestionPaper: true }), {});
  const e = validateResource({ ...emptyResourceDraft(2026), title: "ab", academicYear: "2028" }, 2026, { needsQuestionPaper: true, hasQuestionPaper: false });
  assert.deepEqual(Object.keys(e).sort(), ["academicYear", "category", "questionPaper", "subject", "title", "type"]);
  assert.equal(validateResource({ ...d, academicYear: "2027" }, 2026, { needsQuestionPaper: false, hasQuestionPaper: false }).academicYear, undefined);
  assert.equal(RESOURCE_FILE_RULES.maxFileBytes, 25 * 1024 * 1024);
});

test("an edition sets the academic year (amendment C); no edition keeps the year", () => {
  const d = emptyResourceDraft(2026);
  assert.deepEqual(withEdition(d, { id: "e1", year: 2027, name: "ROC 2027" }), { ...d, editionId: "e1", academicYear: "2027" });
  assert.equal(withEdition({ ...d, editionId: "e1" }, null).editionId, "");
});

test("the library groups by subject (Mathematics, Physics, Computing), then year (newest first)", () => {
  const r = (title, subject, academicYear) => ({ title, subject, academicYear });
  const groups = groupResources([r("B", "COMPUTING", 2025), r("A", "MATHEMATICS", 2024), r("C", "MATHEMATICS", 2026), r("a", "MATHEMATICS", 2026)]);
  assert.deepEqual(groups.map((g) => g.subject), ["MATHEMATICS", "COMPUTING"]);
  assert.deepEqual(groups[0].years.map((y) => y.year), [2026, 2024]);
  assert.deepEqual(groups[0].years[0].items.map((i) => i.title), ["a", "C"]);
  assert.deepEqual(groupResources([]), []);
});

test("editions: the default is the open one, else the latest; the form's rules", () => {
  assert.equal(defaultEdition([]), null);
  assert.equal(defaultEdition([{ id: "a", year: 2026, status: "CLOSED" }, { id: "b", year: 2027, status: "DRAFT" }]).id, "b");
  assert.equal(defaultEdition([{ id: "a", year: 2026, status: "OPEN" }, { id: "b", year: 2027, status: "DRAFT" }]).id, "a");
  const d = { year: "2027", name: "ROF Competitions 2027", status: "OPEN", opensAt: "2027-01-10T08:00", closesAt: "2027-02-10T17:00", closedMessage: "", competitionAt: "", schoolInformation: "" };
  assert.deepEqual(validateEdition(d, fromKigaliInput), {});
  // Owner 2026-12-08: the competition date (after registration opens) and the information for schools, both optional.
  assert.ok(validateEdition({ ...d, competitionAt: "2027-01-05T08:00" }, fromKigaliInput).competitionAt);
  assert.ok(validateEdition({ ...d, schoolInformation: "x".repeat(4001) }, fromKigaliInput).schoolInformation);
  assert.deepEqual(validateEdition({ ...d, competitionAt: "2027-03-14T08:00", schoolInformation: "Venue: your school." }, fromKigaliInput), {});
  assert.deepEqual(editionBody({ ...d, competitionAt: "2027-03-14T08:00", schoolInformation: "  Venue: your school.  " }, fromKigaliInput), {
    year: 2027, name: "ROF Competitions 2027", status: "OPEN", registrationOpensAt: "2027-01-10T06:00:00.000Z", registrationClosesAt: "2027-02-10T15:00:00.000Z", closedMessage: null,
    competitionDate: "2027-03-14T06:00:00.000Z", schoolInformation: "Venue: your school.",
  });
  assert.ok(validateEdition({ ...d, closesAt: "2027-01-01T08:00" }, fromKigaliInput).closesAt);
  assert.ok(validateEdition({ ...d, year: "2019" }, fromKigaliInput).year);
  assert.deepEqual(editionBody(d, fromKigaliInput), {
    year: 2027, name: "ROF Competitions 2027", status: "OPEN", registrationOpensAt: "2027-01-10T06:00:00.000Z", registrationClosesAt: "2027-02-10T15:00:00.000Z", closedMessage: null,
    competitionDate: null, schoolInformation: null,
  });
});

test("a correction sends only the sections that changed", () => {
  assert.deepEqual(changedSections({ a: { x: 1 }, b: 2, c: null }, { a: { x: 1 }, b: 3, c: null }), ["b"]);
  assert.deepEqual(changedSections({ a: 1 }, { a: 1 }), []);
});

test("resource language (owner 2026-12-09): English by default, sent with the form; the libraries open on English", () => {
  assert.equal(emptyResourceDraft(2026).language, "ENGLISH");
  assert.equal(DEFAULT_RESOURCE_LANGUAGE, "ENGLISH");
  assert.deepEqual(RESOURCE_LANGUAGES.map((l) => RESOURCE_LANGUAGE_LABEL[l]), ["English", "Kinyarwanda"]);
  const d = { ...emptyResourceDraft(2026), title: "Ibibazo", category: "JUNIOR", subject: "MATHEMATICS", type: "PAST_PAPER", language: "KINYARWANDA" };
  const f = resourceFormData(d, new File(["%PDF-1.4"], "paper.pdf", { type: "application/pdf" }), null);
  assert.equal(f.get("language"), "KINYARWANDA");
});
