/**
 * Communication Groups (owner 2026-12-13): groups of LMS users with a member directory, discussions, announcements,
 * reports and group e-mail. Not the predefined-e-mail "custom groups" (recipient lists only).
 *  - /communication-groups: every role — the groups one belongs to (the backend checks membership on every request;
 *    a group one is not in is a 404);
 *  - /admin/communication-groups: communicationGroups.manage — create, archive, restore, people and sources.
 */
import { api, apiBlob, type DownloadedFile } from "./client";
import type { Page } from "./types";

export type GroupRole = "MEMBER" | "MODERATOR" | "ADMIN";
export type PostingPolicy = "ALL_MEMBERS" | "ADMINS_ONLY";
export type GroupScope = "mine" | "managed" | "all";

/** A person as the group shows them: picture (through the group), username, display name, LMS role. */
export interface GroupPerson {
  id: string | null;
  username: string | null;
  displayName: string;
  role: string | null;
  avatarUrl: string | null;
}

export interface GroupSummary {
  id: string;
  name: string;
  description: string | null;
  memberCount: number;
  myRole: GroupRole | null;
  pictureUrl: string | null;
  archived: boolean;
  lastActivityAt: string | null;
  createdAt: string;
}

export interface GroupAccess {
  view: boolean; manage: boolean; moderate: boolean; post: boolean; reply: boolean; announce: boolean;
  email: boolean; emailHistory: boolean; assignAdmins: boolean; archive: boolean;
  /** May search LMS accounts and add people (LMS administrators only, review 2026-12-13). */
  add: boolean;
}

/** One person's delivery of a group e-mail. `email` is null for a group administrator who is not an LMS administrator. */
export interface GroupDelivery {
  id: string; email: string | null; name: string | null; username: string | null; status: "PENDING" | "SENT" | "FAILED";
  attempts: number; error: string | null; attemptedAt: string | null;
}

export interface GroupOverview extends Omit<GroupSummary, "myRole"> {
  postingPolicy: PostingPolicy;
  adminsCanEmail: boolean;
  version: number;
  createdBy: GroupPerson;
  myRole: GroupRole | null;
  isManager: boolean;
  openReports: number;
  administrators: (GroupPerson & { groupRole: GroupRole })[];
  recentActivity: { id: string; isReply: boolean; isAnnouncement: boolean; preview: string; createdAt: string; author: GroupPerson }[];
  can: GroupAccess;
}

export interface GroupMember extends GroupPerson {
  groupRole: GroupRole;
  addedAt: string;
  source: string;
}

export interface GroupCandidate {
  id: string;
  username: string;
  name: string;
  role: string;
  schoolName: string | null;
  groupRole: GroupRole | null;
}

export interface GroupAttachment { id: string; name: string; mimeType: string; size: number }

export interface GroupMessage {
  id: string;
  parentId: string | null;
  isAnnouncement: boolean;
  pinned: boolean;
  pinnedAt: string | null;
  /** null when deleted, or hidden by a moderator (moderators still see the text of a hidden message). */
  body: string | null;
  deleted: boolean;
  hidden: boolean;
  editedAt: string | null;
  createdAt: string;
  replyCount: number;
  author: GroupPerson;
  attachments: GroupAttachment[];
  mine: boolean;
  can: { edit: boolean; delete: boolean; pin: boolean; hide: boolean; report: boolean };
}

export interface GroupReport {
  id: string;
  reason: string;
  status: "OPEN" | "RESOLVED";
  resolution: string | null;
  resolvedAt: string | null;
  createdAt: string;
  reporter: GroupPerson;
  message: GroupMessage;
}

export type EmailJobStatus = "PENDING" | "IN_PROGRESS" | "COMPLETED" | "PARTIAL_FAILURE" | "FAILED";

export interface GroupEmailSummary {
  id: string;
  subject: string;
  preview: string;
  toAll: boolean;
  recipientCount: number;
  createdAt: string;
  sentBy: GroupPerson;
  status: EmailJobStatus;
  sent: number;
  failed: number;
  waiting: number;
  attachments: number;
}

export interface GroupEmailDetail extends Omit<GroupEmailSummary, "preview" | "attachments"> {
  body: string;
  attachments: { name: string; size: number }[];
  deliveries: Page<GroupDelivery>;
  alreadyExisted?: boolean;
}

export interface GroupSources {
  camps: { id: string; year: number; name: string; subject: string | null; invitations: number }[];
  competitions: { id: string; year: number; name: string; registrations: number }[];
}

export interface CreateGroupInput {
  name: string;
  description?: string;
  postingPolicy?: PostingPolicy;
  adminsCanEmail?: boolean;
  memberIds?: string[];
  adminIds?: string[];
  joinAsAdmin?: boolean;
}

export interface AddResult { added: number; alreadyMembers: number; notEligible: number }

const G = "/communication-groups";
const A = "/admin/communication-groups";
const id_ = (id: string) => encodeURIComponent(id);

function fileForm(file: File): FormData {
  const form = new FormData();
  form.append("file", file);
  return form;
}

export const communicationGroupsApi = {
  // Groups
  list: (q: { scope?: GroupScope; search?: string; archived?: boolean; page?: number; limit?: number }) =>
    api<Page<GroupSummary>>(G, { query: { ...q, archived: q.archived ? "true" : undefined } }),
  create: (input: CreateGroupInput) => api<GroupOverview>(A, { method: "POST", body: input }),
  overview: (id: string) => api<GroupOverview>(`${G}/${id_(id)}`),
  update: (id: string, input: { name?: string; description?: string | null; postingPolicy?: PostingPolicy; adminsCanEmail?: boolean; expectedVersion?: number }) =>
    api<GroupOverview>(`${G}/${id_(id)}`, { method: "PATCH", body: input }),
  archive: (id: string) => api<GroupOverview>(`${A}/${id_(id)}/archive`, { method: "POST" }),
  restore: (id: string) => api<GroupOverview>(`${A}/${id_(id)}/restore`, { method: "POST" }),
  setPicture: (id: string, file: File) => api<GroupOverview>(`${G}/${id_(id)}/picture`, { method: "PUT", body: fileForm(file) }),
  removePicture: (id: string) => api<GroupOverview>(`${G}/${id_(id)}/picture`, { method: "DELETE" }),

  // People and members
  people: (q: { search?: string; role?: string; page?: number; limit?: number }) => api<Page<GroupCandidate>>(`${A}/people`, { query: q }),
  sources: () => api<GroupSources>(`${A}/sources`),
  members: (id: string, q: { search?: string; role?: GroupRole; page?: number; limit?: number }) => api<Page<GroupMember>>(`${G}/${id_(id)}/members`, { query: q }),
  candidates: (id: string, q: { search?: string; role?: string; page?: number; limit?: number }) => api<Page<GroupCandidate>>(`${G}/${id_(id)}/candidates`, { query: q }),
  addMembers: (id: string, userIds: string[], role?: GroupRole) => api<AddResult>(`${G}/${id_(id)}/members`, { method: "POST", body: { userIds, role } }),
  importMembers: (id: string, input: { source: "CAMP" | "COMPETITION"; campId?: string; response?: "ATTENDING" | "PENDING" | "DECLINED"; editionId?: string }) =>
    api<AddResult>(`${G}/${id_(id)}/members/import`, { method: "POST", body: input }),
  setRole: (id: string, userId: string, role: GroupRole) => api<{ userId: string; groupRole: GroupRole }>(`${G}/${id_(id)}/members/${id_(userId)}`, { method: "PATCH", body: { role } }),
  removeMember: (id: string, userId: string) => api<{ removed: boolean }>(`${G}/${id_(id)}/members/${id_(userId)}`, { method: "DELETE" }),

  // Discussions
  messages: (id: string, q: { view?: "all" | "announcements" | "pinned"; search?: string; page?: number; limit?: number }) => api<Page<GroupMessage>>(`${G}/${id_(id)}/messages`, { query: q }),
  replies: (id: string, messageId: string, q: { page?: number; limit?: number } = {}) => api<Page<GroupMessage>>(`${G}/${id_(id)}/messages/${id_(messageId)}/replies`, { query: q }),
  post: (id: string, input: { body: string; parentId?: string; isAnnouncement?: boolean; attachmentIds?: string[] }) => api<GroupMessage>(`${G}/${id_(id)}/messages`, { method: "POST", body: input }),
  edit: (id: string, messageId: string, body: string) => api<GroupMessage>(`${G}/${id_(id)}/messages/${id_(messageId)}`, { method: "PATCH", body: { body } }),
  remove: (id: string, messageId: string) => api<{ deleted: boolean }>(`${G}/${id_(id)}/messages/${id_(messageId)}`, { method: "DELETE" }),
  pin: (id: string, messageId: string, pinned: boolean) => api<GroupMessage>(`${G}/${id_(id)}/messages/${id_(messageId)}/pin`, { method: pinned ? "PUT" : "DELETE" }),
  hide: (id: string, messageId: string, hidden: boolean) => api<GroupMessage>(`${G}/${id_(id)}/messages/${id_(messageId)}/hidden`, { method: hidden ? "PUT" : "DELETE" }),
  report: (id: string, messageId: string, reason: string) => api<{ reported: boolean }>(`${G}/${id_(id)}/messages/${id_(messageId)}/report`, { method: "POST", body: { reason } }),
  uploadFile: (id: string, file: File) => api<GroupAttachment>(`${G}/${id_(id)}/attachments`, { method: "POST", body: fileForm(file) }),
  attachment: (id: string, messageId: string, attachmentId: string, name: string): Promise<DownloadedFile> =>
    apiBlob(`${G}/${id_(id)}/messages/${id_(messageId)}/attachments/${id_(attachmentId)}`, {}, name),
  reports: (id: string, q: { status?: "OPEN" | "RESOLVED"; page?: number }) => api<Page<GroupReport>>(`${G}/${id_(id)}/reports`, { query: q }),
  resolve: (id: string, reportId: string, input: { hideMessage?: boolean; note?: string }) => api<{ resolved: boolean }>(`${G}/${id_(id)}/reports/${id_(reportId)}/resolve`, { method: "POST", body: input }),

  // E-mails
  emails: (id: string, q: { page?: number }) => api<Page<GroupEmailSummary>>(`${G}/${id_(id)}/emails`, { query: q }),
  email: (id: string, emailId: string, q: { status?: "PENDING" | "SENT" | "FAILED"; page?: number }) => api<GroupEmailDetail>(`${G}/${id_(id)}/emails/${id_(emailId)}`, { query: q }),
  sendEmail: (id: string, input: { idempotencyKey: string; subject: string; body: string; recipientUserIds?: string[]; attachmentIds?: string[] }) =>
    api<GroupEmailDetail>(`${G}/${id_(id)}/emails`, { method: "POST", body: input }),
  retryEmail: (id: string, emailId: string) => api<{ retried: number }>(`${G}/${id_(id)}/emails/${id_(emailId)}/retry`, { method: "POST" }),
  uploadEmailFile: (id: string, file: File) => api<GroupAttachment>(`${G}/${id_(id)}/email-attachments`, { method: "POST", body: fileForm(file) }),
};
