/**
 * Olympiad Camp Invitations (owner 2026-12-06; capability campInvitations). Staff: /admin/camp-invitations
 * (campInvitations.manage — template, letterhead, camp details, who may send; campInvitations.send — preview, send,
 * follow, retry, resend). Students: the private link (no sign-in); its code goes to POST /camp-invitations/respond/view,
 * /letter and /answer in the request BODY, never in a URL (SEC-05).
 */
import { api, apiBlob, type DownloadedFile } from "./client";

export type CampResponse = "PENDING" | "ATTENDING" | "DECLINED";
export type DeliveryStatus = "PENDING" | "SENT" | "FAILED";

export interface CampTemplate {
  subject: string;
  body: string;
  isDefault: boolean;
  defaultSubject: string;
  defaultBody: string;
  placeholders: { key: string; description: string }[];
  createdBy: string | null;
  createdAt: string | null;
  updatedBy: string | null;
  updatedAt: string | null;
  letterhead: { isDefault: boolean; name: string | null; updatedAt: string | null; updatedBy: string | null };
}

/** An Olympiad camp (owner 2026-12-10: one camp for every subject; each camper has their own subject). */
export interface CampDetails {
  id: string;
  year: number;
  campName: string;
  campDates: string;
  venue: string;
  reportingDate: string;
  reportingTime: string;
  confirmationDeadline: string;
  referencePrefix: string;
  createdAt: string;
  updatedAt: string;
}

/** A camp in the list: open until its deadline, with its counts. */
export interface CampListItem extends CampDetails {
  open: boolean;
  invited: number;
  attending: number;
  declined: number;
}

export interface CampSubjectOption { id: string; code: string; name: string; subject: string }

/** What a sender chooses from (GET options). */
export interface CampOptions {
  camps: CampListItem[];
  subjects: CampSubjectOption[];
}

export type CampInput = Omit<CampDetails, "id" | "createdAt" | "updatedAt" | "referencePrefix"> & { referencePrefix?: string };

export interface CampSender {
  overrideId: string;
  user: { id: string; firstName: string; lastName: string; username: string; role: string };
  reason: string;
  expiresAt: string | null;
  grantedAt: string;
  grantedBy: string | null;
}

export interface InvitationSummary {
  id: string;
  referenceNumber: string;
  sentAt: string;
  resendCount: number;
  response: CampResponse;
  respondedAt: string | null;
  responseCount: number;
  studentDelivery: DeliveryStatus;
  teacherDeliveries: DeliveryStatus[];
  failed: boolean;
}

export interface CampCandidate {
  studentId: string;
  name: string;
  username: string;
  gender: "FEMALE" | "MALE" | null;
  gradeLevel: string | null;
  level: string | null;
  schoolName: string | null;
  district: string | null;
  hasEmail: boolean;
  coordinators: { name: string; hasEmail: boolean }[];
  schoolHasEmail: boolean;
  /** The student's selected (or confirmed) test papers in the chosen subject. */
  selectedPapers: { test: string; status: "SELECTED" | "CONFIRMED" }[];
  invitation: (InvitationSummary & { subject: string }) | null;
}

/** The filters of the students list (every active student). */
export interface CandidateFilters {
  campId: string;
  disciplineId?: string;
  search?: string;
  district?: string;
  gradeLevel?: string;
  gender?: string;
  selected?: "yes" | "no";
  invited?: "yes" | "no";
  page?: number;
  limit?: number;
}

export interface CampCandidates {
  camp: CampDetails & { open: boolean };
  page: number;
  limit: number;
  total: number;
  students: CampCandidate[];
}

export interface CampPreview {
  subject: string;
  emailText: string;
  to: string[];
  teacherCopies: { name: string; email: string; kind: "COORDINATOR" | "SCHOOL" }[];
  warnings: string[];
}

export interface SendResult {
  sent: { studentId: string; invitationId: string; referenceNumber: string; teacherCopies: number }[];
  skipped: { studentId: string; reason: "ALREADY_INVITED" | "NOT_A_STUDENT" | "NO_EMAIL" }[];
}

export interface CampInvitationRow extends InvitationSummary {
  studentName: string;
  gender: "FEMALE" | "MALE" | null;
  schoolName: string | null;
  district: string | null;
  subject: string;
  stream: string | null;
  sentBy: string | null;
  arrivalDate: string | null;
  arrivalTime: string | null;
  contactPhone: string | null;
  guardianName: string | null;
  guardianPhone: string | null;
  notes: string | null;
}

/** What the student sees on their private link. */
export interface PublicInvitation {
  referenceNumber: string;
  studentName: string;
  studentFirstName: string;
  schoolName: string;
  subject: string;
  camp: { name: string; dates: string; venue: string; reportingDate: string; reportingTime: string };
  confirmationDeadline: string | null;
  deadlineText: string;
  open: boolean;
  /** Only attendance and the expected arrival: phone numbers, the guardian and the notes are never returned on the link. */
  answer: null | {
    response: Exclude<CampResponse, "PENDING">;
    arrivalDate: string | null;
    arrivalTime: string | null;
    respondedAt: string | null;
  };
}

/** One of the signed-in student's invitations (GET /me/camp-invitations): the private link's view, with its id. */
export interface MyCampInvitation extends PublicInvitation {
  id: string;
}

export interface CampAnswer {
  attending: boolean;
  arrivalDate?: string;
  arrivalTime?: string;
  contactPhone?: string;
  guardianName?: string;
  guardianPhone?: string;
  notes?: string;
}

const A = "/admin/camp-invitations";

export const campInvitationsApi = {
  // campInvitations.manage
  template: () => api<CampTemplate>(`${A}/template`),
  saveTemplate: (subject: string, body: string) => api<CampTemplate>(`${A}/template`, { method: "PUT", body: { subject, body } }),
  restoreTemplate: () => api<CampTemplate>(`${A}/template`, { method: "DELETE" }),
  templatePreview: (input: { campId?: string; disciplineId?: string; subject?: string; body?: string }): Promise<DownloadedFile> =>
    apiBlob(`${A}/template/preview`, { method: "POST", body: input }, "camp-invitation-sample.pdf"),
  letterhead: (): Promise<DownloadedFile> => apiBlob(`${A}/letterhead`, {}, "letterhead.pdf"),
  uploadLetterhead: (file: File) => {
    const form = new FormData();
    form.append("file", file);
    return api<CampTemplate>(`${A}/letterhead`, { method: "PUT", body: form });
  },
  restoreLetterhead: () => api<CampTemplate>(`${A}/letterhead`, { method: "DELETE" }),
  camps: () => api<CampListItem[]>(`${A}/camps`),
  createCamp: (input: CampInput) => api<CampDetails>(`${A}/camps`, { method: "POST", body: input }),
  saveCamp: (campId: string, input: CampInput) => api<CampDetails>(`${A}/camps/${encodeURIComponent(campId)}`, { method: "PUT", body: input }),
  deleteCamp: (campId: string) => api<{ deleted: boolean }>(`${A}/camps/${encodeURIComponent(campId)}`, { method: "DELETE" }),
  senders: () => api<CampSender[]>(`${A}/senders`),
  grantSender: (userId: string, reason: string, expiresAt?: string) => api<CampSender[]>(`${A}/senders`, { method: "POST", body: { userId, reason, ...(expiresAt && { expiresAt }) } }),
  revokeSender: (overrideId: string) => api<CampSender[]>(`${A}/senders/${encodeURIComponent(overrideId)}`, { method: "DELETE" }),
  // campInvitations.send
  options: () => api<CampOptions>(`${A}/options`),
  candidates: (f: CandidateFilters) => api<CampCandidates>(`${A}/candidates`, { query: { ...f } }),
  preview: (campId: string, disciplineId: string, studentId: string) => api<CampPreview>(`${A}/preview`, { query: { campId, disciplineId, studentId } }),
  previewPdf: (campId: string, disciplineId: string, studentId: string): Promise<DownloadedFile> => apiBlob(`${A}/preview.pdf`, { query: { campId, disciplineId, studentId } }, "camp-invitation-preview.pdf"),
  send: (campId: string, disciplineId: string, studentIds: string[]) => api<SendResult>(`${A}/send`, { method: "POST", body: { campId, disciplineId, studentIds } }),
  invitations: (campId: string) => api<{ camp: { id: string; campName: string; year: number }; invitations: CampInvitationRow[] }>(`${A}/invitations`, { query: { campId } }),
  invitationsCsv: (campId: string): Promise<DownloadedFile> => apiBlob(`${A}/invitations.csv`, { query: { campId } }, "camp-invitations.csv"),
  setStream: (id: string, stream: string) => api<{ id: string; stream: string | null }>(`${A}/invitations/${encodeURIComponent(id)}`, { method: "PATCH", body: { stream } }),
  invitationPdf: (id: string): Promise<DownloadedFile> => apiBlob(`${A}/invitations/${encodeURIComponent(id)}/letter.pdf`, {}, "camp-invitation.pdf"),
  retry: (id: string) => api<{ retried: number }>(`${A}/invitations/${encodeURIComponent(id)}/retry`, { method: "POST" }),
  resend: (id: string, reason: string) => api<{ resent: boolean }>(`${A}/invitations/${encodeURIComponent(id)}/resend`, { method: "POST", body: { reason } }),
  // The student's private link (no sign-in): the code in the request body only (SEC-05).
  publicView: (token: string) => api<PublicInvitation>("/camp-invitations/respond/view", { method: "POST", body: { token }, auth: false }),
  publicLetter: (token: string): Promise<DownloadedFile> => apiBlob("/camp-invitations/respond/letter", { method: "POST", body: { token }, auth: false }, "camp-invitation.pdf"),
  respond: (token: string, answer: CampAnswer) => api<PublicInvitation>("/camp-invitations/respond/answer", { method: "POST", body: { token, ...answer }, auth: false }),
  // The signed-in student's own invitations (owner 2026-12-10).
  mine: () => api<MyCampInvitation[]>("/me/camp-invitations"),
  myLetter: (id: string): Promise<DownloadedFile> => apiBlob(`/me/camp-invitations/${encodeURIComponent(id)}/letter.pdf`, {}, "camp-invitation.pdf"),
  answerMine: (id: string, answer: CampAnswer) => api<MyCampInvitation>(`/me/camp-invitations/${encodeURIComponent(id)}/answer`, { method: "POST", body: answer }),
};
