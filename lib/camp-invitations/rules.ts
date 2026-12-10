/**
 * Olympiad Camp Invitations (owner 2026-12-06): who sees what, and the student's answer. Pure; tested in
 * tests/camp-invitations.test.mjs. The backend decides everything; these only choose what to offer.
 *
 *  - campInvitations.manage (the Super Admin; chosen Administrators): Template, Camp details, Access.
 *  - campInvitations.send (the Super Admin; chosen Administrators, ROF Staff, Head Coaches): Send, Responses.
 */
import { hasFeature, type BackendDetection } from "../api/capabilities";
import type { CampAnswer, CampResponse, DeliveryStatus, InvitationSummary } from "../api/camp-invitations";

export const MANAGE = "campInvitations.manage";
export const SEND = "campInvitations.send";

export type CampTab = "send" | "responses" | "template" | "camps" | "access";

/** The tabs a person may use, in order (none without the backend feature or a known permission). */
export function campTabs(detection: BackendDetection | null | undefined, permissions: ReadonlySet<string> | null): CampTab[] {
  if (!hasFeature(detection, "campInvitations") || !permissions) return [];
  const tabs: CampTab[] = [];
  if (permissions.has(SEND)) tabs.push("send", "responses");
  if (permissions.has(MANAGE)) tabs.push("template", "camps", "access");
  return tabs;
}

export const TAB_LABEL: Readonly<Record<CampTab, string>> = {
  send: "Send",
  responses: "Responses",
  template: "Template",
  camps: "Camp details",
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

/** An invitation's state as one short label for the sender. */
export function invitationState(inv: Pick<InvitationSummary, "studentDelivery" | "teacherDeliveries" | "response"> | null): { label: string; tone: "gray" | "blue" | "green" | "red" | "amber" } {
  if (!inv) return { label: "Not sent", tone: "gray" };
  if (inv.studentDelivery === "FAILED") return { label: "E-mail failed", tone: "red" };
  if (inv.response === "ATTENDING") return { label: "Will attend", tone: "green" };
  if (inv.response === "DECLINED") return { label: "Declined", tone: "amber" };
  if (inv.teacherDeliveries.includes("FAILED")) return { label: "Coordinator copy failed", tone: "red" };
  return { label: inv.studentDelivery === "SENT" ? "Sent, no answer yet" : "Queued", tone: "blue" };
}

export const DELIVERY_LABEL: Readonly<Record<DeliveryStatus, string>> = { PENDING: "Queued", SENT: "Accepted by the e-mail service", FAILED: "Failed" };
export const RESPONSE_LABEL: Readonly<Record<CampResponse, string>> = { PENDING: "No answer yet", ATTENDING: "Will attend", DECLINED: "Declined" };

export const SKIP_REASON: Readonly<Record<string, string>> = {
  ALREADY_INVITED: "already invited",
  NOT_A_STUDENT: "not a student",
  NO_EMAIL: "no usable e-mail address",
};

/** The fields to fix before an answer can be sent (the same rules as the backend). */
export function answerProblems(a: CampAnswer): string[] {
  const out: string[] = [];
  if (a.attending) {
    if (!a.arrivalDate || !/^\d{4}-\d{2}-\d{2}$/.test(a.arrivalDate)) out.push("arrivalDate");
    if (!a.arrivalTime || !/^([01]\d|2[0-3]):[0-5]\d$/.test(a.arrivalTime)) out.push("arrivalTime");
    // The parent's or guardian's name and phone (owner 2026-12-10); the student's own phone is optional.
    if (!a.guardianName?.trim()) out.push("guardianName");
    if (!a.guardianPhone?.trim()) out.push("guardianPhone");
  }
  return out;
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

// ── The student's private link (owner 2026-12-06) ───────────────────────────────────────────────────────────────

/**
 * The link code from the address FRAGMENT ("#token=<code>"). Browsers never send a fragment to any server, so the code
 * reaches no hosting or proxy log and no Referer header. "" when absent or malformed (only a 43-character code).
 */
export function parseLinkToken(hash: string): string {
  const raw = new URLSearchParams(hash.replace(/^#/, "")).get("token") ?? "";
  return /^[A-Za-z0-9_-]{43}$/.test(raw) ? raw : "";
}

export interface LinkWindow {
  location: { pathname: string; search: string; hash: string };
  history: { state: unknown; replaceState: (data: unknown, unused: string, url?: string) => void };
}

/**
 * Read the code from the fragment and remove it from the address at once (history.replaceState), so it stays out of
 * the browser history and of any later Referer. A "?token=" query is never used (it would have reached the server) and
 * is removed too. Returns the code ("" when there is none); the caller keeps it in memory only.
 */
export function takeLinkToken(win: LinkWindow): string {
  const token = parseLinkToken(win.location.hash);
  const query = new URLSearchParams(win.location.search);
  const hadQueryToken = query.has("token");
  query.delete("token");
  if (win.location.hash || hadQueryToken) {
    const rest = query.toString();
    win.history.replaceState(win.history.state, "", `${win.location.pathname}${rest ? `?${rest}` : ""}`);
  }
  return token;
}
