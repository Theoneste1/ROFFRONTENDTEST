/**
 * How a student names their school, in the three shapes the backend accepts
 * (register-student.dto.ts and school-affiliation.dto.ts), chosen with the standard selection
 * Country → Province → District → Sector → School (lib/schools/school-cascade.ts):
 *
 *   directory   Rwanda: a school of the chosen sector (official directory)
 *               → { schoolCode } (6 digits), or { schoolId } for a school without an
 *               official code (a code is never invented)
 *   notListed   Rwanda: "my school is not listed" in that sector
 *               → { schoolName, schoolProvince, schoolDistrict, schoolSector }
 *   abroad      another country (dropdown) → { country, schoolName } (ISO 3166-1 alpha-2, not RW)
 *
 * Every claim starts PENDING until an Administrator verifies it; the backend
 * decides whether and how a school is linked.
 */
import type { DirectorySchool, SchoolClaimInput } from "../api/accounts";
import { isCountryCode } from "../schools/countries";
import { cleanSchoolCode, schoolCodeProblem } from "../schools/school-code";

export type SchoolClaimDraft =
  | {
      mode: "directory";
      /** The place the school was chosen in (each level from the one before it). */
      province?: string;
      district?: string;
      sector?: string;
      school: (Pick<DirectorySchool, "code" | "name"> & Partial<Pick<DirectorySchool, "location" | "district" | "sector">> & { id?: string; place?: string }) | null;
      /** A school without an official code (registration, owner 2026-11-23): the code the student types for it. */
      newCode?: string;
    }
  | { mode: "notListed"; name: string; province: string; district: string; sector: string }
  | { mode: "abroad"; country: string; name: string };

export type SchoolClaimField = "school" | "schoolName" | "province" | "district" | "sector" | "country" | "newSchoolCode";

/** Registration on a backend with schoolCodeAtRegistration: a school without a code asks for it. */
/** `listOnly`: Rwanda only from the list — no "My school is not listed" (student registration, owner 2026-12-19). */
export interface SchoolClaimOptions { askCodeForCodeless?: boolean; listOnly?: boolean }

/** True when this draft needs the code of its (code-less) school typed. */
export function needsSchoolCode(d: SchoolClaimDraft, opts: SchoolClaimOptions = {}): boolean {
  return !!opts.askCodeForCodeless && d.mode === "directory" && !!d.school && d.school.code === null;
}

export const SCHOOL_CLAIM_RULES = { nameMin: 2, nameMax: 200, placeMax: 100, codePattern: /^\d{6}$/, countryPattern: /^[A-Z]{2}$/ };

/** Field errors, or an empty object when the draft can be sent. */
export function validateSchoolClaim(d: SchoolClaimDraft, opts: SchoolClaimOptions = {}): Partial<Record<SchoolClaimField, string>> {
  const e: Partial<Record<SchoolClaimField, string>> = {};
  const nameOk = (n: string) => n.trim().length >= SCHOOL_CLAIM_RULES.nameMin && n.trim().length <= SCHOOL_CLAIM_RULES.nameMax;
  if (d.mode === "directory") {
    // The dropdowns, in order: each one is only offered once the one before it is chosen.
    if (d.province !== undefined && !d.province) e.province = "Choose the province.";
    else if (d.district !== undefined && !d.district) e.district = "Choose the district.";
    else if (d.sector !== undefined && !d.sector) e.sector = "Choose the sector.";
    else if (!d.school || !directoryReference(d.school)) e.school = opts.listOnly ? "Choose your school from the list. If you cannot find it, ask your teacher or contact ROF before registering." : "Choose your school from the list, or “My school is not listed”.";
    else if (needsSchoolCode(d, opts)) {
      const problem = schoolCodeProblem(d.newCode ?? "", d.province);
      if (problem) e.newSchoolCode = problem;
    }
  } else if (d.mode === "notListed") {
    if (opts.listOnly) e.school = "Choose your school from the list. If you cannot find it, ask your teacher or contact ROF before registering.";
    if (!nameOk(d.name)) e.schoolName = "Enter your school's name (2–200 characters).";
    if (!d.province) e.province = "Choose the province.";
    if (!d.district) e.district = "Choose the district.";
    if (!d.sector) e.sector = "Choose the sector.";
  } else {
    const c = d.country.trim().toUpperCase();
    if (!isCountryCode(c)) e.country = "Choose the country.";
    else if (c === "RW") e.country = "For a school in Rwanda, choose its province, district, sector and school.";
    if (!nameOk(d.name)) e.schoolName = "Enter your school's name (2–200 characters).";
  }
  return e;
}

/** How a chosen directory school is sent: its official code when it has one, otherwise its id; null when neither is usable. */
function directoryReference(s: { id?: string; code: string | null }): SchoolClaimInput | null {
  if (s.code !== null) return SCHOOL_CLAIM_RULES.codePattern.test(s.code) ? { schoolCode: s.code } : null;
  return s.id ? { schoolId: s.id } : null;
}

/** True for a directory school without an official code (it is sent by its id). */
export function hasNoOfficialCode(s: { code: string | null }): boolean {
  return s.code === null;
}

/** The request fields for a valid draft (call validateSchoolClaim first). */
export function schoolClaimPayload(d: SchoolClaimDraft, opts: SchoolClaimOptions = {}): SchoolClaimInput {
  if (d.mode === "directory") {
    const ref = directoryReference(d.school!)!;
    return needsSchoolCode(d, opts) && "schoolId" in ref ? { ...ref, newSchoolCode: cleanSchoolCode(d.newCode ?? "") } : ref;
  }
  if (d.mode === "notListed") {
    return { schoolName: d.name.trim(), schoolProvince: d.province, schoolDistrict: d.district, schoolSector: d.sector };
  }
  return { country: d.country.trim().toUpperCase(), schoolName: d.name.trim() };
}

/**
 * True when a directory draft names the same school as the current claim (same
 * school id, or the same official code): the backend would refuse it
 * (CLAIM_ALREADY_PENDING / ALREADY_VERIFIED). Name-only and abroad drafts are
 * left to the backend, which compares its own normalised identity.
 */
export function sameClaimedSchool(d: SchoolClaimDraft, current: { school: { id?: string; code: string | null } | null }): boolean {
  if (d.mode !== "directory" || !d.school || !current.school) return false;
  if (d.school.id && current.school.id) return d.school.id === current.school.id;
  return !!current.school.code && d.school.code === current.school.code;
}

/** Backend error fields → the draft field they belong to (for showing server field errors). */
export const SCHOOL_CLAIM_SERVER_FIELDS: Readonly<Record<string, SchoolClaimField>> = {
  schoolCode: "school",
  schoolId: "school",
  newSchoolCode: "newSchoolCode",
  schoolName: "schoolName",
  schoolProvince: "province",
  schoolDistrict: "district",
  schoolSector: "sector",
  country: "country",
};

/** Messages for the backend's school-claim error codes (registration and /me/school-affiliation). */
export const SCHOOL_CLAIM_ERRORS: Readonly<Record<string, string>> = {
  UNKNOWN_SCHOOL_CODE: "That school isn't in the directory any more. Choose the sector again and pick your school from the list.",
  UNKNOWN_SCHOOL: "That school isn't in the list any more. Choose the sector again and pick your school from the list.",
  SCHOOL_INACTIVE: "That school is no longer active on ROF LMS. Choose another school or contact us.",
  UNKNOWN_SCHOOL_LOCATION: "That province, district and sector don't match the official list. Choose them again.",
  SCHOOL_CODE_RWANDA_ONLY: "School codes are only for schools in Rwanda.",
  SCHOOL_DIRECTORY_RWANDA_ONLY: "Province, district and sector are only for schools in Rwanda.",
  INVALID_SCHOOL_NAME: "Enter the school's name as it is written.",
  CLAIM_ALREADY_PENDING: "Your school is already waiting for verification.",
  ALREADY_VERIFIED: "This school is already verified for your account.",
  CLAIM_LIMIT_REACHED: "You have changed your school too many times today. Try again later.",
  CLAIM_COOLDOWN: "This school was recently declined for your account. You can ask again later.",
};

/** "Kenya (KE)" for a valid code where the browser knows the name; otherwise the code. */
export function countryLabel(code: string): string {
  const c = code.trim().toUpperCase();
  if (!SCHOOL_CLAIM_RULES.countryPattern.test(c)) return c;
  try {
    const name = new Intl.DisplayNames(["en"], { type: "region" }).of(c);
    return name && name !== c ? `${name} (${c})` : c;
  } catch {
    return c;
  }
}
