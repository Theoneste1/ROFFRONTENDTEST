/**
 * December Camp management (owner 2026-12-06/10/11; capabilities campInvitations + campManagement).
 *  - Staff: /admin/camp-invitations (campInvitations.manage — camps, letter text, corrections, who may send;
 *    campInvitations.send — select and assign students, review, publish, follow, resend, retry, remind, export).
 *  - Students (signed in): /me/camp-invitations — their own published invitations, letters and answers.
 *  - School representatives (Teachers of the school): /school/camp-invitations — their school's students.
 */
import { api, apiBlob, type DownloadedFile } from "./client";

export type CampResponse = "PENDING" | "ATTENDING" | "DECLINED";
export type DeliveryStatus = "PENDING" | "SENT" | "FAILED";
export type InvitationStatus = "ASSIGNED" | "QUEUED" | "PUBLISHED";
export type ArrivalMode = "EXACT_TIME" | "PERIODS";
export type EmailState = DeliveryStatus | "NONE";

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
}

/** A camp (owner 2026-12-11): one subject's (Mathematics, Physics or Computing December Camp) or every subject's. */
export interface CampDetails {
  id: string;
  year: number;
  campName: string;
  disciplineId: string | null;
  campDates: string;
  venue: string;
  reportingDate: string;
  reportingTime: string;
  arrivalMode: ArrivalMode;
  arrivalPeriods: string[];
  departure: string | null;
  arrivalInstructions: string | null;
  additionalInstructions: string | null;
  whatToBring: string[];
  confirmationDeadline: string;
  referencePrefix: string;
  signatoryName: string | null;
  signatoryTitle: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CampListItem extends CampDetails {
  subject: string | null;
  open: boolean;
  selected: number;
  assigned: number;
  published: number;
  attending: number;
  declined: number;
}

export interface CampSubjectOption { id: string; code: string; name: string; subject: string }

export interface CampOptions {
  camps: CampListItem[];
  subjects: CampSubjectOption[];
  levels: { id: string; name: string }[];
}

export interface CampInput {
  year: number;
  campName: string;
  disciplineId: string | null;
  campDates: string;
  venue: string;
  reportingDate: string;
  reportingTime: string;
  arrivalMode: ArrivalMode;
  arrivalPeriods: string[];
  departure: string | null;
  arrivalInstructions: string | null;
  additionalInstructions: string | null;
  whatToBring: string[];
  confirmationDeadline: string;
  referencePrefix?: string;
  signatoryName: string | null;
  signatoryTitle: string | null;
}

/** SEND: select, publish and follow; SELECT (owner 2026-12-27): select students only. */
export type CampAccess = "SEND" | "SELECT";

export interface CampSender {
  overrideId: string;
  /** Missing on an older server (then SEND). */
  access?: CampAccess;
  user: { id: string; firstName: string; lastName: string; username: string; role: string };
  reason: string;
  expiresAt: string | null;
  grantedAt: string;
  grantedBy: string | null;
}

export interface CampCandidate {
  studentId: string;
  name: string;
  username: string;
  gender: "FEMALE" | "MALE" | null;
  gradeLevel: string | null;
  level: string | null;
  schoolId: string | null;
  schoolName: string | null;
  district: string | null;
  hasEmail: boolean;
  selectedPapers: { test: string; subject: string; status: "SELECTED" | "CONFIRMED" }[];
  /** id: the invitation (an older server leaves it out); a draft (ASSIGNED) can be removed. */
  thisCamp: { id?: string; status: InvitationStatus; response: CampResponse; subject: string } | null;
  otherCamps: string[];
}

export interface CandidateFilters {
  campId: string;
  disciplineId?: string;
  search?: string;
  schoolId?: string;
  district?: string;
  divisionId?: string;
  gradeLevel?: string;
  gender?: string;
  selected?: "yes" | "no";
  assigned?: "yes" | "no";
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

export interface AssignResult { assigned: number; alreadyInCamp: number; notStudents: number }

export interface ReviewRecipient { email: string; label: string }
export interface ReviewSchool {
  schoolId: string | null;
  schoolName: string;
  district: string | null;
  recipients: ReviewRecipient[];
  students: { id: string; studentId: string; name: string; subject: string; stream: string | null; hasEmail: boolean }[];
}
export interface CampReview {
  camp: CampDetails & { open: boolean };
  total: number;
  withoutEmail: number;
  schoolsWithoutRecipient: number;
  schools: ReviewSchool[];
}

export interface CampPublication { id: string; campId: string; total: number; processed: number; finished: boolean; finishedAt: string | null; schoolEmails: number; notifySchools?: boolean }

export interface Breakdown { selected: number; published: number; confirmed: number; declined: number; awaiting: number }
export interface CampDashboard {
  totals: Breakdown & { assigned: number; queued: number; emails: { sent: number; pending: number; failed: number }; schoolEmailFailures: number };
  byCamp: (Breakdown & { campId: string; campName: string })[];
  bySubject: (Breakdown & { subject: string })[];
  schoolsAwaiting: { schoolId: string; schoolName: string; district: string | null; awaiting: number }[];
  /** Who notices went to (not withdrawn): distinct schools, LMS users, e-mail addresses. */
  shared?: { schools: number; users: number; emails: number };
}

/** Notices (owner 2026-12-11): tell chosen schools, LMS users and e-mail addresses about sent invitations. */
export interface NoticeRecipientUser { id: string; name: string; email: string | null; role: string }
export interface NotifyInput {
  invitationIds?: string[];
  campId?: string;
  schools?: boolean;
  schoolRecipients?: Record<string, string[]>;
  userIds?: string[];
  emails?: string[];
  message?: string;
  /** A new key per notice (made when the dialog opens): a repeated submission with it sends nothing again. */
  requestKey?: string;
  /** Send an identical notice again on purpose (the backend asks when one went out minutes ago). */
  confirmRepeat?: boolean;
}
export interface NotifyResult {
  noticeId: string; students: number; schools: number; schoolsWithoutAddress: string[]; users: number; emails: number; lettersAttached: boolean;
  /** The answer to an earlier submission with the same key: nothing was sent again. */
  repeated?: boolean;
  /** Recipients still being queued in the background (0 when everything is queued). */
  pending?: number;
}
export interface CampNoticeRow {
  id: string;
  /** Every camp the notice covers (a notice across camps is in each camp's history). */
  campIds: string[];
  createdAt: string;
  /** Every recipient's e-mails are queued (they are queued one recipient at a time, in the background for large notices). */
  queued?: boolean;
  createdBy: string | null;
  students: number;
  message: string | null;
  recipients: { id: string; kind: "SCHOOL" | "USER" | "EMAIL"; label: string; email: string; withdrawnAt: string | null; delivery: EmailState }[];
}
export interface SharedCampInvitation {
  id: string; studentName: string; schoolName: string | null; district: string | null; subject: string; campName: string; campDates: string; venue: string;
  response: CampResponse; respondedAt: string | null;
}
export interface SharedCampView {
  notices: { id: string; createdAt: string; message: string | null; students: number }[];
  invitations: SharedCampInvitation[];
}

export interface CampInvitationRow {
  id: string;
  campId: string;
  campName: string;
  status: InvitationStatus;
  referenceNumber: string | null;
  studentId: string;
  studentName: string;
  username: string;
  gender: "FEMALE" | "MALE" | null;
  studentEmail?: string | null;
  gradeLevel?: string | null;
  level?: string | null;
  schoolId: string | null;
  schoolName: string | null;
  schoolCode?: string | null;
  district: string | null;
  subject: string;
  stream: string | null;
  assignedAt: string;
  publishedAt: string | null;
  emailState: EmailState;
  resendCount: number;
  reminderCount: number;
  lastReminderAt: string | null;
  response: CampResponse;
  respondedAt: string | null;
  responseCount: number;
  arrivalDate: string | null;
  arrivalTime: string | null;
  arrivalPeriod: string | null;
  contactPhone: string | null;
  guardianName: string | null;
  guardianPhone: string | null;
  declineReason: string | null;
  notes: string | null;
  /** The signed parental release form the student uploaded (owner 2026-12-12); absent on an older backend. */
  parentalForm?: { uploaded: boolean; uploadedAt: string | null };
}

export interface InvitationFilters {
  campId?: string;
  schoolId?: string;
  search?: string;
  status?: InvitationStatus;
  response?: CampResponse;
  delivery?: EmailState;
  /** The signed parental release form: uploaded, or not yet (sent invitations only). */
  parentalForm?: "UPLOADED" | "MISSING";
  page?: number;
  limit?: number;
}

export interface CampEmailRow {
  id: string;
  kind: string;
  recipient: string;
  invitationId: string | null;
  schoolId: string | null;
  schoolName: string | null;
  studentCount: number | null;
  createdAt: string;
  status: DeliveryStatus;
  attempts: number;
  error: string | null;
  lastAttemptAt: string | null;
}

export interface CampCorrection {
  id: string;
  by: string | null;
  at: string;
  reason?: string;
  changes?: Record<string, { from: unknown; to: unknown }>;
}

/** What the student (and the school) see of a published invitation. */
export interface StudentInvitation {
  id: string;
  referenceNumber: string | null;
  studentName: string;
  studentFirstName: string;
  schoolName: string | null;
  subject: string;
  stream: string | null;
  camp: {
    id: string; name: string; dates: string; venue: string; reportingDate: string; reportingTime: string;
    arrivalMode: ArrivalMode; arrivalPeriods: string[]; departure: string | null; arrivalInstructions: string | null; additionalInstructions: string | null;
    whatToBring: string[];
  };
  confirmationDeadline: string;
  deadlineText: string;
  open: boolean;
  publishedAt: string | null;
  /** The Parental Release Form signed by the parent and uploaded by the student (owner 2026-12-12); absent on an older backend. */
  parentalForm?: { uploaded: boolean; uploadedAt: string | null; fileName: string | null };
  answer: null | {
    response: Exclude<CampResponse, "PENDING">;
    arrivalDate: string | null;
    arrivalTime: string | null;
    arrivalPeriod: string | null;
    respondedAt: string | null;
    declineReason: string | null;
    /** The student's own answer only (never shown to the school). */
    guardianName?: string | null;
    guardianPhone?: string | null;
    contactPhone?: string | null;
    notes?: string | null;
  };
}

export interface SchoolInvitation extends StudentInvitation {
  schoolId: string;
  reminderCount: number;
  lastReminderAt: string | null;
}

export interface SchoolCampView {
  schools: { id: string; name: string }[];
  camps: { id: string; name: string; deadlineText: string; open: boolean }[];
  invitations: SchoolInvitation[];
}

export interface CampAnswer {
  attending: boolean;
  arrivalDate?: string;
  arrivalTime?: string;
  arrivalPeriod?: string;
  contactPhone?: string;
  guardianName?: string;
  guardianPhone?: string;
  declineReason?: string;
  notes?: string;
}

const A = "/admin/camp-invitations";
const id_ = (id: string) => encodeURIComponent(id);

export const campInvitationsApi = {
  // campInvitations.manage
  template: () => api<CampTemplate>(`${A}/template`),
  saveTemplate: (subject: string, body: string) => api<CampTemplate>(`${A}/template`, { method: "PUT", body: { subject, body } }),
  restoreTemplate: () => api<CampTemplate>(`${A}/template`, { method: "DELETE" }),
  templatePreview: (input: { campId?: string; disciplineId?: string; subject?: string; body?: string }): Promise<DownloadedFile> =>
    apiBlob(`${A}/template/preview`, { method: "POST", body: input }, "camp-invitation-sample.pdf"),
  camps: () => api<CampListItem[]>(`${A}/camps`),
  createCamp: (input: CampInput) => api<CampDetails>(`${A}/camps`, { method: "POST", body: input }),
  saveCamp: (campId: string, input: CampInput) => api<CampDetails>(`${A}/camps/${id_(campId)}`, { method: "PUT", body: input }),
  deleteCamp: (campId: string) => api<{ deleted: boolean }>(`${A}/camps/${id_(campId)}`, { method: "DELETE" }),
  senders: () => api<CampSender[]>(`${A}/senders`),
  grantSender: (userId: string, reason: string, expiresAt?: string, access: CampAccess = "SEND") => api<CampSender[]>(`${A}/senders`, { method: "POST", body: { userId, reason, access, ...(expiresAt && { expiresAt }) } }),
  revokeSender: (overrideId: string) => api<CampSender[]>(`${A}/senders/${id_(overrideId)}`, { method: "DELETE" }),
  correctResponse: (id: string, answer: CampAnswer & { reason: string }) => api<{ corrected: boolean; changed: string[] }>(`${A}/invitations/${id_(id)}/response`, { method: "PATCH", body: answer }),
  // campInvitations.send
  corrections: (id: string) => api<CampCorrection[]>(`${A}/invitations/${id_(id)}/corrections`),
  options: () => api<CampOptions>(`${A}/options`),
  schools: (search: string) => api<{ id: string; name: string; district: string | null }[]>(`${A}/schools`, { query: { search } }),
  candidates: (f: CandidateFilters) => api<CampCandidates>(`${A}/candidates`, { query: { ...f } }),
  candidateIds: (f: CandidateFilters) => api<{ ids: string[]; truncated: boolean }>(`${A}/candidates/ids`, { query: { ...f, page: undefined, limit: undefined } }),
  assign: (campId: string, disciplineId: string | undefined, studentIds: string[]) => api<AssignResult>(`${A}/assignments`, { method: "POST", body: { campId, ...(disciplineId && { disciplineId }), studentIds } }),
  unassign: (id: string) => api<{ removed: boolean }>(`${A}/assignments/${id_(id)}`, { method: "DELETE" }),
  updateInvitation: (id: string, input: { stream?: string; disciplineId?: string }) => api<{ id: string; stream: string | null }>(`${A}/invitations/${id_(id)}`, { method: "PATCH", body: input }),
  review: (campId: string) => api<CampReview>(`${A}/review`, { query: { campId } }),
  publish: (campId: string, schoolRecipients?: Record<string, string[]>, notifySchools = true) =>
    api<CampPublication & { createdAt: string }>(`${A}/publish`, { method: "POST", body: { campId, ...(schoolRecipients && { schoolRecipients }), notifySchools } }),
  publication: (id: string) => api<CampPublication>(`${A}/publications/${id_(id)}`),
  dashboard: (q: { campId?: string; schoolId?: string }) => api<CampDashboard>(`${A}/dashboard`, { query: { ...q } }),
  invitations: (f: InvitationFilters) => api<{ page: number; limit: number; total: number; invitations: CampInvitationRow[] }>(`${A}/invitations`, { query: { ...f } }),
  invitationsCsv: (f: InvitationFilters): Promise<DownloadedFile> => apiBlob(`${A}/invitations.csv`, { query: { ...f, page: undefined, limit: undefined } }, "camp-invitations.csv"),
  invitationPdf: (id: string): Promise<DownloadedFile> => apiBlob(`${A}/invitations/${id_(id)}/letter.pdf`, {}, "camp-invitation.pdf"),
  /** The signed parental release form a student uploaded (owner 2026-12-12). */
  parentalForm: (id: string): Promise<DownloadedFile> => apiBlob(`${A}/invitations/${id_(id)}/parental-form`, {}, "parental-release-form"),
  emails: (q: { campId?: string; invitationId?: string }) => api<CampEmailRow[]>(`${A}/emails`, { query: { ...q } }),
  retry: (q: { campId?: string; schoolId?: string; invitationId?: string }) => api<{ retried: number }>(`${A}/retry`, { method: "POST", body: q }),
  resend: (id: string, reason: string) => api<{ resent: boolean }>(`${A}/invitations/${id_(id)}/resend`, { method: "POST", body: { reason } }),
  /** Move an invitation to another camp of the same year (owner 2026-12-23); the student is e-mailed the new letter. */
  move: (id: string, campId: string, reason: string) =>
    api<{ id: string; campId: string; campName: string; subject: string; emailed: boolean }>(`${A}/invitations/${id_(id)}/move`, { method: "POST", body: { campId, reason } }),
  remindStudents: (q: { campId: string; schoolId?: string; invitationIds?: string[]; missingForm?: boolean }) => api<{ reminded: number; skipped: number }>(`${A}/reminders/students`, { method: "POST", body: q }),
  remindSchools: (q: { campId: string; schoolIds?: string[] }) => api<{ schools: number; skipped: { schoolId: string; reason: string }[] }>(`${A}/reminders/schools`, { method: "POST", body: q }),
  // Notices (owner 2026-12-11).
  recipientUsers: (search: string) => api<NoticeRecipientUser[]>(`${A}/recipient-users`, { query: { search } }),
  notify: (input: NotifyInput) => api<NotifyResult>(`${A}/notify`, { method: "POST", body: input }),
  notices: (campId?: string) => api<CampNoticeRow[]>(`${A}/notices`, { query: { campId } }),
  withdrawNotice: (recipientId: string) => api<{ withdrawn: boolean }>(`${A}/notices/recipients/${id_(recipientId)}/withdraw`, { method: "POST" }),
  lettersZip: (invitationIds: string[]): Promise<DownloadedFile> => apiBlob(`${A}/letters.zip`, { method: "POST", body: { invitationIds } }, "camp-letters.zip"),
  schoolLetterPdf: (schoolId: string, campId?: string): Promise<DownloadedFile> => apiBlob(`${A}/school-letter.pdf`, { query: { schoolId, campId } }, "school-letter.pdf"),
  // What a notice shared with the signed-in user (Teachers, Coaches, Head Coaches, ROF Staff, Administrators).
  shared: () => api<SharedCampView>("/me/shared-camp-invitations"),
  sharedLetter: (id: string): Promise<DownloadedFile> => apiBlob(`/me/shared-camp-invitations/${id_(id)}/letter.pdf`, {}, "camp-invitation.pdf"),
  // The signed-in student's own invitations.
  mine: () => api<StudentInvitation[]>("/me/camp-invitations"),
  myInvitation: (id: string) => api<StudentInvitation>(`/me/camp-invitations/${id_(id)}`),
  myLetter: (id: string): Promise<DownloadedFile> => apiBlob(`/me/camp-invitations/${id_(id)}/letter.pdf`, {}, "camp-invitation.pdf"),
  answerMine: (id: string, answer: CampAnswer) => api<StudentInvitation>(`/me/camp-invitations/${id_(id)}/answer`, { method: "POST", body: answer }),
  /** The Parental Release Form to print and sign (the student's name and the camp filled in). */
  myParentalFormBlank: (id: string): Promise<DownloadedFile> => apiBlob(`/me/camp-invitations/${id_(id)}/parental-form-blank.pdf`, {}, "Parental_Release_Form.pdf"),
  /** Upload the signed form (a PDF or a photo, at most 10 MB); replaces an earlier upload. */
  uploadMyParentalForm: (id: string, file: File) => {
    const form = new FormData();
    form.append("file", file);
    return api<StudentInvitation>(`/me/camp-invitations/${id_(id)}/parental-form`, { method: "POST", body: form });
  },
  myParentalForm: (id: string): Promise<DownloadedFile> => apiBlob(`/me/camp-invitations/${id_(id)}/parental-form`, {}, "parental-release-form"),
  // The school representatives (Teachers of the school).
  school: (campId?: string) => api<SchoolCampView>("/school/camp-invitations", { query: { campId } }),
  schoolLetter: (id: string): Promise<DownloadedFile> => apiBlob(`/school/camp-invitations/${id_(id)}/letter.pdf`, {}, "camp-invitation.pdf"),
  schoolParentalForm: (id: string): Promise<DownloadedFile> => apiBlob(`/school/camp-invitations/${id_(id)}/parental-form`, {}, "parental-release-form"),
  schoolRemind: (campId: string) => api<{ reminded: number; skipped: number }>("/school/camp-invitations/remind", { method: "POST", body: { campId } }),
};
