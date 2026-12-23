/**
 * Predefined e-mails (owner 2026-12-09; capability predefinedEmails). Administrators (email.bulkSend) write e-mails in
 * advance with their documents and choose who may send them; senders (emails.sendPredefined) pick schools, people and
 * addresses, preview what recipients get, and send; group senders (emails.sendToGroups, 2026-12-09) add whole groups too.
 * The backend checks every permission again.
 */
import { LIST_PAGE_SIZE } from "@/lib/list-page-size";
import { api, apiBlob, type DownloadedFile } from "./client";
import type { Page } from "./types";

export interface PredefinedAttachment {
  id: string;
  name: string;
  mimeType: string;
  size: number;
}

export interface PredefinedEmail {
  id: string;
  name: string;
  subject: string;
  body: string;
  isActive: boolean;
  attachments: PredefinedAttachment[];
  updatedAt: string;
  updatedBy: string | null;
}

export interface PredefinedSender {
  overrideId: string;
  user: { id: string; name: string; username: string; role: string };
  reason: string;
  expiresAt: string | null;
  grantedAt: string;
  grantedBy: string | null;
}

export interface SenderCandidate {
  id: string;
  name: string;
  username: string;
  role: string;
  school: string | null;
}

export interface PersonWithEmail {
  id: string;
  name: string;
  role: string;
  email: string;
  school: string | null;
}

export interface SchoolRow {
  id: string;
  name: string;
  code: string | null;
  province: string | null;
  district: string | null;
  sector: string | null;
  registered: boolean;
  emailCount: number;
}

export type AddressSource = "SCHOOL" | "MAIN_TEACHER" | "TEACHER" | "COORDINATOR" | "CONTACT" | "HEAD_TEACHER";

export interface SchoolAddress {
  email: string;
  name: string | null;
  source: AddressSource;
}

export interface SchoolAddresses {
  school: { id: string; name: string; code: string | null; district: string | null };
  addresses: SchoolAddress[];
}

/**
 * A group of recipients (emails.sendToGroups): its key, its label in words, and how many addresses (each once). The
 * Administrators' own groups come after the built-in ones: `custom`, key "custom:<uuid>", with their description.
 */
export interface EmailGroup {
  key: string;
  label: string;
  count: number;
  custom?: boolean;
  description?: string | null;
}

/** An Administrators' own group (email.bulkSend), 2026-12-09. */
export interface CustomGroup {
  id: string;
  name: string;
  description: string | null;
  memberCount: number;
  createdAt: string;
  updatedAt: string;
  updatedBy: string | null;
}

/** A member of a custom group: an LMS account (its current e-mail; skipped when inactive) or a typed address. */
export interface GroupMember {
  id: string;
  email: string;
  name: string | null;
  userId: string | null;
  role: string | null;
  addedAt: string;
  addedBy: string | null;
  active: boolean;
}

/** What is sent to add members: an account (`userId`) or an address (`email`, optional `name`). */
export interface NewMember {
  email?: string;
  name?: string;
  userId?: string;
}

export interface AddMembersResult {
  added: number;
  alreadyIn: number;
  group: CustomGroup;
}

/** Any active LMS account, students included (to add to a custom group). */
export interface EmailAccount {
  id: string;
  name: string;
  username: string;
  role: string;
  email: string;
  school: string | null;
}

export interface GroupAddress {
  email: string;
  name: string | null;
  /** The group's key. */
  source: string;
  /** Only for the news subscribers: sent back with the recipient so the e-mail carries their unsubscribe link. */
  subscriberId?: string;
}

export interface GroupAddresses {
  group: { key: string; label: string };
  addresses: GroupAddress[];
}

/** The one signature at the end of every predefined e-mail ("" = none). */
export interface PredefinedSignature {
  signature: string;
  updatedAt: string | null;
  updatedBy: string | null;
}

export interface EmailPreview {
  subject: string;
  html: string;
  text: string;
}

export type SendingStatus = "PENDING" | "IN_PROGRESS" | "COMPLETED" | "PARTIAL_FAILURE" | "FAILED";
export type DeliveryStatus = "PENDING" | "SENT" | "FAILED";

export interface Sending {
  id: string;
  emailName: string;
  subject: string;
  status: SendingStatus;
  total: number;
  sent: number;
  failed: number;
  attachments: string[];
  createdAt: string;
  completedAt: string | null;
  sentBy: string;
  /** Present when the same idempotency key was already used (the earlier sending is returned). */
  alreadyExisted?: boolean;
}

export interface Delivery {
  email: string;
  name: string | null;
  status: DeliveryStatus;
  error: string | null;
  sentAt: string | null;
}

export type SendingDetail = Sending & { deliveries: Delivery[] };

export interface SendRecipient {
  email: string;
  name?: string;
  schoolId?: string;
  subscriberId?: string;
}

export interface SendInput {
  idempotencyKey: string;
  recipients: SendRecipient[];
  extraAttachmentIds?: string[];
}

export interface SchoolQuery {
  q?: string;
  district?: string;
  registered?: "true" | "false";
  page?: number;
  limit?: number;
}

const A = "/admin/predefined-emails";
const S = "/predefined-emails";
const id = (v: string) => encodeURIComponent(v);
const fileForm = (file: File) => {
  const form = new FormData();
  form.append("file", file);
  return form;
};
const unwrap = <T>(p: Promise<{ data: T }>) => p.then((r) => r.data);

export const predefinedEmailsApi = {
  // email.bulkSend (manage)
  manageList: () => unwrap(api<{ data: PredefinedEmail[] }>(A)),
  create: (input: { name: string; subject: string; body: string }) => api<PredefinedEmail>(A, { method: "POST", body: input }),
  update: (emailId: string, input: Partial<{ name: string; subject: string; body: string; isActive: boolean }>) =>
    api<PredefinedEmail>(`${A}/${id(emailId)}`, { method: "PATCH", body: input }),
  addAttachment: (emailId: string, file: File) => api<PredefinedEmail>(`${A}/${id(emailId)}/attachments`, { method: "POST", body: fileForm(file) }),
  removeAttachment: (emailId: string, attachmentId: string) =>
    api<PredefinedEmail>(`${A}/${id(emailId)}/attachments/${id(attachmentId)}`, { method: "DELETE" }),
  senders: () => unwrap(api<{ data: PredefinedSender[] }>(`${A}/senders`)),
  grantSender: (userId: string, reason: string, expiresAt?: string) =>
    unwrap(api<{ data: PredefinedSender[] }>(`${A}/senders`, { method: "POST", body: { userId, reason, ...(expiresAt && { expiresAt }) } })),
  revokeSender: (overrideId: string) => unwrap(api<{ data: PredefinedSender[] }>(`${A}/senders/${id(overrideId)}`, { method: "DELETE" })),
  groupSenders: () => unwrap(api<{ data: PredefinedSender[] }>(`${A}/group-senders`)),
  grantGroupSender: (userId: string, reason: string, expiresAt?: string) =>
    unwrap(api<{ data: PredefinedSender[] }>(`${A}/group-senders`, { method: "POST", body: { userId, reason, ...(expiresAt && { expiresAt }) } })),
  revokeGroupSender: (overrideId: string) => unwrap(api<{ data: PredefinedSender[] }>(`${A}/group-senders/${id(overrideId)}`, { method: "DELETE" })),
  customGroups: () => unwrap(api<{ data: CustomGroup[] }>(`${A}/custom-groups`)),
  createCustomGroup: (input: { name: string; description?: string }) => api<CustomGroup>(`${A}/custom-groups`, { method: "POST", body: input }),
  updateCustomGroup: (groupId: string, input: { name?: string; description?: string }) =>
    api<CustomGroup>(`${A}/custom-groups/${id(groupId)}`, { method: "PATCH", body: input }),
  deleteCustomGroup: (groupId: string) => api<{ deleted: true }>(`${A}/custom-groups/${id(groupId)}`, { method: "DELETE" }),
  customGroupMembers: (groupId: string) => api<{ group: CustomGroup; members: GroupMember[] }>(`${A}/custom-groups/${id(groupId)}/members`),
  addCustomGroupMembers: (groupId: string, members: NewMember[]) =>
    api<AddMembersResult>(`${A}/custom-groups/${id(groupId)}/members`, { method: "POST", body: { members } }),
  removeCustomGroupMember: (groupId: string, memberId: string) =>
    api<{ group: CustomGroup }>(`${A}/custom-groups/${id(groupId)}/members/${id(memberId)}`, { method: "DELETE" }),
  accounts: (q: string) => unwrap(api<{ data: EmailAccount[] }>(`${A}/accounts`, { query: { q } })),
  signature: () => api<PredefinedSignature>(`${A}/signature`),
  saveSignature: (signature: string) => api<PredefinedSignature>(`${A}/signature`, { method: "PUT", body: { signature } }),
  senderCandidates: (q: string) => unwrap(api<{ data: SenderCandidate[] }>(`${A}/sender-candidates`, { query: { q } })),

  // emails.sendPredefined (send)
  sendable: () => unwrap(api<{ data: PredefinedEmail[] }>(S)),
  /** `signature`: preview with this signature instead of the saved one (the signature editor). */
  preview: (subject: string, body: string, signature?: string) =>
    api<EmailPreview>(`${S}/preview`, { method: "POST", body: { subject, body, ...(signature !== undefined && { signature }) } }),
  attachment: (emailId: string, attachmentId: string, fallbackName = "attachment"): Promise<DownloadedFile> =>
    apiBlob(`${S}/${id(emailId)}/attachments/${id(attachmentId)}`, {}, fallbackName),
  schools: (query: SchoolQuery) => api<Page<SchoolRow>>(`${S}/schools`, { query: { ...query } }),
  schoolAddresses: (schoolId: string) => api<SchoolAddresses>(`${S}/schools/${id(schoolId)}/addresses`),
  people: (q: string) => unwrap(api<{ data: PersonWithEmail[] }>(`${S}/people`, { query: { q } })),
  uploadExtra: (file: File) => api<PredefinedAttachment>(`${S}/attachments`, { method: "POST", body: fileForm(file) }),
  // emails.sendToGroups (groups)
  groups: () => unwrap(api<{ data: EmailGroup[] }>(`${S}/groups`)),
  groupAddresses: (key: string) => api<GroupAddresses>(`${S}/groups/${id(key)}/addresses`),
  send: (emailId: string, input: SendInput) => api<Sending>(`${S}/${id(emailId)}/send`, { method: "POST", body: input }),
  sendings: (page: number, limit = LIST_PAGE_SIZE) => api<Page<Sending>>(`${S}/sendings`, { query: { page, limit } }),
  sending: (sendingId: string) => api<SendingDetail>(`${S}/sendings/${id(sendingId)}`),
};
