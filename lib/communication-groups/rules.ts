/**
 * Communication Groups (owner 2026-12-13): the website's rules, with no React (unit-tested in
 * tests/communication-groups.test.mjs). The backend decides every access; these only choose what to show.
 */
import { hasFeature, type BackendDetection } from "@/lib/api/capabilities";
import type { GroupAccess, GroupDelivery, GroupOverview, GroupRole, GroupScope, PostingPolicy } from "@/lib/api/communication-groups";

/** The menu item: every role, on a backend advertising the feature. */
export function groupsNavVisible(detection: BackendDetection | null | undefined): boolean {
  return hasFeature(detection, "communicationGroups");
}

/** The lists a person chooses from: every group only for administrators (communicationGroups.manage). */
export function groupScopes(isManager: boolean): { value: GroupScope; label: string }[] {
  return [
    ...(isManager ? [{ value: "all" as const, label: "All groups" }] : []),
    { value: "mine", label: "My groups" },
    { value: "managed", label: "Groups I manage" },
  ];
}

export type GroupTab = "overview" | "discussions" | "members" | "announcements" | "emails" | "reports" | "settings";

/** The sections of a group page the caller may open (the backend refuses the others anyway). */
export function groupTabs(can: Pick<GroupAccess, "moderate" | "emailHistory" | "manage" | "archive">, openReports = 0): { value: GroupTab; label: string }[] {
  return [
    { value: "overview", label: "Overview" },
    { value: "discussions", label: "Discussions" },
    { value: "members", label: "Members" },
    { value: "announcements", label: "Announcements" },
    ...(can.emailHistory ? [{ value: "emails" as const, label: "Emails" }] : []),
    ...(can.moderate ? [{ value: "reports" as const, label: openReports ? `Reports (${openReports})` : "Reports" }] : []),
    ...(can.manage || can.archive ? [{ value: "settings" as const, label: "Settings" }] : []),
  ];
}

/** The tab from the address (?tab=…), falling back to the overview when it is not available. */
export function tabFrom(value: string | null | undefined, tabs: { value: GroupTab }[]): GroupTab {
  return tabs.some((t) => t.value === value) ? (value as GroupTab) : "overview";
}

export const GROUP_ROLE_LABEL: Record<GroupRole, string> = { ADMIN: "Group administrator", MODERATOR: "Moderator", MEMBER: "Member" };

export const LMS_ROLE_LABEL: Record<string, string> = {
  STUDENT: "Student", TEACHER: "Teacher", MENTOR: "Coach", HEAD_COACH: "Head Coach", ROF_STAFF: "ROF Staff", ADMIN: "Administrator", SUPER_ADMIN: "Super Administrator",
};

export const lmsRoleLabel = (role: string | null | undefined) => (role ? LMS_ROLE_LABEL[role] ?? role : "");

/** The avatar component's shape from a group person (initials from the display name). */
export function avatarUserOf(p: { id: string | null; username: string | null; displayName: string; avatarUrl: string | null }) {
  const [firstName = "", ...rest] = p.displayName.split(" ");
  return { id: p.id ?? p.displayName, username: p.username ?? "", firstName, lastName: rest.join(" "), avatarUrl: p.avatarUrl };
}

export const MESSAGE_MAX = 5000;
export const MAX_MESSAGE_FILES = 5;
export const MAX_EMAIL_FILES = 5;
export const MAX_FILE_BYTES = 10 * 1024 * 1024;
export const MAX_PICTURE_BYTES = 2 * 1024 * 1024;
/** Files shared in a discussion (the backend's GROUP_ATTACHMENT rules). */
export const FILE_ACCEPT = "application/pdf,image/*,.doc,.docx,.ppt,.pptx,.txt";
/** Documents attached to an e-mail (the backend's EMAIL_ATTACHMENT rules: no plain text files). */
export const EMAIL_FILE_ACCEPT = "application/pdf,image/*,.doc,.docx,.ppt,.pptx";
const EMAIL_FILE_EXTENSIONS = ["pdf", "doc", "docx", "ppt", "pptx", "jpg", "jpeg", "png", "webp", "gif", "heic", "heif"];
export const PICTURE_ACCEPT = "image/jpeg,image/png,image/webp";
export const EMAIL_SUBJECT = { min: 2, max: 200 };
export const EMAIL_BODY = { min: 5, max: 10_000 };

/** Why a message cannot be posted yet (null: ready). */
export function messageProblem(body: string): string | null {
  const text = body.trim();
  if (!text) return "Write a message first.";
  if (text.length > MESSAGE_MAX) return `A message can have at most ${MESSAGE_MAX} characters (now ${text.length}).`;
  return null;
}

/** Why an e-mail cannot be sent yet (null: ready). */
export function emailProblem(subject: string, body: string, recipients: number): string | null {
  const s = subject.trim();
  const b = body.trim();
  if (s.length < EMAIL_SUBJECT.min) return "Write a subject.";
  if (s.length > EMAIL_SUBJECT.max) return `The subject can have at most ${EMAIL_SUBJECT.max} characters.`;
  if (b.length < EMAIL_BODY.min) return "Write the message (at least 5 characters).";
  if (b.length > EMAIL_BODY.max) return `The message can have at most ${EMAIL_BODY.max} characters.`;
  if (recipients < 1) return "Choose at least one member, or send to everyone.";
  return null;
}

/** A file one may attach (null: fine). */
export function fileProblem(file: { size: number; name: string }, maxBytes = MAX_FILE_BYTES): string | null {
  if (file.size === 0) return `"${file.name}" is empty. Choose it again.`;
  if (file.size > maxBytes) return `"${file.name}" is larger than ${Math.round(maxBytes / (1024 * 1024))} MB. Choose a smaller file.`;
  return null;
}

/** A document one may attach to a group e-mail (null: fine): the same as the backend accepts, said before uploading. */
export function emailFileProblem(file: { size: number; name: string }): string | null {
  const ext = file.name.includes(".") ? file.name.split(".").pop()!.toLowerCase() : "";
  if (!EMAIL_FILE_EXTENSIONS.includes(ext)) return `"${file.name}" cannot be attached to an e-mail. Attach a PDF, Word or PowerPoint document, or a picture.`;
  return fileProblem(file);
}

/** "1.2 MB", "350 KB". */
export function fileSize(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

/** A new one-time key for a sending (the backend never sends twice for one key). */
export function newSendKey(): string {
  return globalThis.crypto.randomUUID();
}

/** Adding people to a group (search LMS accounts, a camp, a competition): LMS administrators only. */
export const canAddMembers = (can: Pick<GroupAccess, "add">) => can.add === true;

/** How a delivery is named: the person, else the address (LMS administrators), else "Former member". */
export function deliveryLabel(d: Pick<GroupDelivery, "name" | "email">): { primary: string; secondary: string | null } {
  if (d.name) return { primary: d.name, secondary: d.email };
  return { primary: d.email ?? "Former member", secondary: null };
}

// ── The settings form ──────────────────────────────────────────────────────────────────────────────────────────────

export interface SettingsDraft { name: string; description: string; postingPolicy: PostingPolicy; adminsCanEmail: boolean }
export interface SettingsState { base: SettingsDraft & { version: number }; form: SettingsDraft }

export const settingsDraft = (g: Pick<GroupOverview, "name" | "description" | "postingPolicy" | "adminsCanEmail">): SettingsDraft =>
  ({ name: g.name, description: g.description ?? "", postingPolicy: g.postingPolicy, adminsCanEmail: g.adminsCanEmail });

export const settingsState = (g: Pick<GroupOverview, "name" | "description" | "postingPolicy" | "adminsCanEmail" | "version">): SettingsState =>
  ({ base: { ...settingsDraft(g), version: g.version }, form: settingsDraft(g) });

export const draftChanged = (form: SettingsDraft, base: SettingsDraft) =>
  form.name !== base.name || form.description !== base.description || form.postingPolicy !== base.postingPolicy || form.adminsCanEmail !== base.adminsCanEmail;

/**
 * The form when the group was read again (review 2026-12-13). The form saves with the version it was filled from:
 *  - nothing typed yet: it takes the newest values and version (another administrator's change shows at once);
 *  - edits in progress: they stay, with the version they started from, so saving them is refused ("someone else
 *    changed this group") instead of silently overwriting the other change.
 * null: nothing to change.
 */
export function nextSettingsState(state: SettingsState, group: Parameters<typeof settingsState>[0]): SettingsState | null {
  if (group.version === state.base.version) return null;
  if (draftChanged(state.form, state.base)) return null;
  return settingsState(group);
}

/** The group page of a portal. */
export const groupHref = (prefix: string, id: string, tab?: string) => `${prefix}/communication-groups/${id}${tab ? `?tab=${tab}` : ""}`;
