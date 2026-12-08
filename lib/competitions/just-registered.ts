/**
 * After a school registers (owner 2026-12-08), the form sends the person to the check page, where they find their
 * school on the list of registered schools. The receipt (reference, school, date, estimated numbers) travels in this
 * tab's sessionStorage only, so the check page can show it once; it holds no contact or bank details. Storage can be
 * unavailable (private windows, blocked site data): every access is guarded, and the page works without it.
 */

export interface JustRegistered {
  reference: string;
  schoolName: string;
  /** The school's 6-digit code (directory or "not listed"); "" when unknown. */
  schoolCode: string;
  editionName: string;
  submittedAt: string;
  status: string;
  counts: { primaryP5P6: number; juniorS1S3: number; seniorS4S5: number };
}

const KEY = "rof.competitions.justRegistered";

/** The check page's address for a school that has just registered. */
export function checkUrlAfterRegistration(schoolCode: string): string {
  const code = /^\d{6}$/.test(schoolCode) ? schoolCode : "";
  return code ? `/competitions/check?registered=${code}` : "/competitions/check?registered=1";
}

/** The code the check page should look for (`?registered=123456`), or "" when the address carries none. */
export function registeredCodeFrom(param: string | null | undefined): string {
  return param && /^\d{6}$/.test(param) ? param : "";
}

/** A stored receipt, when it is complete and well-formed; otherwise null. */
export function parseJustRegistered(raw: string | null, schoolCode = ""): JustRegistered | null {
  if (!raw) return null;
  try {
    const v = JSON.parse(raw) as Partial<JustRegistered>;
    if (!v || typeof v.reference !== "string" || typeof v.schoolName !== "string" || typeof v.submittedAt !== "string") return null;
    if (schoolCode && v.schoolCode && v.schoolCode !== schoolCode) return null;
    const c = v.counts ?? { primaryP5P6: 0, juniorS1S3: 0, seniorS4S5: 0 };
    return {
      reference: v.reference, schoolName: v.schoolName, schoolCode: typeof v.schoolCode === "string" ? v.schoolCode : "",
      editionName: typeof v.editionName === "string" ? v.editionName : "", submittedAt: v.submittedAt,
      status: typeof v.status === "string" ? v.status : "SUBMITTED",
      counts: { primaryP5P6: Number(c.primaryP5P6) || 0, juniorS1S3: Number(c.juniorS1S3) || 0, seniorS4S5: Number(c.seniorS4S5) || 0 },
    };
  } catch {
    return null;
  }
}

export function saveJustRegistered(v: JustRegistered): void {
  try {
    window.sessionStorage.setItem(KEY, JSON.stringify(v));
  } catch {
    /* storage unavailable: the check page still shows the list */
  }
}

export function readJustRegistered(schoolCode = ""): JustRegistered | null {
  try {
    return parseJustRegistered(window.sessionStorage.getItem(KEY), schoolCode);
  } catch {
    return null;
  }
}

export function clearJustRegistered(): void {
  try {
    window.sessionStorage.removeItem(KEY);
  } catch {
    /* nothing to clear */
  }
}
