/**
 * The public school registration form (contract v1 2026-12-08 with amendments A, B and D): its draft, the validation
 * rules (identical to the backend's; the backend is authoritative), the request body, and the backend's answers mapped
 * back to the form. Pure; tested in tests/competitions-registration.test.mjs.
 */
import { normalisePhone } from "../accounts/phone";
import type {
  BankInput, CompetitionBank, CompetitionContactRole, CompetitionSchoolType, PrimaryTeacherHint, RegistrationInput, StudentCounts,
} from "../api/competitions";
import { COUNT_FIELDS, COUNT_SHORT, type CountField } from "./rules";

// ─── Messages ───────────────────────────────────────────────────────────────

export const NAME_MESSAGE = "Use letters only (no numbers or symbols).";
export const PHONE_MESSAGE = "Enter a Rwanda number like 0788123456, or an international number starting with +.";
export const EMAIL_MESSAGE = "Enter a valid e-mail address, like name@example.com.";
export const NO_STUDENTS_MESSAGE = "Enter at least one student.";
export const COUNT_MESSAGE = "Enter a whole number from 0 to 5000.";
export const CODE_MESSAGE = "A school code is exactly 6 digits.";
export const GENERAL_ACCOUNT_MESSAGE = "An account number has 5 to 40 characters: digits, letters, spaces or hyphens, with at least one digit.";

export const MAX_COUNT = 5000;
export const MAX_TEXT = 2000;

// ─── Cleaning ───────────────────────────────────────────────────────────────

/** Trim, collapse inner spaces, Unicode NFC. */
export function cleanName(raw: string): string {
  return raw.normalize("NFC").trim().replace(/\s+/g, " ");
}

export function cleanEmail(raw: string): string {
  return raw.trim().toLowerCase();
}

/** Control characters removed (line breaks and tabs kept), then trimmed. */
export function cleanText(raw: string): string {
  return raw.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").trim();
}

/** Spaces and hyphens removed. */
export function cleanAccountNumber(raw: string): string {
  return raw.replace(/[\s-]+/g, "");
}

export function cleanCode(raw: string): string {
  return raw.replace(/\s+/g, "");
}

// ─── Field rules ────────────────────────────────────────────────────────────

const NAME_CHARS = /^[\p{L}\p{M} '’.\-]+$/u;
const HAS_LETTER = /\p{L}/u;

/** First or last name: 1–60 characters; letters (any language), marks, space, apostrophe, hyphen, period; a letter; no digit. */
export function nameProblem(raw: string, what: "first name" | "last name" = "first name"): string | undefined {
  const v = cleanName(raw);
  if (!v) return `Enter a ${what}.`;
  if (v.length > 60) return "Use at most 60 characters.";
  if (!NAME_CHARS.test(v) || !HAS_LETTER.test(v)) return NAME_MESSAGE;
  return undefined;
}

/** One @, no spaces, a domain with a dot and a top-level domain of 2+ letters; at most 254 characters. */
export const EMAIL_PATTERN = /^[^\s@]+@(?:[^\s@.]+\.)+[A-Za-z]{2,}$/;

export function emailProblem(raw: string): string | undefined {
  const v = cleanEmail(raw);
  if (!v) return "Enter an e-mail address.";
  if (v.length > 254 || !EMAIL_PATTERN.test(v)) return EMAIL_MESSAGE;
  return undefined;
}

export function phoneProblem(raw: string): string | undefined {
  if (!raw.trim()) return "Enter a phone number.";
  return normalisePhone(raw) ? undefined : PHONE_MESSAGE;
}

/** The phone as typed becomes E.164 when it is valid (on blur); otherwise it is left as typed. */
export function tidyPhone(raw: string): string {
  return normalisePhone(raw) ?? raw;
}

export function schoolCodeProblem(raw: string): string | undefined {
  const v = cleanCode(raw);
  if (!v) return "Enter the school's 6-digit code.";
  return /^\d{6}$/.test(v) ? undefined : CODE_MESSAGE;
}

/** "120", "" (0) → the number; anything else → null. */
export function parseCount(raw: string): number | null {
  const v = raw.trim();
  if (!v) return 0;
  if (!/^\d+$/.test(v)) return null;
  const n = Number(v);
  return n <= MAX_COUNT ? n : null;
}

/**
 * Amendment D: the account number follows only what GET /competitions/banks says — the bank's minDigits / maxDigits
 * (digits only), or, when the bank has no rule, the backend's general rule. Nothing about any bank is hard-coded here.
 */
export function accountNumberProblem(bank: Pick<CompetitionBank, "minDigits" | "maxDigits" | "instruction"> | undefined, raw: string): string | undefined {
  const v = cleanAccountNumber(raw);
  if (!v) return "Enter the account number.";
  if (bank && bank.minDigits !== null && bank.maxDigits !== null) {
    const ok = /^\d+$/.test(v) && v.length >= bank.minDigits && v.length <= bank.maxDigits;
    if (ok) return undefined;
    return bank.instruction || (bank.minDigits === bank.maxDigits ? `Use exactly ${bank.minDigits} digits.` : `Use ${bank.minDigits} to ${bank.maxDigits} digits.`);
  }
  return /^[0-9A-Za-z -]{5,40}$/.test(v) && /\d/.test(v) ? undefined : GENERAL_ACCOUNT_MESSAGE;
}

/** Both empty: nothing to check (optional). Either given: both required, the bank from the list, the number by its rule. */
export function bankProblems(value: BankInput, banks: readonly CompetitionBank[]): { bankName?: string; accountNumber?: string } {
  const name = value.bankName.trim();
  const number = value.accountNumber.trim();
  if (!name && !number) return {};
  const out: { bankName?: string; accountNumber?: string } = {};
  const bank = banks.find((b) => b.name === name);
  if (!name) out.bankName = "Choose the bank, or clear the account number.";
  else if (banks.length && !bank) out.bankName = "Choose a bank from the list.";
  if (!number) out.accountNumber = "Enter the account number, or clear the bank.";
  else {
    const p = accountNumberProblem(bank, number);
    if (p) out.accountNumber = p;
  }
  return out;
}

// ─── Draft ──────────────────────────────────────────────────────────────────

export interface PersonDraft {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
}

export type SchoolMode = "" | "listed" | "notListed";

export interface RegistrationDraft {
  contact: PersonDraft & { role: CompetitionContactRole | ""; roleOther: string };
  school: {
    mode: SchoolMode;
    province: string;
    district: string;
    sector: string;
    schoolId: string;
    /** The chosen school's name and code (display only — the backend reads them from the directory). */
    schoolName: string;
    schoolCode: string;
    notListed: { name: string; code: string; cell: string };
  };
  schoolType: CompetitionSchoolType | "";
  headTeacher: PersonDraft;
  /** `record`: "Use our records" — the school's primary teacher (masked hint); the server fills the details. */
  coordinator: PersonDraft & { testDeliveryEmail: string; record: PrimaryTeacherHint | null };
  schoolBank: BankInput;
  coordinatorBank: BankInput;
  studentCounts: Record<CountField, string>;
  comments: string;
  additionalInfo: string;
}

const person = (): PersonDraft => ({ firstName: "", lastName: "", email: "", phone: "" });

export function emptyDraft(): RegistrationDraft {
  return {
    contact: { ...person(), role: "", roleOther: "" },
    school: { mode: "", province: "", district: "", sector: "", schoolId: "", schoolName: "", schoolCode: "", notListed: { name: "", code: "", cell: "" } },
    schoolType: "",
    headTeacher: person(),
    coordinator: { ...person(), testDeliveryEmail: "", record: null },
    schoolBank: { bankName: "", accountNumber: "" },
    coordinatorBank: { bankName: "", accountNumber: "" },
    studentCounts: { primaryP5P6: "", juniorS1S3: "", seniorS4S5: "" },
    comments: "",
    additionalInfo: "",
  };
}

/** Field errors keyed by the backend's dotted paths (e.g. "headTeacher.phone"). */
export type FieldErrors = Record<string, string>;

function personErrors(prefix: string, p: PersonDraft, out: FieldErrors) {
  const set = (k: string, v: string | undefined) => {
    if (v) out[`${prefix}.${k}`] = v;
  };
  set("firstName", nameProblem(p.firstName, "first name"));
  set("lastName", nameProblem(p.lastName, "last name"));
  set("email", emailProblem(p.email));
  set("phone", phoneProblem(p.phone));
}

/** Every problem of the draft (empty: it can be sent). */
export function validateRegistration(d: RegistrationDraft, banks: readonly CompetitionBank[]): FieldErrors {
  const e: FieldErrors = {};
  personErrors("contact", d.contact, e);
  if (!d.contact.role) e["contact.role"] = "Choose your role at the school.";
  else if (d.contact.role === "OTHER") {
    const r = cleanText(d.contact.roleOther);
    if (r.length < 2 || r.length > 60) e["contact.roleOther"] = "Describe your role in 2 to 60 characters.";
  }

  const s = d.school;
  if (s.mode === "listed") {
    if (!s.schoolId) e["school.schoolId"] = "Choose your school.";
  } else if (s.mode === "notListed") {
    const name = cleanText(s.notListed.name);
    if (name.length < 3 || name.length > 120) e["school.notListed.name"] = "Enter the school's name (3 to 120 characters).";
    const code = schoolCodeProblem(s.notListed.code);
    if (code) e["school.notListed.code"] = code;
    if (!s.province) e["school.notListed.province"] = "Choose the province.";
    if (!s.district) e["school.notListed.district"] = "Choose the district.";
    if (!s.sector) e["school.notListed.sector"] = "Choose the sector.";
    if (cleanText(s.notListed.cell).length > 60) e["school.notListed.cell"] = "Use at most 60 characters.";
  } else {
    e["school.schoolId"] = "Choose your school, or “My school is not listed”.";
  }
  if (!d.schoolType) e.schoolType = "Choose the type of school.";

  personErrors("headTeacher", d.headTeacher, e);
  if (d.coordinator.record) {
    // "Use our records": only a phone (when our record has none) and, optionally, another e-mail for the tests.
    const phone = d.coordinator.phone.trim();
    if (!d.coordinator.record.hasPhone || phone) {
      const p = phoneProblem(d.coordinator.phone);
      if (p) e["coordinator.phone"] = p;
    }
    if (d.coordinator.testDeliveryEmail.trim()) {
      const tde = emailProblem(d.coordinator.testDeliveryEmail);
      if (tde) e["coordinator.testDeliveryEmail"] = tde;
    }
  } else {
    personErrors("coordinator", d.coordinator, e);
    const tde = emailProblem(d.coordinator.testDeliveryEmail);
    if (tde) e["coordinator.testDeliveryEmail"] = tde;
  }

  for (const [key, value] of [["schoolBank", d.schoolBank], ["coordinatorBank", d.coordinatorBank]] as const) {
    const p = bankProblems(value, banks);
    if (p.bankName) e[`${key}.bankName`] = p.bankName;
    if (p.accountNumber) e[`${key}.accountNumber`] = p.accountNumber;
  }

  let any = false;
  let allValid = true;
  for (const f of COUNT_FIELDS) {
    const n = parseCount(d.studentCounts[f]);
    if (n === null) {
      e[`studentCounts.${f}`] = COUNT_MESSAGE;
      allValid = false;
    } else if (n > 0) any = true;
  }
  if (allValid && !any) e.studentCounts = NO_STUDENTS_MESSAGE;

  if (cleanText(d.comments).length > MAX_TEXT) e.comments = `Use at most ${MAX_TEXT} characters.`;
  if (cleanText(d.additionalInfo).length > MAX_TEXT) e.additionalInfo = `Use at most ${MAX_TEXT} characters.`;
  return e;
}

const personBody = (p: PersonDraft) => ({
  firstName: cleanName(p.firstName),
  lastName: cleanName(p.lastName),
  email: cleanEmail(p.email),
  phone: normalisePhone(p.phone) ?? p.phone.trim(),
});

function bankBody(b: BankInput): BankInput | undefined {
  if (!b.bankName.trim() && !b.accountNumber.trim()) return undefined;
  return { bankName: b.bankName.trim(), accountNumber: cleanAccountNumber(b.accountNumber) };
}

export function countsOf(d: Pick<RegistrationDraft, "studentCounts">): StudentCounts {
  return {
    primaryP5P6: parseCount(d.studentCounts.primaryP5P6) ?? 0,
    juniorS1S3: parseCount(d.studentCounts.juniorS1S3) ?? 0,
    seniorS4S5: parseCount(d.studentCounts.seniorS4S5) ?? 0,
  };
}

/** The request body (call only once validateRegistration is empty). Unknown fields are never sent. */
export function buildRegistration(d: RegistrationDraft, editionId: string): RegistrationInput {
  const s = d.school;
  const cell = cleanText(s.notListed.cell);
  const body: RegistrationInput = {
    editionId,
    contact: {
      ...personBody(d.contact),
      role: d.contact.role as CompetitionContactRole,
      ...(d.contact.role === "OTHER" ? { roleOther: cleanText(d.contact.roleOther) } : {}),
    },
    school:
      s.mode === "listed"
        ? { schoolId: s.schoolId }
        : {
            notListed: {
              name: cleanText(s.notListed.name).replace(/\s+/g, " "),
              code: cleanCode(s.notListed.code),
              province: s.province,
              district: s.district,
              sector: s.sector,
              ...(cell ? { cell } : {}),
            },
          },
    schoolType: d.schoolType as CompetitionSchoolType,
    headTeacher: personBody(d.headTeacher),
    coordinator: d.coordinator.record
      ? {
          useSchoolRecord: true,
          ...(d.coordinator.phone.trim() ? { phone: tidyPhone(d.coordinator.phone) } : {}),
          ...(d.coordinator.testDeliveryEmail.trim() ? { testDeliveryEmail: cleanEmail(d.coordinator.testDeliveryEmail) } : {}),
        }
      : { ...personBody(d.coordinator), testDeliveryEmail: cleanEmail(d.coordinator.testDeliveryEmail) },
    studentCounts: countsOf(d),
  };
  const sb = bankBody(d.schoolBank);
  const cb = bankBody(d.coordinatorBank);
  if (sb) body.schoolBank = sb;
  if (cb) body.coordinatorBank = cb;
  const comments = cleanText(d.comments);
  const info = cleanText(d.additionalInfo);
  if (comments) body.comments = comments;
  if (info) body.additionalInfo = info;
  return body;
}

// ─── Sections ───────────────────────────────────────────────────────────────

export type SectionId = "you" | "school" | "teacher" | "students" | "extra";

export const SECTIONS: readonly { id: SectionId; title: string }[] = [
  { id: "you", title: "You" },
  { id: "school", title: "School" },
  { id: "teacher", title: "Coordinating teacher" },
  { id: "students", title: "Estimated number of students" },
  { id: "extra", title: "Extra" },
];

/** The section a field path belongs to (the head teacher and the school's bank are part of School). */
export function sectionOf(path: string): SectionId {
  if (path.startsWith("contact")) return "you";
  if (path.startsWith("school") || path.startsWith("headTeacher")) return "school";
  if (path.startsWith("coordinator")) return "teacher";
  if (path.startsWith("studentCounts")) return "students";
  return "extra";
}

/** The first section with a problem, in form order. */
export function firstSectionWithError(errors: FieldErrors): SectionId | null {
  const keys = Object.keys(errors);
  return SECTIONS.find((s) => keys.some((k) => sectionOf(k) === s.id))?.id ?? null;
}

// ─── Level mismatch (soft warning) ──────────────────────────────────────────

/** The directory level codes each count needs: P4–P6 primary (PR), S1–S3 ordinary level (OL), S4–S5 advanced level or professional (AL, PE). */
const LEVELS_FOR: Readonly<Record<CountField, readonly string[]>> = { primaryP5P6: ["PR"], juniorS1S3: ["OL"], seniorS4S5: ["AL", "PE"] };
const LEVEL_WORDS: Readonly<Record<CountField, string>> = {
  primaryP5P6: "primary classes",
  juniorS1S3: "S1–S3 classes",
  seniorS4S5: "S4–S5 classes",
};

/** The school's level codes ("PR", { code: "OL" } …), upper case; null when unknown (absent or empty). */
export function levelCodes(levels: ReadonlyArray<string | { code: string }> | null | undefined): string[] | null {
  if (!levels || levels.length === 0) return null;
  return levels.map((l) => (typeof l === "string" ? l : l.code).toUpperCase());
}

/**
 * Amendment to the reference form: a soft warning (never a refusal) for each estimated count > 0 at a level the
 * directory does not list for the school. Nothing when the school's levels are unknown.
 */
export function levelWarnings(levels: ReadonlyArray<string | { code: string }> | null | undefined, counts: Record<CountField, string>): Partial<Record<CountField, string>> {
  const codes = levelCodes(levels);
  if (!codes) return {};
  const out: Partial<Record<CountField, string>> = {};
  for (const f of COUNT_FIELDS) {
    const n = parseCount(counts[f]);
    if (n && n > 0 && !LEVELS_FOR[f].some((c) => codes.includes(c))) {
      out[f] = `Our records do not list ${LEVEL_WORDS[f]} at this school — please check the number.`;
    }
  }
  return out;
}

export { COUNT_SHORT };

// ─── The backend's answers ──────────────────────────────────────────────────

/** Paths the form can show next to a field. */
export function knownPath(path: string): boolean {
  return /^(contact\.(firstName|lastName|email|phone|role|roleOther)|school(\.schoolId|\.notListed(\.(name|code|province|district|sector|cell))?)?|schoolType|(headTeacher|coordinator)\.(firstName|lastName|email|phone)|coordinator\.testDeliveryEmail|coordinator\.useSchoolRecord|(schoolBank|coordinatorBank)(\.(bankName|accountNumber))?|studentCounts(\.(primaryP5P6|juniorS1S3|seniorS4S5))?|comments|additionalInfo)$/.test(path);
}

function asMessage(v: unknown): string | null {
  if (typeof v === "string" && v.trim()) return v;
  if (Array.isArray(v)) return v.map(asMessage).find((m): m is string => !!m) ?? null;
  if (v && typeof v === "object" && typeof (v as { message?: unknown }).message === "string") return (v as { message: string }).message;
  return null;
}

/**
 * 422 field errors keyed by dotted path, in whichever shape the backend sends them: `{ "headTeacher.phone": "…" }`,
 * the same under `errors` or `fields`, `[{ path|field|property, message }]`, or class-validator strings that start with
 * the path ("headTeacher.phone must be …"). Paths outside the form are dropped (the general message covers them).
 */
export function fieldErrorsFromDetails(details: unknown): FieldErrors {
  const out: FieldErrors = {};
  const put = (path: unknown, msg: unknown) => {
    const m = asMessage(msg);
    if (typeof path !== "string" || !m) return;
    const p = path.replace(/\[(\d+)\]/g, ".$1");
    if (knownPath(p) && !out[p]) out[p] = m;
  };
  const walk = (d: unknown) => {
    if (!d) return;
    if (Array.isArray(d)) {
      for (const item of d) {
        if (typeof item === "string") {
          const m = /^([A-Za-z][\w.]*)\s+(.*)$/.exec(item);
          if (m) put(m[1], item);
        } else if (item && typeof item === "object") {
          const o = item as Record<string, unknown>;
          put(o.path ?? o.field ?? o.property, o.message ?? o.messages ?? (o.constraints ? Object.values(o.constraints as object) : null));
        }
      }
      return;
    }
    if (typeof d === "object") {
      const o = d as Record<string, unknown>;
      if (o.errors) walk(o.errors);
      if (o.fields && typeof o.fields === "object") walk(o.fields);
      for (const [k, v] of Object.entries(o)) if (k !== "errors" && k !== "fields") put(k, v);
    }
  };
  walk(details);
  return out;
}

/** A fresh Idempotency-Key (UUID v4) for one form session; reused for every retry of that submission. */
export function newIdempotencyKey(): string {
  const c = (globalThis as { crypto?: Crypto }).crypto;
  if (c && typeof c.randomUUID === "function") return c.randomUUID();
  const b = new Uint8Array(16);
  if (c && typeof c.getRandomValues === "function") c.getRandomValues(b);
  else for (let i = 0; i < 16; i++) b[i] = Math.floor(Math.random() * 256);
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

/** The edition's state in plain words for the closed / not-yet-open notice. */
export function editionNotice(
  edition: { registrationState: "OPEN" | "NOT_YET_OPEN" | "CLOSED"; registrationOpensAt: string; message: string | null; name: string } | null,
  formatDay: (iso: string) => string,
): { tone: "open" | "notYet" | "closed" | "none"; text: string } {
  if (!edition) return { tone: "none", text: "Competition registration is not open at the moment. Please check again later." };
  if (edition.registrationState === "OPEN") return { tone: "open", text: "" };
  if (edition.registrationState === "NOT_YET_OPEN") {
    return { tone: "notYet", text: edition.message || `Registration for ${edition.name} opens on ${formatDay(edition.registrationOpensAt)}.` };
  }
  return { tone: "closed", text: edition.message || `Registration for ${edition.name} is closed.` };
}
