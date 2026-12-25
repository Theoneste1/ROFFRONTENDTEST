/**
 * Google Contacts sync (owner 2026-12-14): the website's rules, with no React (unit-tested in
 * tests/google-contacts.test.mjs). The backend decides everything; these only choose what to show and how to say it.
 */
import { hasFeature, type BackendDetection } from "@/lib/api/capabilities";
import type { ApplyCounts, ApplyResult, ChangeStatus, Choice, GoogleContactsProposal, ProposalAction, RunCounts } from "@/lib/api/google-contacts";

/** The menu item: Super Administrators, on a backend with the feature switched on. */
export function googleContactsNavVisible(detection: BackendDetection | null | undefined, role: string | null | undefined): boolean {
  return role === "SUPER_ADMIN" && hasFeature(detection, "googleContacts");
}

/** What Google's return says (?connected=1 or ?error=CODE), in plain words. null: nothing to say. */
export function callbackMessage(params: { get(name: string): string | null }): { tone: "success" | "error"; text: string } | null {
  if (params.get("connected") === "1") return { tone: "success", text: "The Google account is connected. You can run a dry run: it only reads your contacts." };
  const code = params.get("error");
  if (!code) return null;
  const text: Record<string, string> = {
    DENIED: "The connection was not allowed on Google's page. Nothing was connected.",
    WRONG_ACCOUNT: "That was not the right Google account. Connect again and choose the account shown on this page.",
    SCOPE_MISSING: "Google did not give access to the contacts (the box was not ticked). Connect again and allow it.",
    NO_REFRESH_TOKEN: "Google did not give a lasting authorisation. Connect again.",
    STATE_INVALID: "This connection link has expired or was already used. Start again with Connect Google account.",
    NOT_CONFIGURED: "The Google connection is not set up on the server yet.",
    DISABLED: "The Google Contacts sync is switched off on the server.",
    GOOGLE_ERROR: "Google could not be reached. Try again in a few minutes.",
  };
  return { tone: "error", text: text[code] ?? "The Google account could not be connected. Try again." };
}

export const ACTION_LABEL: Record<ProposalAction, string> = {
  CREATE: "New contact", RENAME: "Rename existing", NONE: "Already correct", REVIEW: "To review", SKIP: "Skipped",
};

export const ACTION_TONE: Record<ProposalAction, string> = {
  CREATE: "bg-emerald-50 text-emerald-800", RENAME: "bg-brand/10 text-brand", NONE: "bg-slate-100 text-slate-700",
  REVIEW: "bg-amber-50 text-amber-800", SKIP: "bg-slate-100 text-slate-500",
};

/** Why, in plain words (the backend's reason codes). */
export const REASON_TEXT: Record<string, string> = {
  NEW_NUMBER: "None of your contacts has this number.",
  SHARED_WITH_HEAD_TEACHER: "The contact person and coordinating teacher (one person) gave the head teacher's number: saved as a teacher too.",
  NAME_MATCHES: "Your contact with this number has this person's name: it will get the school and role.",
  NAMELESS: "Your contact with this number has no name.",
  ALREADY_CORRECT: "Already named this way.",
  MANAGED: "A contact the LMS saved before: its name follows the registration.",
  DIFFERENT_NAME: "Your contact with this number has another name.",
  OTHER_CONVENTION_NAME: "Your contact with this number is already named for another school or role.",
  SEVERAL_CONTACTS: "Several of your contacts have this number.",
  CONTACT_HAS_SEVERAL_PEOPLE: "One of your contacts holds the numbers of several people.",
  SAME_PHONE_DIFFERENT_NAMES: "Two sections of the registration give this number with different names.",
  HEAD_TEACHER_SECOND_PHONE: "The head teacher gave a second number.",
  CONTACT_SAYS_HEAD_TEACHER: "The contact person says they are the head teacher, but the head teacher section names someone else.",
  PHONE_IN_SEVERAL_SCHOOLS: "The same number is registered for several schools.",
  NO_PHONE: "No usable phone number.",
  OWNER_SKIPPED: "You chose not to save this person (see “Not saved” below to change it).",
};

export const SOURCE_LABEL: Record<string, string> = { HEAD_TEACHER: "Head teacher", CONTACT: "Contact person", COORDINATOR: "Coordinating teacher", LMS_TEACHER: "LMS teacher account" };

/** The report tiles, in reading order. */
export function reportTiles(c: RunCounts): { label: string; value: number; hint?: string }[] {
  return [
    { label: "Schools processed", value: c.schools },
    { label: "Head teachers", value: c.headTeachers },
    { label: "Teachers", value: c.teachers },
    // Owner 2026-12-25: active Teacher accounts of the LMS are saved too (absent from dry runs made before).
    { label: "From LMS teacher accounts", value: c.lmsTeachers ?? 0, hint: "Active LMS teachers with a phone number; one already in a registration is the same contact." },
    { label: "New contacts", value: c.create },
    { label: "Existing contacts renamed", value: c.rename },
    { label: "Already correct", value: c.alreadyCorrect },
    { label: "Duplicates avoided", value: c.duplicatesAvoided, hint: "The same person twice (two sections of a registration, or also an LMS teacher): one contact." },
    { label: "Skipped (no phone)", value: c.skipped },
    { label: "To review", value: c.review },
    { label: "Your contacts read", value: c.googleContactsRead },
    { label: "Schools with changes", value: c.schoolsWithChanges },
  ];
}

// ── PR 2: choices, apply, undo ─────────────────────────────────────────────────────────────────────────────────

/** What an apply does for an entry: the owner's choice, otherwise CREATE / RENAME as proposed (a review waits). */
export function effectiveChoice(p: Pick<GoogleContactsProposal, "action" | "choice">): "CREATE" | "RENAME" | null {
  if (p.choice === "SKIP") return null;
  if (p.choice === "CREATE" || p.choice === "RENAME") return p.choice;
  return p.action === "CREATE" || p.action === "RENAME" ? p.action : null;
}

/** The choices offered for an entry ("" = the default). Empty: nothing to choose (already correct, not saved). */
export function choiceOptions(p: Pick<GoogleContactsProposal, "action" | "canRename" | "phone">): { value: "" | Choice; label: string }[] {
  if (p.action === "CREATE") return [{ value: "", label: "Create a new contact" }, { value: "SKIP", label: "Skip (don't save)" }];
  if (p.action === "RENAME") return [{ value: "", label: "Rename your contact" }, { value: "SKIP", label: "Skip (don't save)" }];
  if (p.action !== "REVIEW") return [];
  return [
    { value: "", label: "Choose…" },
    ...(p.phone ? [{ value: "CREATE" as const, label: "Create a new contact" }] : []),
    ...(p.canRename ? [{ value: "RENAME" as const, label: "Rename your contact" }] : []),
    { value: "SKIP", label: "Skip (don't save)" },
  ];
}

export const RESULT_LABEL: Record<ApplyResult, string> = { DONE: "Saved", CHANGED: "Left as it is", FAILED: "Not saved (error)" };
export const RESULT_TONE: Record<ApplyResult, string> = {
  DONE: "bg-emerald-50 text-emerald-800", CHANGED: "bg-amber-50 text-amber-800", FAILED: "bg-red-50 text-red-800",
};

export const CHANGE_LABEL: Record<ChangeStatus, string> = { DONE: "Saved", UNDONE: "Undone", KEPT: "Left as it is", UNDO_FAILED: "Undo failed" };

/** An apply's (or automatic run's) result, in words. */
export function applyLine(c: ApplyCounts | null | undefined): string {
  if (!c) return "";
  const parts = [`${c.created} created`, `${c.renamed} renamed`];
  if (c.changed) parts.push(`${c.changed} left as they are (changed in Google)`);
  if (c.failed) parts.push(`${c.failed} not saved (error)`);
  if (c.waitingForYou) parts.push(`${c.waitingForYou} waiting for your review`);
  return parts.join(" · ");
}

/** Saving in progress: how far. */
export function progressLine(c: ApplyCounts | null | undefined): string {
  if (!c) return "Starting…";
  const done = c.created + c.renamed + c.changed + c.failed;
  return `${done} of ${c.toApply} done (${c.created} created, ${c.renamed} renamed)`;
}

/** Poll while a run is running (the backend runs it in the background). */
export const pollWhileRunning = (status: string | undefined) => (status === "RUNNING" ? 2_000 : false);
