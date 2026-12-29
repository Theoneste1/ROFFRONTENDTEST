/**
 * Competitions (capability `competitions`, contract v1 2026-12-08): labels, URL slugs, and who sees what. Pure; tested in
 * tests/competitions-rules.test.mjs. The backend decides everything; these only choose what to offer.
 *
 * Gating (amendment F): the backend feature AND a known permission, like the other separately gated menus. Without the
 * feature (today's production backend) nothing of Competitions is shown anywhere — menus, home-page entry or content.
 */
import { hasFeature, type BackendDetection } from "../api/capabilities";
import { canSeeNavItem, type NavItem } from "../auth/navigation";
import type {
  CompetitionCategory, CompetitionContactRole, CompetitionRegistrationStatus, CompetitionResourceStatus, CompetitionResourceType,
  CompetitionSchoolType, CompetitionSubject, CompetitionResourceLanguage, CoordinatorAccountState, RegistrationFlag,
} from "../api/competitions";

export const REGISTRATIONS_VIEW = "competitions.registrations.view";
export const REGISTRATIONS_MANAGE = "competitions.registrations.manage";
export const RESOURCES_VIEW = "competitions.resources.view";
export const RESOURCES_MANAGE = "competitions.resources.manage";

/** Whether the backend has the Competitions module (definite NEW answer listing `competitions`). */
export function competitionsSupported(detection: BackendDetection | null | undefined): boolean {
  return hasFeature(detection, "competitions");
}

/** Owner 2026-12-08: published resources and question papers without signing in (the backend's public routes). */
export function publicResourcesSupported(detection: BackendDetection | null | undefined): boolean {
  return competitionsSupported(detection) && hasFeature(detection, "competitionPublicResources");
}

/** The sign-in link that brings a visitor back to the resources of a category (in their own portal, once signed in). */
export function signInForResources(category: CompetitionCategory): string {
  return `/login?next=${encodeURIComponent(`/competitions/resources?category=${CATEGORY_SLUG[category]}`)}`;
}

// ─── Categories and URL slugs ───────────────────────────────────────────────

export const CATEGORIES: readonly CompetitionCategory[] = ["PRIMARY", "JUNIOR", "SENIOR"];
export const CATEGORY_LABEL: Readonly<Record<CompetitionCategory, string>> = { PRIMARY: "Primary School", JUNIOR: "Juniors", SENIOR: "Seniors" };
export const CATEGORY_SLUG: Readonly<Record<CompetitionCategory, CategorySlug>> = { PRIMARY: "primary", JUNIOR: "juniors", SENIOR: "seniors" };
export type CategorySlug = "primary" | "juniors" | "seniors";
export const CATEGORY_SLUGS: readonly CategorySlug[] = ["primary", "juniors", "seniors"];

/** "juniors" → JUNIOR; anything else → null (case-insensitive, surrounding spaces ignored). */
export function categoryFromSlug(slug: string | null | undefined): CompetitionCategory | null {
  const s = (slug ?? "").trim().toLowerCase();
  return CATEGORIES.find((c) => CATEGORY_SLUG[c] === s) ?? null;
}

export function slugOf(category: CompetitionCategory): CategorySlug {
  return CATEGORY_SLUG[category];
}

/**
 * A student's own competition category (owner 2026-12-27: Juniors see the Juniors past papers, Seniors the Seniors'):
 * by class, S1–S3 Juniors and S4–S6 Seniors (the registration counts' split); without a class, by Olympiad level
 * (Senior or Advanced → Seniors, any other → Juniors). Nobody known → Juniors (LMS students are in secondary school).
 */
export function studentCategory(user: { gradeLevel?: string | null; division?: { code?: string | null } | null } | null | undefined): CompetitionCategory {
  const grade = user?.gradeLevel ?? "";
  if (/^S[1-3]$/.test(grade)) return "JUNIOR";
  if (/^S[4-6]$/.test(grade)) return "SENIOR";
  const level = (user?.division?.code ?? "").toUpperCase();
  return level === "SENIOR" || level === "ADVANCED" ? "SENIOR" : "JUNIOR";
}

// ─── Labels ─────────────────────────────────────────────────────────────────

export const SUBJECTS: readonly CompetitionSubject[] = ["MATHEMATICS", "PHYSICS", "COMPUTING"];
export const SUBJECT_LABEL: Readonly<Record<CompetitionSubject, string>> = { MATHEMATICS: "Mathematics", PHYSICS: "Physics", COMPUTING: "Computing" };

export const RESOURCE_TYPES: readonly CompetitionResourceType[] = ["MODEL_QUESTIONS", "PAST_PAPER", "OTHER"];
/** Owner 2026-12-09: resources are in English or Kinyarwanda; the libraries open on English. */
export const RESOURCE_LANGUAGES: readonly CompetitionResourceLanguage[] = ["ENGLISH", "KINYARWANDA"];
export const RESOURCE_LANGUAGE_LABEL: Readonly<Record<CompetitionResourceLanguage, string>> = { ENGLISH: "English", KINYARWANDA: "Kinyarwanda" };
export const DEFAULT_RESOURCE_LANGUAGE: CompetitionResourceLanguage = "ENGLISH";

export const RESOURCE_TYPE_LABEL: Readonly<Record<CompetitionResourceType, string>> = {
  MODEL_QUESTIONS: "Model Questions",
  PAST_PAPER: "Past Paper",
  OTHER: "Other Competition Resources",
};

export const RESOURCE_STATUS_LABEL: Readonly<Record<CompetitionResourceStatus, string>> = { DRAFT: "Draft", PUBLISHED: "Published", ARCHIVED: "Archived" };

export const REGISTRATION_STATUSES: readonly CompetitionRegistrationStatus[] = ["SUBMITTED", "UNDER_REVIEW", "NEEDS_CORRECTION", "APPROVED", "REJECTED", "WITHDRAWN"];
export const REGISTRATION_STATUS_LABEL: Readonly<Record<CompetitionRegistrationStatus, string>> = {
  SUBMITTED: "Submitted",
  UNDER_REVIEW: "Under review",
  NEEDS_CORRECTION: "Needs correction",
  APPROVED: "Approved",
  REJECTED: "Rejected",
  WITHDRAWN: "Withdrawn",
};
export const REGISTRATION_STATUS_BADGE: Readonly<Record<CompetitionRegistrationStatus, string>> = {
  SUBMITTED: "bg-blue-50 text-blue-700",
  UNDER_REVIEW: "bg-amber-50 text-amber-700",
  NEEDS_CORRECTION: "bg-orange-50 text-orange-700",
  APPROVED: "bg-emerald-50 text-emerald-700",
  REJECTED: "bg-red-50 text-red-700",
  WITHDRAWN: "bg-gray-100 text-gray-600",
};

/** A status change needs a reason (3–500 characters), except to Under review or Approved where it is optional. */
export function statusReasonRequired(toStatus: CompetitionRegistrationStatus): boolean {
  return toStatus !== "UNDER_REVIEW" && toStatus !== "APPROVED";
}

export const CONTACT_ROLES: readonly CompetitionContactRole[] = ["TEACHER", "HEAD_TEACHER", "DEPUTY_HEAD_TEACHER", "DIRECTOR_OF_STUDIES", "OTHER"];
export const CONTACT_ROLE_LABEL: Readonly<Record<CompetitionContactRole, string>> = {
  TEACHER: "Teacher",
  HEAD_TEACHER: "Head teacher",
  DEPUTY_HEAD_TEACHER: "Deputy head teacher",
  DIRECTOR_OF_STUDIES: "Director of studies",
  OTHER: "Other",
};

export const SCHOOL_TYPES: readonly CompetitionSchoolType[] = ["PUBLIC", "GOVERNMENT_AIDED", "PRIVATE"];
export const SCHOOL_TYPE_LABEL: Readonly<Record<CompetitionSchoolType, string>> = { PUBLIC: "Public", GOVERNMENT_AIDED: "Government-aided", PRIVATE: "Private" };

/** Owner 2026-12-08: the coordinating teacher in the LMS (a new coordinator becomes a Teacher of the school at once). */
export const COORDINATOR_ACCOUNT_LABEL: Readonly<Record<CoordinatorAccountState, string>> = {
  LINKED_TO_SCHOOL: "A teacher of this school in the LMS",
  TEACHER_NOT_LINKED: "A teacher in the LMS, not yet of this school (linked when the registration is approved)",
  OTHER_ROLE: "This e-mail belongs to an LMS account that is not a teacher: no teacher account was made",
  NO_ACCOUNT: "No LMS account yet (made when the school is in the directory)",
};

export const FLAG_LABEL: Readonly<Record<RegistrationFlag, string>> = {
  SCHOOL_NOT_LISTED: "School not listed",
  LEVEL_MISMATCH: "Level mismatch",
  SAME_PERSON_CONTACTS: "Same person contacts",
};

/** Amendment B: student numbers are estimates, and are labelled so everywhere. */
export const COUNT_FIELDS = ["primaryP5P6", "juniorS1S3", "seniorS4S5"] as const;
export type CountField = (typeof COUNT_FIELDS)[number];
export const COUNT_LABEL: Readonly<Record<CountField, string>> = {
  primaryP5P6: "Estimated students in P4–P6",
  juniorS1S3: "Estimated students in S1–S3",
  seniorS4S5: "Estimated students in S4–S5",
};
export const COUNT_SHORT: Readonly<Record<CountField, string>> = { primaryP5P6: "P4–P6", juniorS1S3: "S1–S3", seniorS4S5: "S4–S5" };
export const COUNTS_TITLE = "Estimated number of students";
export const COUNTS_HELP = "An estimate is fine — you can tell us the final number later";

// ─── Navigation ─────────────────────────────────────────────────────────────

export type CompetitionPortal = "/admin" | "/mentor" | "/student" | "/teacher";

/** The group's sub-links per portal, each with the permission it needs (shown only with the feature and that permission). */
export function competitionChildren(portal: CompetitionPortal): (NavItem & { manage?: string })[] {
  if (portal === "/admin" || portal === "/mentor") {
    return [
      { href: `${portal}/competitions/registrations`, label: "Registrations", permission: REGISTRATIONS_VIEW, manage: REGISTRATIONS_MANAGE },
      { href: `${portal}/competitions/resources`, label: "Resources", permission: RESOURCES_VIEW, manage: RESOURCES_MANAGE },
    ];
  }
  return CATEGORIES.map((c) => ({ href: `${portal}/competitions/resources/${CATEGORY_SLUG[c]}`, label: CATEGORY_LABEL[c], permission: RESOURCES_VIEW }));
}

/**
 * The sub-links a person sees: none without the backend feature or while permissions are unknown; otherwise those whose
 * permission (or, for staff, the matching manage permission) is held. An empty list hides the whole group.
 */
export function visibleCompetitionChildren(
  portal: CompetitionPortal,
  detection: BackendDetection | null | undefined,
  permissions: ReadonlySet<string> | null,
): NavItem[] {
  if (!competitionsSupported(detection) || !permissions) return [];
  return competitionChildren(portal)
    .filter((c) => canSeeNavItem(c, permissions) || (!!c.manage && permissions.has(c.manage)))
    .map(({ href, label, permission }) => ({ href, label, permission }));
}

/** The home-page menu (public): the same for everyone, shown only on a backend with the feature. */
/** The public December Camp list page (owner 2026-12-22). */
export const PUBLIC_CAMP_LIST_HREF = "/competitions/camp/december-2026";

export function homeCompetitionLinks(detection: BackendDetection | null | undefined): { href: string; label: string; group?: string }[] {
  if (!competitionsSupported(detection)) return [];
  return [
    { href: "/competitions/register", label: "Register your school" },
    { href: "/competitions/check", label: "Check registered schools" },
    // The resources have their own menu item (owner 2026-12-29: homeResourceLinks).
    // The public December Camp list (owner 2026-12-22), on a backend that has it.
    ...(hasFeature(detection, "publicCampList") ? [{ href: PUBLIC_CAMP_LIST_HREF, label: "December 2026 List", group: "Camp" }] : []),
  ];
}

/**
 * The home-page "Resources" menu (owner 2026-12-29: "make the resources visible on the menu, not under Competitions —
 * many people are not finding them"): the three categories, next to Competitions. Until the backend has the public
 * library, each needs a sign-in (said under a heading).
 */
export function homeResourceLinks(detection: BackendDetection | null | undefined): { href: string; label: string; group?: string }[] {
  if (!competitionsSupported(detection)) return [];
  const group = publicResourcesSupported(detection) ? undefined : "Sign in required";
  return CATEGORIES.map((c) => ({ href: `/competitions/resources?category=${CATEGORY_SLUG[c]}`, label: CATEGORY_LABEL[c], ...(group && { group }) }));
}

/**
 * Where /competitions/resources?category=… sends a visitor: a signed-in person to their portal's resources of that
 * category; anyone else to the public library of that category (owner 2026-12-08: published resources need no sign-in)
 * when the backend has it, else to sign in and back. An unknown category means Primary School.
 */
export function resourcesDestination(role: string | null | undefined, portal: string | null, slug: string | null | undefined, publicLibrary = false): string {
  const category = categoryFromSlug(slug) ?? "PRIMARY";
  const s = CATEGORY_SLUG[category];
  if (!role || !portal) return publicLibrary ? `/competitions/resources/${s}` : signInForResources(category);
  if (portal === "/student" || portal === "/teacher") return `${portal}/competitions/resources/${s}`;
  if (portal === "/mentor" || portal === "/admin") return `${portal}/competitions/resources?category=${s}`;
  return portal;
}

// ─── Dates ──────────────────────────────────────────────────────────────────

/** "8 December 2026" (Kigali time). */
export function formatDay(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Africa/Kigali" });
}

/** "8 December 2026, 14:05" (Kigali time). */
export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("en-GB", { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Africa/Kigali" });
}

// ─── The public registered schools list (owner 2026-12-22: the camp list's look, no status) ─────────────────────

/** "GS" for "Groupe Scolaire Kagarama"…: the first letters of the first two words that are not short joining words. */
export function schoolInitials(name: string): string {
  const words = name.replace(/[^\p{L}\p{N} ]/gu, " ").split(/\s+/).filter((w) => w && !/^(de|du|des|la|le|of|the|and|et|d)$/i.test(w));
  return words.slice(0, 2).map((w) => w[0]).join("").toUpperCase() || "?";
}

/** The registration day in Kigali, split for the phone list: { day: "2 Dec", year: "2026" }. */
export function registeredDayParts(iso: string | null | undefined): { day: string; year: string } {
  const d = iso ? new Date(iso) : null;
  if (!d || Number.isNaN(d.getTime())) return { day: "—", year: "" };
  return {
    day: d.toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "Africa/Kigali" }),
    year: d.toLocaleDateString("en-GB", { year: "numeric", timeZone: "Africa/Kigali" }),
  };
}

/** "Showing 1–20 of 124 schools" (or "… found" while searching or filtering). */
export function registeredSchoolsShowing(meta: { total: number; page: number; limit: number }, shown: number, narrowed: boolean): string {
  const noun = meta.total === 1 ? "school" : "schools";
  if (meta.total === 0 || shown === 0) return `No ${noun}${narrowed ? " found" : ""}`;
  const from = (meta.page - 1) * meta.limit + 1;
  return `Showing ${from}–${from + shown - 1} of ${meta.total} ${noun}${narrowed ? " found" : ""}`;
}

/** Questions only (owner 2026-12-22): Theoneste on WhatsApp. */
export const COMPETITIONS_CONTACT = { name: "Theoneste", phone: "+250 780 850 611", whatsapp: "https://wa.me/250780850611" } as const;
