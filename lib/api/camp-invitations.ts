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

export interface CampDetails {
  disciplineId: string;
  year: number;
  campName: string;
  campDates: string;
  venue: string;
  reportingDate: string;
  reportingTime: string;
  confirmationDeadline: string;
  referencePrefix: string;
  updatedAt: string;
}

export interface CampSubject {
  discipline: { id: string; code: string; name: string; subject: string };
  camp: CampDetails | null;
}

export type CampInput = Omit<CampDetails, "disciplineId" | "updatedAt" | "referencePrefix"> & { referencePrefix?: string };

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
  schoolName: string | null;
  test: string;
  campStatus: "SELECTED" | "CONFIRMED";
  hasEmail: boolean;
  coordinators: { name: string; hasEmail: boolean }[];
  invitation: InvitationSummary | null;
}

export interface CampCandidates {
  discipline: CampSubject["discipline"];
  camp: CampDetails | null;
  campReady: boolean;
  students: CampCandidate[];
}

export interface CampPreview {
  subject: string;
  emailText: string;
  to: string[];
  teacherCopies: { name: string; email: string }[];
  warnings: string[];
}

export interface SendResult {
  sent: { studentId: string; invitationId: string; referenceNumber: string; teacherCopies: number }[];
  skipped: { studentId: string; reason: "ALREADY_INVITED" | "NOT_SELECTED" | "NO_EMAIL" }[];
}

export interface CampInvitationRow extends InvitationSummary {
  studentName: string;
  schoolName: string | null;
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
  templatePreview: (input: { disciplineId?: string; subject?: string; body?: string }): Promise<DownloadedFile> =>
    apiBlob(`${A}/template/preview`, { method: "POST", body: input }, "camp-invitation-sample.pdf"),
  letterhead: (): Promise<DownloadedFile> => apiBlob(`${A}/letterhead`, {}, "letterhead.pdf"),
  uploadLetterhead: (file: File) => {
    const form = new FormData();
    form.append("file", file);
    return api<CampTemplate>(`${A}/letterhead`, { method: "PUT", body: form });
  },
  restoreLetterhead: () => api<CampTemplate>(`${A}/letterhead`, { method: "DELETE" }),
  camps: () => api<CampSubject[]>(`${A}/camps`),
  saveCamp: (disciplineId: string, input: CampInput) => api<CampSubject>(`${A}/camps/${encodeURIComponent(disciplineId)}`, { method: "PUT", body: input }),
  senders: () => api<CampSender[]>(`${A}/senders`),
  grantSender: (userId: string, reason: string, expiresAt?: string) => api<CampSender[]>(`${A}/senders`, { method: "POST", body: { userId, reason, ...(expiresAt && { expiresAt }) } }),
  revokeSender: (overrideId: string) => api<CampSender[]>(`${A}/senders/${encodeURIComponent(overrideId)}`, { method: "DELETE" }),
  // campInvitations.send
  subjects: () => api<CampSubject[]>(`${A}/subjects`),
  candidates: (disciplineId: string) => api<CampCandidates>(`${A}/candidates`, { query: { disciplineId } }),
  preview: (disciplineId: string, studentId: string) => api<CampPreview>(`${A}/preview`, { query: { disciplineId, studentId } }),
  previewPdf: (disciplineId: string, studentId: string): Promise<DownloadedFile> => apiBlob(`${A}/preview.pdf`, { query: { disciplineId, studentId } }, "camp-invitation-preview.pdf"),
  send: (disciplineId: string, studentIds: string[]) => api<SendResult>(`${A}/send`, { method: "POST", body: { disciplineId, studentIds } }),
  invitations: (disciplineId: string) => api<{ discipline: { id: string; subject: string }; invitations: CampInvitationRow[] }>(`${A}/invitations`, { query: { disciplineId } }),
  invitationsCsv: (disciplineId: string): Promise<DownloadedFile> => apiBlob(`${A}/invitations.csv`, { query: { disciplineId } }, "camp-invitations.csv"),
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
