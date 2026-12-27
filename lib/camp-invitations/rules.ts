/**
 * December Camp management (owner 2026-12-06/10/11): who sees what, and the student's answer. Pure; tested in
 * tests/camp-invitations.test.mjs. The backend decides everything; these only choose what to offer.
 *
 *  - campInvitations.send (Super Administrators, Administrators; chosen ROF Staff and Head Coaches): Dashboard, Select
 *    students, Review & publish, Invitations.
 *  - campInvitations.select only (owner 2026-12-27: chosen Coaches, Head Coaches or ROF Staff): Select students.
 *  - campInvitations.manage (Super Administrators, Administrators): Camps, Letter text, Access.
 */
import { hasFeature, type BackendDetection } from "../api/capabilities";
import type { ArrivalMode, CampAnswer, CampResponse, DeliveryStatus, EmailState, InvitationStatus } from "../api/camp-invitations";

export const MANAGE = "campInvitations.manage";
export const SEND = "campInvitations.send";
/** Select students only (owner 2026-12-27); a sender holds it too. */
export const SELECT = "campInvitations.select";

export type CampTab = "dashboard" | "list" | "select" | "publish" | "invitations" | "notices" | "camps" | "template" | "access";

/** The tabs a person may use, in order (none without the backend features or a known permission). */
export function campTabs(detection: BackendDetection | null | undefined, permissions: ReadonlySet<string> | null): CampTab[] {
  if (!hasFeature(detection, "campManagement") || !permissions) return [];
  const tabs: CampTab[] = [];
  if (permissions.has(SEND)) tabs.push("dashboard", "list", "select", "publish", "invitations", "notices");
  else if (permissions.has(SELECT)) tabs.push("select");
  if (permissions.has(MANAGE)) tabs.push("camps", "template", "access");
  return tabs;
}

export const TAB_LABEL: Readonly<Record<CampTab, string>> = {
  dashboard: "Dashboard",
  list: "Camp list",
  select: "Select students",
  publish: "Review & publish",
  invitations: "Invitations",
  notices: "Notices",
  camps: "Camps",
  template: "Letter text",
  access: "Access",
};

/** The menu item: the backend feature AND a known permission to manage or to send. */
export function campInvitationsNavVisible(detection: BackendDetection | null | undefined, permissions: ReadonlySet<string> | null): boolean {
  return campTabs(detection, permissions).length > 0;
}

/**
 * The student's "Camp invitations" menu item (owner 2026-12-10): a backend with the portal feature, and at least one
 * invitation (or the page is open). Students without an invitation never see an empty menu.
 */
export function studentCampNavVisible(detection: BackendDetection | null | undefined, invitations: number, onPage: boolean): boolean {
  return hasFeature(detection, "studentCampInvitations") && (invitations > 0 || onPage);
}

/** The teachers' "Camp invitations" menu item (owner 2026-12-11): the feature, and selected students of their school (or the page open). */
export function schoolCampNavVisible(detection: BackendDetection | null | undefined, invitations: number, onPage: boolean): boolean {
  return hasFeature(detection, "campManagement") && (invitations > 0 || onPage);
}

/**
 * The "Shared camp invitations" menu item of the coach portal (owner 2026-12-11): the feature, and students an
 * administrator shared with this person in a notice (or the page is open).
 */
export function sharedCampNavVisible(detection: BackendDetection | null | undefined, shared: number, onPage: boolean): boolean {
  return hasFeature(detection, "campManagement") && (shared > 0 || onPage);
}

/** Letters in one ZIP download (the backend's limit). */
export const MAX_ZIP_LETTERS = 300;
/** Letters attached to one notice e-mail (beyond, the e-mail links to the LMS). */
export const MAX_ATTACHED_LETTERS = 30;

/** An invitation's state as one short label for staff. */
export function invitationState(inv: { status: InvitationStatus; emailState: EmailState; response: CampResponse }): { label: string; tone: "gray" | "blue" | "green" | "red" | "amber" } {
  if (inv.status === "ASSIGNED") return { label: "Assigned (not sent)", tone: "gray" };
  if (inv.status === "QUEUED") return { label: "Being sent", tone: "blue" };
  if (inv.response === "ATTENDING") return { label: "Will attend", tone: "green" };
  if (inv.response === "DECLINED") return { label: "Declined", tone: "amber" };
  if (inv.emailState === "FAILED") return { label: "E-mail failed", tone: "red" };
  if (inv.emailState === "NONE") return { label: "No e-mail address", tone: "amber" };
  return { label: "Awaiting answer", tone: "blue" };
}

export const DELIVERY_LABEL: Readonly<Record<DeliveryStatus | "NONE", string>> = { PENDING: "Queued", SENT: "Sent", FAILED: "Failed", NONE: "Not sent" };
export const RESPONSE_LABEL: Readonly<Record<CampResponse, string>> = { PENDING: "No answer yet", ATTENDING: "Will attend", DECLINED: "Declined" };
export const EMAIL_KIND_LABEL: Readonly<Record<string, string>> = {
  STUDENT_INVITATION: "Invitation to the student", STUDENT_RESEND: "Invitation sent again", STUDENT_REMINDER: "Reminder to the student",
  STUDENT_CONFIRMATION: "Confirmation to the student", SCHOOL_INVITATION: "Notification to the school", SCHOOL_REMINDER: "Reminder to the school",
  NOTICE: "Notice",
};

/** The fields to fix before an answer can be sent (the same rules as the backend). */
export function answerProblems(a: CampAnswer, camp: { arrivalMode: ArrivalMode; arrivalPeriods: readonly string[] }): string[] {
  const out: string[] = [];
  if (a.attending) {
    if (!a.arrivalDate || !/^\d{4}-\d{2}-\d{2}$/.test(a.arrivalDate)) out.push("arrivalDate");
    if (camp.arrivalMode === "PERIODS") {
      if (!a.arrivalPeriod || !camp.arrivalPeriods.includes(a.arrivalPeriod)) out.push("arrivalPeriod");
    } else if (!a.arrivalTime || !/^([01]\d|2[0-3]):[0-5]\d$/.test(a.arrivalTime)) {
      out.push("arrivalTime");
    }
    // The parent's or guardian's name and phone (owner 2026-12-10); the student's own phone is optional.
    if (!a.guardianName?.trim()) out.push("guardianName");
    if (!a.guardianPhone?.trim()) out.push("guardianPhone");
  } else if (!a.declineReason?.trim()) {
    out.push("declineReason");
  }
  return out;
}

/** The expected arrival of an answer, as shown ("2026-12-20 at 10:30" or "2026-12-20, Morning (8:00–12:00)"). */
export function arrivalOf(a: { arrivalDate: string | null; arrivalTime: string | null; arrivalPeriod: string | null }): string {
  if (!a.arrivalDate) return "—";
  return a.arrivalTime ? `${a.arrivalDate} at ${a.arrivalTime}` : a.arrivalPeriod ? `${a.arrivalDate}, ${a.arrivalPeriod}` : a.arrivalDate;
}

/** The arrival periods typed one per line → the list (blank lines dropped, duplicates removed). */
export function parsePeriods(text: string): string[] {
  return [...new Set(text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean))].slice(0, 12);
}

/** School recipients typed with commas, spaces or new lines → the valid e-mail addresses (lower-case, unique). */
export function parseRecipients(text: string): { emails: string[]; invalid: string[] } {
  const parts = text.split(/[\s,;]+/).map((p) => p.trim()).filter(Boolean);
  const ok = parts.filter((p) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(p)).map((p) => p.toLowerCase());
  return { emails: [...new Set(ok)].slice(0, 10), invalid: parts.filter((p) => !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(p)) };
}

/** "2026-12-04T21:59:00.000Z" → the value of a datetime-local input in Kigali time ("2026-12-04T23:59"). */
export function toKigaliInput(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Kigali", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(d);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}T${get("hour")}:${get("minute")}`;
}

/** A datetime-local value meant in Kigali time (UTC+2, no daylight saving) → ISO. */
export function fromKigaliInput(value: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return null;
  const d = new Date(`${value}:00+02:00`);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

/** The parts of a student's invitation that decide the camp prompts (owner 2026-12-22). */
export interface CampPromptInvitation {
  id: string;
  open: boolean;
  confirmationDeadline: string;
  answer: null | { response: string };
  parentalForm?: { uploaded: boolean };
}

const stillOpen = (inv: CampPromptInvitation, now: number) => inv.open && new Date(inv.confirmationDeadline).getTime() > now;

/**
 * Owner 2026-12-22: a student who has not answered a camp invitation must answer before using the portal. The
 * invitations still waiting for an answer (open, before the deadline, no answer yet), soonest deadline first.
 */
export function campInvitationsAwaitingAnswer<T extends CampPromptInvitation>(invitations: readonly T[] | undefined, now = Date.now()): T[] {
  return (invitations ?? []).filter((i) => !i.answer && stillOpen(i, now))
    .sort((a, b) => new Date(a.confirmationDeadline).getTime() - new Date(b.confirmationDeadline).getTime());
}

/** The invitations the student will attend whose signed parental form is still missing (before the deadline). */
export function campInvitationsMissingForm<T extends CampPromptInvitation>(invitations: readonly T[] | undefined, now = Date.now()): T[] {
  return (invitations ?? []).filter((i) => i.answer?.response === "ATTENDING" && i.parentalForm && !i.parentalForm.uploaded && stillOpen(i, now));
}

/** The camp prompt is never shown on the invitation page itself (where the student answers). */
export function campPromptHidden(pathname: string): boolean {
  return pathname.startsWith("/student/camp-confirmation/");
}

/** The December Camp list (owner 2026-12-22): one line per invited student, whatever their answer. */
export interface CampListRow {
  studentName: string; username: string | null; subject: string; schoolName: string | null;
  gradeLevel?: string | null; level?: string | null; gender: "FEMALE" | "MALE" | null;
  response: CampResponse; arrivalDate: string | null; arrivalTime: string | null; arrivalPeriod: string | null;
  formUploaded?: boolean;
  parentalForm?: { uploaded: boolean } | null;
}
export type CampListAnswer = "ALL" | CampResponse;

export const CONFIRMED_LABEL: Readonly<Record<CampResponse, string>> = { ATTENDING: "Yes", DECLINED: "No, not coming", PENDING: "Not yet" };

/** The class ("S4") or "—"; never Junior / Senior (owner 2026-12-22). */
export function levelText(r: { gradeLevel?: string | null }): string {
  return r.gradeLevel || "—";
}

/** The rows shown: the subject and the answer chosen, and the search (name, username or school); by camp, then name. */
export function campListRows<T extends CampListRow>(rows: readonly T[], f: { subject: string; answer: CampListAnswer; search: string }): T[] {
  const q = f.search.trim().toLowerCase();
  return rows
    .filter((r) => (f.subject === "ALL" || r.subject === f.subject) && (f.answer === "ALL" || r.response === f.answer))
    .filter((r) => !q || [r.studentName, r.username ?? "", r.schoolName ?? ""].some((v) => v.toLowerCase().includes(q)))
    .sort((a, b) => a.subject.localeCompare(b.subject) || a.studentName.localeCompare(b.studentName, "en", { sensitivity: "base" }));
}

/** The totals above the list. */
export function campListTotals(rows: readonly CampListRow[]) {
  return {
    invited: rows.length,
    confirmed: rows.filter((r) => r.response === "ATTENDING").length,
    notYet: rows.filter((r) => r.response === "PENDING").length,
    declined: rows.filter((r) => r.response === "DECLINED").length,
    forms: rows.filter((r) => r.response === "ATTENDING" && (r.formUploaded ?? r.parentalForm?.uploaded)).length,
  };
}

/** Who to ask about the camps (owner 2026-12-22): Theoneste, on WhatsApp. */
export const CAMP_CONTACT = { name: "Theoneste", phone: "+250 780 850 611", whatsapp: "https://wa.me/250780850611" } as const;
