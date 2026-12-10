/**
 * Predefined e-mails (owner 2026-12-09): who sees what, the recipient list and the body toolbar. Pure; tested in
 * tests/predefined-emails.test.mjs. The backend decides everything; these only choose what to offer and check input
 * before it is sent.
 *
 *  - email.bulkSend (Administrators, the Super Admin): write the e-mails, their documents, and who may send.
 *  - emails.sendPredefined (Administrators, the Super Admin; Coaches, Head Coaches, ROF Staff and Teachers chosen one
 *    by one): send them.
 *  - emails.sendToGroups (Administrators, the Super Admin; others chosen one by one, 2026-12-09): add whole groups
 *    (all teachers, all students, the news subscribers, …) to a sending. Needs emails.sendPredefined too.
 */
import { hasFeature, type BackendDetection } from "../api/capabilities";
import { roleLabel } from "../auth/role-rules";
import type {
  AddressSource, DeliveryStatus, EmailGroup, GroupAddress, GroupMember, NewMember, SchoolAddress, SendRecipient, SendingStatus,
} from "../api/predefined-emails";

export const MANAGE = "email.bulkSend";
export const SEND = "emails.sendPredefined";
export const GROUPS = "emails.sendToGroups";

export type PredefinedPortal = "admin" | "mentor" | "teacher";

/**
 * What this person may do here (nothing without the backend feature or a known permission list). `groups`: the Groups
 * tab of the sending page, which needs both the sending and the group permission.
 */
export function predefinedAccess(detection: BackendDetection | null | undefined, permissions: ReadonlySet<string> | null): { manage: boolean; send: boolean; groups: boolean } {
  if (!hasFeature(detection, "predefinedEmails") || !permissions) return { manage: false, send: false, groups: false };
  const send = permissions.has(SEND);
  return { manage: permissions.has(MANAGE), send, groups: send && permissions.has(GROUPS) };
}

/** The menu item: the backend feature AND, for Administrators, either permission; elsewhere the sending permission. */
export function predefinedEmailsNavVisible(detection: BackendDetection | null | undefined, permissions: ReadonlySet<string> | null, portal: PredefinedPortal): boolean {
  const a = predefinedAccess(detection, permissions);
  return portal === "admin" ? a.manage || a.send : a.send;
}

// ── Labels ─────────────────────────────────────────────────────────────────────────────────────────────────────

export const SOURCE_LABEL: Readonly<Record<AddressSource, string>> = {
  SCHOOL: "School e-mail",
  MAIN_TEACHER: "Main teacher",
  TEACHER: "Teacher",
  COORDINATOR: "Coordinating teacher",
  CONTACT: "Contact person",
  HEAD_TEACHER: "Head teacher",
};

export type Tone = "gray" | "blue" | "green" | "red" | "amber";

export const SENDING_STATUS: Readonly<Record<SendingStatus, { label: string; tone: Tone }>> = {
  PENDING: { label: "Queued", tone: "gray" },
  IN_PROGRESS: { label: "Sending", tone: "blue" },
  COMPLETED: { label: "Sent", tone: "green" },
  PARTIAL_FAILURE: { label: "Sent, some failed", tone: "amber" },
  FAILED: { label: "Failed", tone: "red" },
};

export const DELIVERY_STATUS: Readonly<Record<DeliveryStatus, { label: string; tone: Tone }>> = {
  PENDING: { label: "Waiting", tone: "gray" },
  SENT: { label: "Sent", tone: "green" },
  FAILED: { label: "Failed", tone: "red" },
};

/** Whether a sending is still being worked on (its page re-reads it). */
export const sendingOpen = (status: SendingStatus) => status === "PENDING" || status === "IN_PROGRESS";

// ── Addresses ──────────────────────────────────────────────────────────────────────────────────────────────────

export const MAX_RECIPIENTS = 10_000;
export const MAX_EXTRA_ATTACHMENTS = 5;
export const MAX_EMAIL_ATTACHMENTS = 10;
export const MAX_FILE_BYTES = 10 * 1024 * 1024;
export const ATTACHMENT_ACCEPT = ".pdf,.doc,.docx,.ppt,.pptx,.png,.jpg,.jpeg,.gif,.webp,.heic,.heif";   // the backend rule EMAIL_ATTACHMENT (no Excel)

const EMAIL = /^[^\s@<>(),;:"[\]\\]+@[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?)*\.[A-Za-z]{2,}$/;

/** A plausible e-mail address (the backend checks again). */
export function isValidEmail(email: string): boolean {
  return email.length <= 254 && EMAIL.test(email);
}

export const emailKey = (email: string) => email.trim().toLowerCase();

export interface TypedAddress {
  email: string;
  name: string | null;
}

/**
 * Addresses typed or pasted by the sender: one or many, separated by commas, semicolons or new lines; "Name <a@b.rw>"
 * keeps the name. Returns the valid ones (each once, case-insensitive, in order) and the pieces that are not addresses.
 */
export function parseAddresses(text: string): { valid: TypedAddress[]; invalid: string[] } {
  const valid: TypedAddress[] = [];
  const invalid: string[] = [];
  const seen = new Set<string>();
  for (const raw of text.split(/[,;\n\r]+/)) {
    const piece = raw.trim();
    if (!piece) continue;
    const named = /^(.*?)<([^<>]+)>$/.exec(piece);
    const email = (named ? named[2] : piece).trim().replace(/^mailto:/i, "");
    const name = named ? named[1].trim().replace(/^"(.*)"$/, "$1").trim() || null : null;
    if (!isValidEmail(email)) {
      invalid.push(piece);
      continue;
    }
    const key = emailKey(email);
    if (seen.has(key)) continue;
    seen.add(key);
    valid.push({ email, name });
  }
  return { valid, invalid };
}

// ── The recipient list ─────────────────────────────────────────────────────────────────────────────────────────

/** A school the sender chose, with its addresses and the ones they unticked. */
export interface ChosenSchool {
  id: string;
  name: string;
  addresses: SchoolAddress[];
  /** emailKey of each unticked address. */
  unticked: readonly string[];
}

export interface ChosenPerson {
  id: string;
  name: string;
  email: string;
  school: string | null;
}

/** A group the sender added (all teachers, the news subscribers, …), with its addresses still in the list. */
export interface ChosenGroup {
  key: string;
  label: string;
  addresses: readonly GroupAddress[];
}

export interface RecipientState {
  schools: readonly ChosenSchool[];
  people: readonly ChosenPerson[];
  typed: readonly TypedAddress[];
  groups: readonly ChosenGroup[];
}

export const emptyRecipients = (): RecipientState => ({ schools: [], people: [], typed: [], groups: [] });

export interface FinalRecipient {
  email: string;
  name: string | null;
  schoolId: string | null;
  schoolName: string | null;
  /** A news subscriber (the e-mail then carries their unsubscribe link). */
  subscriberId: string | null;
  /** Where the address came from, in words ("School e-mail", "LMS account", "Typed", a group's label). */
  from: string[];
}

/**
 * The final list: every ticked school address, then the chosen people, then the typed addresses, then the groups' —
 * each address once (case-insensitive; the first keeps its place, later ones fill a missing name, school or subscriber
 * and add where they came from).
 */
export function finalRecipients(state: RecipientState): FinalRecipient[] {
  const out: FinalRecipient[] = [];
  const byKey = new Map<string, FinalRecipient>();
  const add = (email: string, name: string | null, schoolId: string | null, schoolName: string | null, from: string, subscriberId: string | null = null) => {
    const key = emailKey(email);
    if (!key) return;
    const found = byKey.get(key);
    if (found) {
      if (!found.name && name) found.name = name;
      if (!found.subscriberId && subscriberId) found.subscriberId = subscriberId;
      if (!found.schoolId && schoolId) {
        found.schoolId = schoolId;
        found.schoolName = schoolName;
      } else if (!found.schoolName && schoolName) found.schoolName = schoolName;
      if (!found.from.includes(from)) found.from.push(from);
      return;
    }
    const r: FinalRecipient = { email: email.trim(), name, schoolId, schoolName, subscriberId, from: [from] };
    byKey.set(key, r);
    out.push(r);
  };
  for (const s of state.schools) {
    const off = new Set(s.unticked);
    for (const a of s.addresses) if (!off.has(emailKey(a.email))) add(a.email, a.name, s.id, s.name, SOURCE_LABEL[a.source] ?? "School");
  }
  for (const p of state.people) add(p.email, p.name, null, p.school, "LMS account");
  for (const t of state.typed) add(t.email, t.name, null, null, "Typed");
  for (const g of state.groups) for (const a of g.addresses) add(a.email, a.name, null, null, g.label, a.subscriberId ?? null);
  return out;
}

/** Remove one address from the final list, wherever it came from (unticked in its schools, dropped elsewhere). */
export function removeAddress(state: RecipientState, email: string): RecipientState {
  const key = emailKey(email);
  return {
    schools: state.schools.map((s) =>
      s.addresses.some((a) => emailKey(a.email) === key) && !s.unticked.includes(key) ? { ...s, unticked: [...s.unticked, key] } : s,
    ),
    people: state.people.filter((p) => emailKey(p.email) !== key),
    typed: state.typed.filter((t) => emailKey(t.email) !== key),
    groups: state.groups.map((g) => (g.addresses.some((a) => emailKey(a.email) === key) ? { ...g, addresses: g.addresses.filter((a) => emailKey(a.email) !== key) } : g)),
  };
}

/** Tick or untick one address of a chosen school. */
export function toggleSchoolAddress(state: RecipientState, schoolId: string, email: string): RecipientState {
  const key = emailKey(email);
  return {
    ...state,
    schools: state.schools.map((s) =>
      s.id !== schoolId ? s : { ...s, unticked: s.unticked.includes(key) ? s.unticked.filter((k) => k !== key) : [...s.unticked, key] },
    ),
  };
}

/** Add a school (all its addresses ticked) or replace it with fresh addresses, keeping its place. */
export function addSchool(state: RecipientState, school: Omit<ChosenSchool, "unticked">): RecipientState {
  const entry: ChosenSchool = { ...school, unticked: [] };
  const i = state.schools.findIndex((s) => s.id === school.id);
  return { ...state, schools: i < 0 ? [...state.schools, entry] : state.schools.map((s, j) => (j === i ? entry : s)) };
}

export const removeSchool = (state: RecipientState, schoolId: string): RecipientState => ({ ...state, schools: state.schools.filter((s) => s.id !== schoolId) });

export function addPerson(state: RecipientState, person: ChosenPerson): RecipientState {
  return state.people.some((p) => p.id === person.id) ? state : { ...state, people: [...state.people, person] };
}

/** Add typed addresses (an address already typed is not repeated). */
export function addTyped(state: RecipientState, list: readonly TypedAddress[]): RecipientState {
  const have = new Set(state.typed.map((t) => emailKey(t.email)));
  const extra = list.filter((t) => {
    const k = emailKey(t.email);
    if (have.has(k)) return false;
    have.add(k);
    return true;
  });
  return extra.length ? { ...state, typed: [...state.typed, ...extra] } : state;
}

/** Add a group (all its addresses) or replace it with fresh addresses, keeping its place. */
export function addGroup(state: RecipientState, group: ChosenGroup): RecipientState {
  const i = state.groups.findIndex((g) => g.key === group.key);
  return { ...state, groups: i < 0 ? [...state.groups, group] : state.groups.map((g, j) => (j === i ? group : g)) };
}

/** Take a group's addresses out of the list again (an address that also came from elsewhere stays). */
export const removeGroup = (state: RecipientState, key: string): RecipientState => ({ ...state, groups: state.groups.filter((g) => g.key !== key) });

/** The labels of the groups that still bring at least one address, in the order they were added. */
export const groupsInList = (state: RecipientState): string[] => state.groups.filter((g) => g.addresses.length > 0).map((g) => g.label);

/** The body of POST /predefined-emails/:id/send's `recipients`. */
export function toSendRecipients(list: readonly FinalRecipient[]): SendRecipient[] {
  return list.map((r) => ({
    email: r.email, ...(r.name && { name: r.name }), ...(r.schoolId && { schoolId: r.schoolId }), ...(r.subscriberId && { subscriberId: r.subscriberId }),
  }));
}

// ── Large lists ────────────────────────────────────────────────────────────────────────────────────────────────

/** Rows of the final list rendered at first, and added by each "Show more" (a list can hold 10,000 addresses). */
export const LIST_STEP = 200;

/**
 * Which rows of a list of `total` to render when `shown` were asked for: the first `end`; `remaining` are not shown and
 * `next` more appear on the next "Show more".
 */
export function listWindow(total: number, shown: number, step: number = LIST_STEP): { end: number; remaining: number; next: number } {
  const end = Math.max(0, Math.min(total, Math.max(step, shown)));
  const remaining = total - end;
  return { end, remaining, next: Math.min(step, remaining) };
}

/** From this many recipients, the confirmation says that the sending goes out over time. */
export const LARGE_SENDING = 500;

const counted = (n: number, one: string, many: string) => `${n.toLocaleString("en-US")} ${n === 1 ? one : many}`;

/**
 * What the confirmation before sending says, one paragraph each: how many people receive it (first, shown bold), the
 * groups it includes, that a large sending goes out gradually, and that it cannot be undone.
 */
export function sendConfirmation(input: { emailName: string; recipients: number; documents: number; groups: readonly string[] }): string[] {
  const { emailName, recipients, documents, groups } = input;
  const out = [`${counted(recipients, "person", "people")} will receive “${emailName}”${documents > 0 ? `, with ${counted(documents, "document", "documents")}` : ""}.`];
  if (groups.length) out.push(`Including whole groups: ${groups.join(", ")}. A group reaches many people at once, so check that this is the e-mail you mean to send them.`);
  if (recipients >= LARGE_SENDING || groups.length) {
    out.push("Large sendings go out gradually: the e-mail service sends a limited number per hour, so thousands of e-mails can take several hours. You can follow the deliveries under Sendings.");
  }
  out.push("Each address receives it once. This cannot be undone.");
  return out;
}

/**
 * The backend's validation errors on the list ({ "recipients[3].email": "…" }) as the addresses concerned, so the
 * sender sees which ones to fix or remove.
 */
export function rejectedAddresses(errors: Record<string, string> | null | undefined, sent: readonly SendRecipient[]): string[] {
  if (!errors) return [];
  const out: string[] = [];
  for (const key of Object.keys(errors)) {
    const m = /^recipients\[(\d+)\]/.exec(key);
    const r = m ? sent[Number(m[1])] : undefined;
    if (r && !out.includes(r.email)) out.push(r.email);
  }
  return out;
}

/** Every district of the official list, sorted, each once. */
export function allDistricts(locations: readonly { districts: readonly { district: string }[] }[] | undefined): string[] {
  return [...new Set((locations ?? []).flatMap((p) => p.districts.map((d) => d.district)))].sort((a, b) => a.localeCompare(b));
}

/** A new idempotency key for one sending (kept until it succeeds, so a retry after a lost answer is not sent twice). */
export function newIdempotencyKey(): string {
  const c = (globalThis as { crypto?: { randomUUID?: () => string; getRandomValues?: (a: Uint8Array) => Uint8Array } }).crypto;
  if (c?.randomUUID) return c.randomUUID();
  const b = new Uint8Array(16);
  if (c?.getRandomValues) c.getRandomValues(b);
  else for (let i = 0; i < 16; i++) b[i] = Math.floor(Math.random() * 256);
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

// ── The body toolbar ───────────────────────────────────────────────────────────────────────────────────────────

export type BodyMark = "heading" | "bold" | "bullet" | "numbered" | "table" | "link" | "note" | "separator";

export const MARK_LABEL: Readonly<Record<BodyMark, string>> = {
  heading: "Heading",
  bold: "Bold",
  bullet: "Bullet list",
  numbered: "Numbered list",
  table: "Table",
  link: "Link",
  note: "Note",
  separator: "Separator",
};

export interface Edited {
  text: string;
  selectionStart: number;
  selectionEnd: number;
}

/** Start of the line that holds `pos`, and the end of the line that holds `end`. */
function lineBounds(text: string, start: number, end: number): [number, number] {
  const from = text.lastIndexOf("\n", Math.max(0, start - 1)) + 1;
  const nl = text.indexOf("\n", end > start && text[end - 1] === "\n" ? end - 1 : end);
  return [start === 0 ? 0 : from, nl < 0 ? text.length : nl];
}

/** A block inserted on its own lines (a blank line before and after when there is text around). */
function insertBlock(text: string, start: number, end: number, block: string, selectFrom: number, selectTo: number): Edited {
  const before = text.slice(0, start);
  const after = text.slice(end);
  const lead = before === "" ? "" : before.endsWith("\n\n") ? "" : before.endsWith("\n") ? "\n" : "\n\n";
  const trail = after === "" ? "" : after.startsWith("\n\n") ? "" : after.startsWith("\n") ? "\n" : "\n\n";
  const at = before.length + lead.length;
  return { text: before + lead + block + trail + after, selectionStart: at + selectFrom, selectionEnd: at + selectTo };
}

/** Prefix every selected line (or the current line). */
function prefixLines(text: string, start: number, end: number, prefix: (i: number) => string): Edited {
  const [from, to] = lineBounds(text, start, end);
  const lines = text.slice(from, to).split("\n");
  const marked = lines.map((l, i) => prefix(i) + l.replace(/^(#{1,3} |- |\d+\. |> )/, "")).join("\n");
  const out = text.slice(0, from) + marked + text.slice(to);
  return { text: out, selectionStart: from, selectionEnd: from + marked.length };
}

/** Insert a formatting mark at the selection of the body box; returns the new text and what to select. */
export function applyMark(text: string, selectionStart: number, selectionEnd: number, mark: BodyMark): Edited {
  const start = Math.max(0, Math.min(selectionStart, text.length));
  const end = Math.max(start, Math.min(selectionEnd, text.length));
  const selected = text.slice(start, end);
  switch (mark) {
    case "bold": {
      const inner = selected || "bold text";
      const out = `${text.slice(0, start)}**${inner}**${text.slice(end)}`;
      return { text: out, selectionStart: start + 2, selectionEnd: start + 2 + inner.length };
    }
    case "link": {
      const label = selected && !/^https?:\/\//i.test(selected) ? selected : "link text";
      const url = /^https?:\/\//i.test(selected) ? selected : "https://";
      const md = `[${label}](${url})`;
      const out = `${text.slice(0, start)}${md}${text.slice(end)}`;
      const urlAt = start + label.length + 3;
      return { text: out, selectionStart: urlAt, selectionEnd: urlAt + url.length };
    }
    case "heading":
      return prefixLines(text, start, end, () => "## ");
    case "bullet":
      return prefixLines(text, start, end, () => "- ");
    case "numbered":
      return prefixLines(text, start, end, (i) => `${i + 1}. `);
    case "note":
      return prefixLines(text, start, end, () => "> ");
    case "separator":
      return insertBlock(text, start, end === start ? start : end, "---", 3, 3);
    case "table": {
      const block = "| Column 1 | Column 2 |\n|---|---|\n| Cell | Cell |";
      return insertBlock(text, start, end, block, 2, 10);
    }
  }
}

/** The short help shown beside the body box. */
export const FORMAT_HELP: readonly { mark: string; result: string }[] = [
  { mark: "# Title, ## Section, ### Small heading", result: "Headings" },
  { mark: "**bold**  *italic*", result: "Bold and italic text" },
  { mark: "- item", result: "A bullet list" },
  { mark: "1. item", result: "A numbered list" },
  { mark: "| a | b |", result: "A table (the first row is the header)" },
  { mark: "[text](https://…)", result: "A link; web and e-mail addresses become links too" },
  { mark: "> text", result: "A highlighted note" },
  { mark: "---", result: "A separator line" },
  { mark: "(blank line)", result: "A new paragraph" },
];

// ── The signature ──────────────────────────────────────────────────────────────────────────────────────────────

/** The one signature at the end of every predefined e-mail (owner 2026-12-09): at most this many characters. */
export const MAX_SIGNATURE = 1000;

/** The signature as saved: spaces at line ends and blank lines before and after removed ("" = no signature). */
export function normalizeSignature(text: string): string {
  return text.replace(/\r\n?/g, "\n").split("\n").map((l) => l.trimEnd()).join("\n").replace(/^\n+|\n+$/g, "");
}

/** Why this signature cannot be saved, in plain words, or null. */
export function signatureProblem(text: string): string | null {
  const n = normalizeSignature(text).length;
  return n > MAX_SIGNATURE ? `The signature is ${(n - MAX_SIGNATURE).toLocaleString("en-US")} characters too long (at most ${MAX_SIGNATURE.toLocaleString("en-US")}).` : null;
}

/** What the signature preview shows above it: the first active e-mail, or a short sample. */
export function signaturePreviewEmail(emails: readonly { subject: string; body: string; isActive: boolean }[] | undefined): { subject: string; body: string } {
  const first = emails?.find((e) => e.isActive);
  return first ? { subject: first.subject, body: first.body } : { subject: "Example e-mail", body: "Dear colleague,\n\nThis is an example of a predefined e-mail. Your signature appears below it." };
}

// ── Custom groups (owner 2026-12-09) ───────────────────────────────────────────────────────────────────────────

export const GROUP_NAME_MAX = 100;
export const GROUP_DESCRIPTION_MAX = 500;
/** Members sent in one request at most (the backend's limit). */
export const MAX_MEMBERS_PER_ADD = 5000;

/** Why this name and description cannot be saved, in plain words, or null. */
export function customGroupProblem(input: { name: string; description: string }): string | null {
  const name = input.name.trim();
  if (!name) return "Give the group a name.";
  if (name.length > GROUP_NAME_MAX) return `The name can have at most ${GROUP_NAME_MAX} characters.`;
  if (input.description.trim().length > GROUP_DESCRIPTION_MAX) return `The description can have at most ${GROUP_DESCRIPTION_MAX} characters.`;
  return null;
}

export const isCustomGroupKey = (key: string) => key.startsWith("custom:");

/** The sending page's groups: the built-in ones, then the Administrators' own ("Your groups"). */
export function splitGroups(groups: readonly EmailGroup[]): { builtIn: EmailGroup[]; custom: EmailGroup[] } {
  const custom = groups.filter((g) => g.custom || isCustomGroupKey(g.key));
  return { builtIn: groups.filter((g) => !custom.includes(g)), custom };
}

/**
 * The members to send for adding: each account and each address once (case-insensitive), leaving out those already in
 * the group. `skipped` counts what was left out, so "already in the group" can include it.
 */
export function prepareMembers(existing: readonly Pick<GroupMember, "email" | "userId">[], candidates: readonly NewMember[]): { members: NewMember[]; skipped: number } {
  const users = new Set(existing.flatMap((m) => (m.userId ? [m.userId] : [])));
  const emails = new Set(existing.map((m) => emailKey(m.email)));
  const members: NewMember[] = [];
  let skipped = 0;
  for (const c of candidates) {
    const key = c.email ? emailKey(c.email) : "";
    if (!c.userId && !key) continue;
    if ((c.userId && users.has(c.userId)) || (key && emails.has(key))) {
      skipped++;
      continue;
    }
    if (c.userId) users.add(c.userId);
    if (key) emails.add(key);
    members.push(c.userId ? { userId: c.userId } : { email: c.email!.trim(), ...(c.name?.trim() && { name: c.name.trim() }) });
  }
  return { members, skipped };
}

/** "3 added, 2 already in the group." */
export function addedMessage(added: number, alreadyIn: number): string {
  const n = (x: number) => x.toLocaleString("en-US");
  if (!added && alreadyIn) return alreadyIn === 1 ? "Already in the group: nothing added." : `All ${n(alreadyIn)} are already in the group: nothing added.`;
  return `${n(added)} added${alreadyIn ? `, ${n(alreadyIn)} already in the group` : ""}.`;
}

/** The backend's refusals of members ({ "members[2].email": "…" }) in plain words, one per member. */
export function memberErrors(errors: Record<string, string> | null | undefined, sent: readonly NewMember[], names: ReadonlyMap<string, string> = new Map()): string[] {
  if (!errors) return [];
  const out: string[] = [];
  for (const key of Object.keys(errors)) {
    const m = /^members\[(\d+)\]\.(email|userId)/.exec(key);
    const member = m ? sent[Number(m[1])] : undefined;
    if (!m || !member) continue;
    const who = names.get(member.userId ?? "");
    const text = m[2] === "email"
      ? `“${member.email ?? ""}” is not a valid e-mail address.`
      : who ? `The account of ${who} could not be found (it may have been removed).` : "An account could not be found (it may have been removed).";
    if (!out.includes(text)) out.push(text);
  }
  return out;
}

/** What a member is, in words: the account type, or "E-mail address" for a typed one. */
export const memberKind = (m: Pick<GroupMember, "userId" | "role">) => (m.userId ? roleLabel(m.role) : "E-mail address");

/** Members matching the find box (name, e-mail or what they are). */
export function filterMembers<T extends Pick<GroupMember, "email" | "name" | "userId" | "role">>(members: readonly T[], q: string): readonly T[] {
  const f = q.trim().toLowerCase();
  if (!f) return members;
  return members.filter((m) => [m.email, m.name ?? "", memberKind(m)].some((v) => v.toLowerCase().includes(f)));
}
