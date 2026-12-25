/**
 * Administrator endpoints (role ADMIN). Contracts follow the backend DTOs and
 * ROFBACKENDTEST/docs/api/response-schemas.json. Admins approve, distribute
 * and publish — they never grade and never create assignments.
 */
import { api, apiBlob, saveFile, type QueryValue } from "./client";
import type { DateOfBirthHistoryEntry } from "../accounts/date-of-birth-correction";
import type { OlympiadSubject } from "./teacher-registration";
import type {
  AccountStateUser,
  AdminDashboard,
  AdminDivision,
  AdminSubmission,
  AdminUser,
  AssignmentReportRow,
  AssignmentStatus,
  MentorAssignment,
  AuditCategory,
  AuditLogEntry,
  Course,
  CourseParticipationRow,
  DistributionBatch,
  DistributionResult,
  DistributionStrategy,
  GradeLevel,
  HiddenComment,
  MentorReportRow,
  MentorRequest,
  MentorRequestApproval,
  MentorRequestStatus,
  MentorScope,
  ModerationAction,
  ModerationReport,
  ModerationReportDetail,
  Page,
  PlatformSetting,
  ReportFilters,
  ReportReason,
  ReportStatus,
  ReportsOverview,
  ResultHistory,
  ResultRelease,
  ResultsPublicationRow,
  ReviewsReport,
  ReportUserStatus,
  Role,
  SchoolDetail,
  SchoolRef,
  SchoolSummary,
  SettingValue,
  SignInBlock,
  StudentReportRow,
  SubmissionStatus,
  UserImportResult,
  AccountState,
} from "./types";

type Query = Record<string, QueryValue>;

/** Download an authenticated CSV export and save it. */
export async function downloadCsv(path: string, query: Query = {}, fallbackName = "export.csv"): Promise<void> {
  saveFile(await apiBlob(path, { query }, fallbackName));
}

// ─── Dashboard & overview ───────────────────────────────────────────────────

export const adminDashboardApi = {
  dashboard: (filters: ReportFilters = {}) => api<AdminDashboard>("/admin/dashboard", { query: { ...filters } }),
  overview: () => api<ReportsOverview>("/admin/reports/overview"),
};

// ─── Audit log ──────────────────────────────────────────────────────────────

export interface AuditFilters {
  category?: AuditCategory;
  /** Action name contains (case-insensitive). */
  action?: string;
  actorId?: string;
  actorRole?: Role;
  entity?: string;
  entityId?: string;
  from?: string;
  to?: string;
  page?: number;
  limit?: number;
  [key: string]: QueryValue;
}

export const auditApi = {
  list: (filters: AuditFilters = {}) => api<Page<AuditLogEntry>>("/admin/audit-logs", { query: filters }),
  get: (id: string) => api<AuditLogEntry>(`/admin/audit-logs/${id}`),
  actions: () => api<{ action: string; category: AuditCategory; count: number }[]>("/admin/audit-logs/actions"),
  exportCsv: (filters: AuditFilters = {}) => {
    const { page: _p, limit: _l, ...rest } = filters;
    void _p;
    void _l;
    return downloadCsv("/admin/audit-logs/export.csv", rest, "audit-log.csv");
  },
};

// ─── Users ──────────────────────────────────────────────────────────────────

export interface UserFilters {
  role?: Role;
  divisionId?: string;
  gradeLevel?: GradeLevel;
  schoolId?: string;
  isActive?: boolean;
  isApproved?: boolean;
  isActivated?: boolean;
  /** ARCHIVED: the archived accounts (owner 2026-12-23: they show nowhere else). */
  accountStatus?: "ACTIVE" | "DEACTIVATED" | "SUSPENDED" | "ARCHIVED";
  search?: string;
  /** Teachers, Coaches and Head Coaches by banking status (capability bankingDetails). Never used for bulk actions. */
  banking?: "COMPLETE" | "INCOMPLETE" | "PARTIAL" | "NOT_STARTED" | "NEEDS_CORRECTION";
  page?: number;
  limit?: number;
  [key: string]: QueryValue;
}

/** Shared by create, invite and edit (backend CreateUserDto / InviteUserDto / UpdateUserDto). */
export const USER_RULES = {
  name: { min: 1, max: 100 },
  username: { min: 3, max: 30, pattern: /^[a-z0-9._-]+$/ },
  homeLocation: { min: 2, max: 200 },
  school: { min: 2, max: 200 },
  importMaxBytes: 1024 * 1024,
  importMaxRows: 1000,
};

export interface CreateUserInput {
  firstName: string;
  lastName: string;
  username: string;
  email: string;
  password: string;
  role: Role;
  gradeLevel?: GradeLevel;
  schoolId?: string;
  homeLocation?: string;
}

export interface InviteUserInput {
  firstName: string;
  lastName: string;
  email: string;
  username?: string;
  role: Role;
  gradeLevel?: GradeLevel;
  schoolId?: string;
  schoolName?: string;
  schoolLocation?: string;
  homeLocation?: string;
}

/**
 * `PATCH /admin/users/:id`: only the changed fields. `schoolId: null` removes the school (new
 * backends). `currentPassword` is the editor's own password, required by the backend for a
 * role change to or from ADMIN / SUPER_ADMIN (403 STEP_UP_REQUIRED otherwise).
 */
export type UpdateUserInput = Partial<Omit<CreateUserInput, "password" | "schoolId">> & {
  schoolId?: string | null;
  currentPassword?: string;
  /** A Coach's subjects (capability coachOlympiadInterests; Coach accounts only, at least one). */
  olympiadInterests?: OlympiadSubject[];
  /** Another Olympiad named in words ("Other"; capability olympiadInterestOther). */
  olympiadInterestOther?: string | null;
  /** homeLocationRules: the home country; with "RW" the province, district and sector (none otherwise). */
  homeCountry?: string;
  homeProvince?: string;
  homeDistrict?: string;
  homeSector?: string;
  /** genderStep: correct the account's gender. */
  gender?: "FEMALE" | "MALE";
};

/** Drop empty strings so optional fields are omitted, not sent as "". */
function compact<T extends object>(input: T): Partial<T> {
  return Object.fromEntries(Object.entries(input).filter(([, v]) => v !== undefined && v !== "")) as Partial<T>;
}

export const usersApi = {
  list: (filters: UserFilters = {}) => api<Page<AdminUser>>("/admin/users", { query: filters }),
  get: (id: string) => api<AdminUser>(`/admin/users/${id}`),
  /** Active immediately with the given password. */
  create: (input: CreateUserInput) => api<AdminUser>("/admin/users", { method: "POST", body: compact(input) }),
  /** No password; an activation link is e-mailed (valid 7 days). */
  invite: (input: InviteUserInput) =>
    api<{ user: AdminUser; invitation: { purpose: string; expiresAt: string } }>("/admin/users/invite", { method: "POST", body: compact(input) }),
  importCsv: (file: File, dryRun: boolean) => {
    const form = new FormData();
    form.append("file", file);
    return api<UserImportResult>("/admin/users/import", { method: "POST", body: form, query: { dryRun } });
  },
  update: (id: string, input: UpdateUserInput) => api<AdminUser>(`/admin/users/${id}`, { method: "PATCH", body: input }),
  /** isActive=false suspends (all sessions end); isApproved approves a pending account. */
  setStatus: (id: string, status: { isActive?: boolean; isApproved?: boolean }) =>
    api<AdminUser>(`/admin/users/${id}/status`, { method: "PATCH", body: status }),
  resendInvitation: (id: string) => api<{ purpose: string; expiresAt: string }>(`/admin/users/${id}/resend-invitation`, { method: "POST" }),
  sendPasswordReset: (id: string) => api<{ message: string }>(`/admin/users/${id}/send-password-reset`, { method: "POST" }),
  /**
   * Activate now (capability adminActivateNow): an account awaiting setup whose person chose a password is activated, so
   * they sign in without confirming their e-mail. 409 ALREADY_ACTIVATED / NO_PASSWORD_YET / ACCOUNT_NOT_ACTIVE in plain words.
   */
  activateNow: (id: string) =>
    api<{ user: AccountStateUser; stillBlockedBy: SignInBlock[]; message: string }>(`/admin/users/${encodeURIComponent(id)}/activate-now`, { method: "POST" }),
  /** Only accounts without academic history (409 USER_HAS_HISTORY otherwise). Backends with accountStates refuse it: archive instead. */
  remove: (id: string) => api<{ message: string }>(`/admin/users/${id}`, { method: "DELETE" }),
  /**
   * Change the account state (capability accountStates), with a reason (3–500 characters; required to deactivate,
   * suspend, archive, and to restore an archived account, which also needs confirm: true). The account's sessions end
   * when it leaves ACTIVE. `stillBlockedBy`: anything else that still stops it signing in after a restore.
   */
  changeStatus: (id: string, body: { toStatus: AccountState; reason?: string; confirm?: boolean }) =>
    api<{ user: AccountStateUser; change: unknown; stillBlockedBy?: SignInBlock[] }>(`/admin/users/${id}/status-changes`, { method: "POST", body }),
  /**
   * Correct a student's date of birth (capability dateOfBirthCorrection): "YYYY-MM-DD" and a reason (5–500 characters).
   * 400 VALIDATION_FAILED / NOT_A_STUDENT, 409 DATE_OF_BIRTH_UNCHANGED.
   */
  correctDateOfBirth: (id: string, body: { dateOfBirth: string; reason: string }) =>
    api<AdminUser>(`/admin/users/${id}/date-of-birth`, { method: "PUT", body }),
  /** Corrections and the first-sign-in entry, newest first. */
  dateOfBirthHistory: (id: string) => api<DateOfBirthHistoryEntry[]>(`/admin/users/${id}/date-of-birth-history`),
};

// ─── Divisions & schools (lookups) ──────────────────────────────────────────

export const divisionsApi = {
  list: () => api<AdminDivision[]>("/admin/divisions"),
  /** Public (every signed-in screen): every division, in display order, with its suggested grades. */
  publicList: () => api<AdminDivision[]>("/divisions"),
  update: (id: string, input: DivisionInput) =>
    api<AdminDivision>(`/admin/divisions/${id}`, { method: "PATCH", body: input }),
  /** Capability adminDivisions: a new division (its code is permanent). */
  create: (input: DivisionInput & { code: string; name: string }) => api<AdminDivision>("/admin/divisions", { method: "POST", body: input }),
  /** Capability adminDivisions: the courses and whether this division offers them. */
  courses: (id: string) => api<DivisionCourse[]>(`/admin/divisions/${id}/courses`),
  /** Capability adminDivisions: exactly these courses are offered in this division. */
  setCourses: (id: string, courseIds: string[]) => api<DivisionCourse[]>(`/admin/divisions/${id}/courses`, { method: "PUT", body: { courseIds } }),
};

/** Fields an Administrator edits on a division (adminDivisions: suggested grades and order). */
export interface DivisionInput {
  name?: string;
  description?: string;
  isActive?: boolean;
  suggestedGrades?: GradeLevel[];
  sortOrder?: number;
}

export interface DivisionCourse {
  id: string;
  code: string;
  title: string;
  status: string;
  discipline: { id: string; code: string; name: string };
  offered: boolean;
}

/** One course x division pair of a bulk coach assignment, as previewed or applied. */
export interface BulkAssignmentPair {
  course: { id: string; code: string; title: string };
  division: { id: string; code: string; name: string };
  state: "NEW" | "REACTIVATE" | "ALREADY_ASSIGNED";
}

export interface BulkAssignmentResult {
  mentor: { id: string; firstName: string; lastName: string };
  scope: "ALL" | "DIVISION" | "PAIRS";
  pairs: BulkAssignmentPair[];
  notOffered: Array<{ courseId: string; divisionId: string }>;
  counts: { total: number; new: number; reactivate: number; alreadyAssigned: number; notOffered: number };
  applied: boolean;
}

export interface BulkAssignmentInput {
  mentorId: string;
  scope: "ALL" | "DIVISION" | "PAIRS";
  divisionId?: string;
  pairs?: Array<{ courseId: string; divisionId: string }>;
  dryRun?: boolean;
}

export const schoolsApi = {
  list: (params: { search?: string; page?: number; limit?: number } = {}) => api<Page<SchoolSummary>>("/schools", { query: params }),
  get: (id: string, params: { page?: number; limit?: number } = {}) => api<SchoolDetail>(`/schools/${id}`, { query: params }),
  /** Public lookup (2–100 characters). */
  search: (q: string) => api<SchoolRef[]>("/schools/search", { query: { q } }),
};

// ─── Mentors ────────────────────────────────────────────────────────────────

export interface UserReportFilters extends ReportFilters {
  status?: ReportUserStatus;
  /** Name, username or e-mail contains. */
  q?: string;
  page?: number;
  limit?: number;
  [key: string]: QueryValue;
}

export const mentorsApi = {
  report: (filters: UserReportFilters = {}) =>
    api<Page<MentorReportRow> & { filters: unknown }>("/admin/reports/mentors", { query: filters }),
  scopes: (filters: { mentorId?: string; courseId?: string; divisionId?: string; isActive?: boolean; page?: number; limit?: number } = {}) =>
    api<Page<MentorScope>>("/admin/mentor-assignments", { query: filters }),
  /** Grant course × division access (re-activates an earlier one). */
  addScope: (input: { mentorId: string; courseId: string; divisionId: string }) =>
    api<MentorScope>("/admin/mentor-assignments", { method: "POST", body: input }),
  /** Deactivate; reports open reviews that should be reassigned. */
  removeScope: (id: string) => api<MentorScope & { openReviewsToReassign: number }>(`/admin/mentor-assignments/${id}`, { method: "DELETE" }),
  /** Capability adminDivisions: many course x division pairs at once (ALL / DIVISION / PAIRS); dryRun previews. */
  bulkAssign: (input: BulkAssignmentInput) => api<BulkAssignmentResult>("/admin/mentor-assignments/bulk", { method: "POST", body: input }),
};

export const mentorRequestsApi = {
  list: (params: { status?: MentorRequestStatus; page?: number; limit?: number } = {}) =>
    api<Page<MentorRequest>>("/mentor-requests", { query: params }),
  /** Creates the mentor account (activation e-mail when verification is on). */
  approve: (id: string, body?: { approvePicture?: boolean }) =>
    api<MentorRequestApproval>(`/mentor-requests/${id}/approve`, { method: "PATCH", ...(body && { body }) }),
  /** The application's picture (applicationPictureReview), fetched with the session; 404 when there is none. */
  avatar: (id: string) => apiBlob(`/mentor-requests/${id}/avatar`, {}, "picture"),
  /** `reason` (backends with applicationDetails) is e-mailed to the applicant; older backends take no body. */
  reject: (id: string, reason?: string) =>
    api<{ id: string; status: MentorRequestStatus }>(`/mentor-requests/${id}/reject`, { method: "PATCH", ...(reason && { body: { reason } }) }),
};

// ─── Students ───────────────────────────────────────────────────────────────

export const studentsApi = {
  report: (filters: UserReportFilters = {}) =>
    api<Page<StudentReportRow> & { filters: unknown }>("/admin/reports/students", { query: filters }),
  exportCsv: (filters: UserReportFilters = {}) => {
    const { page: _p, limit: _l, ...rest } = filters;
    void _p;
    void _l;
    return downloadCsv("/admin/reports/students.csv", rest, "students.csv");
  },
};

// ─── Courses ────────────────────────────────────────────────────────────────

export const COURSE_RULES = { title: { min: 3, max: 200 }, description: { min: 10, max: 2000 }, sortOrder: { min: 0, max: 1000 } };
export const DIVISION_RULES = { name: { min: 2, max: 100 }, description: { max: 1000 } };

export const coursesAdminApi = {
  update: (id: string, input: { title?: string; description?: string; sortOrder?: number; discussionsEnabled?: boolean }) =>
    api<Course>(`/admin/courses/${id}`, { method: "PATCH", body: input }),
  /** publish: DRAFT/ARCHIVED → PUBLISHED; unpublish hides all content from students; archive keeps history. */
  setState: (id: string, action: "publish" | "unpublish" | "archive") => api<Course>(`/admin/courses/${id}/${action}`, { method: "PATCH" }),
  participation: (filters: ReportFilters = {}) =>
    api<{ rows: CourseParticipationRow[]; filters: unknown }>("/admin/reports/course-participation", { query: { ...filters } }),
  /** Every active mentor scope (all pages). */
  allActiveScopes: async () => {
    const first = await mentorsApi.scopes({ isActive: true, limit: 100, page: 1 });
    const rest = await Promise.all(
      Array.from({ length: Math.max(0, first.meta.totalPages - 1) }, (_, i) => mentorsApi.scopes({ isActive: true, limit: 100, page: i + 2 })),
    );
    return [first, ...rest].flatMap((p) => p.data);
  },
};

// ─── Assignments (approval and life cycle) ──────────────────────────────────

export const ASSIGNMENT_ADMIN_RULES = { rejectionNote: { min: 5, max: 1000 }, note: { min: 1, max: 1000 } };

export interface AdminAssignmentFilters {
  status?: AssignmentStatus;
  courseId?: string;
  divisionId?: string;
  q?: string;
  page?: number;
  limit?: number;
  [key: string]: QueryValue;
}

/** Administrator corrections of an assignment (owner 2026-11-29): the server's preview. */
export interface AssignmentCorrectionPreview {
  changes: Array<{ field: string; label: string; before: unknown; after: unknown }>;
  status: string;
  submissions: number;
  marked: number;
  resultsPublished: boolean;
  significant: boolean;
  reasonRequired: boolean;
  rescale: null | { from: number; to: number; marks: number; sample: Array<{ before: number; after: number }> };
  effects: string[];
}

export const assignmentsAdminApi = {
  /** What a correction would change and affect (Administrators; nothing is written). */
  previewCorrection: (id: string, body: Record<string, unknown>) =>
    api<AssignmentCorrectionPreview>(`/assignments/${encodeURIComponent(id)}/corrections/preview`, { method: "POST", body }),
  /** Apply a correction (Administrators). After submissions: a reason and confirm: true. */
  correct: (id: string, body: Record<string, unknown>) =>
    api<MentorAssignment>(`/assignments/${encodeURIComponent(id)}/corrections`, { method: "POST", body }),
  /** Admins see every assignment, in every state. */
  list: (filters: AdminAssignmentFilters = {}) => api<Page<MentorAssignment>>("/assignments", { query: filters }),
  report: (filters: ReportFilters & { status?: AssignmentStatus; page?: number; limit?: number } = {}) =>
    api<Page<AssignmentReportRow> & { summary: unknown }>("/admin/reports/assignments", { query: { ...filters } }),
  /** PENDING_APPROVAL → PUBLISHED (deadline must be in the future); students are notified. */
  publish: (id: string) => api<MentorAssignment>(`/assignments/${id}/publish`, { method: "PATCH" }),
  /** PENDING_APPROVAL → REJECTED: back to the mentor with a note. */
  reject: (id: string, rejectionNote: string) => api<MentorAssignment>(`/assignments/${id}/reject`, { method: "PATCH", body: { rejectionNote } }),
  /** PUBLISHED with no submissions → DRAFT. */
  unpublish: (id: string) => api<MentorAssignment>(`/assignments/${id}/unpublish`, { method: "PATCH" }),
  /** PUBLISHED → CLOSED: no more submissions. */
  close: (id: string, note?: string) => api<MentorAssignment>(`/assignments/${id}/close`, { method: "PATCH", body: note ? { note } : {} }),
  /** CLOSED → PUBLISHED; a new future deadline is needed when the old one passed (and late work is not accepted). */
  reopen: (id: string, input: { note?: string; deadline?: string }) =>
    api<MentorAssignment>(`/assignments/${id}/reopen`, { method: "PATCH", body: Object.fromEntries(Object.entries(input).filter(([, v]) => v)) }),
  /** Any state → ARCHIVED (read-only afterwards). */
  archive: (id: string) => api<MentorAssignment>(`/assignments/${id}/archive`, { method: "PATCH" }),
};

// ─── Submissions & distribution ─────────────────────────────────────────────

export interface AdminSubmissionFilters {
  assignmentId?: string;
  courseId?: string;
  divisionId?: string;
  mentorId?: string;
  studentId?: string;
  status?: SubmissionStatus;
  page?: number;
  limit?: number;
  [key: string]: QueryValue;
}

/** Submission states from which a submission can be moved to another mentor. */
export const REASSIGNABLE: SubmissionStatus[] = ["ASSIGNED", "IN_REVIEW", "MARKED", "REJECTED"];

export const REVIEW_ADMIN_RULES = { coordinationNote: { min: 2, max: 2000 }, rejectionReason: { min: 5, max: 2000 }, reopenNote: { min: 5, max: 2000 } };

export const submissionsAdminApi = {
  list: (filters: AdminSubmissionFilters = {}) => api<Page<AdminSubmission>>("/submissions", { query: filters }),
  get: (id: string) => api<AdminSubmission>(`/submissions/${id}`),
  /** Every SUBMITTED submission of the assignment → eligible mentors of its course × division. */
  distribute: (assignmentId: string, input: { strategy?: DistributionStrategy; mentorIds?: string[] } = {}) =>
    api<DistributionResult>(`/assignments/${assignmentId}/distribute`, { method: "POST", body: input }),
  batches: (assignmentId: string) => api<DistributionBatch[]>(`/assignments/${assignmentId}/distribution-batches`),
  /** SUBMITTED → ASSIGNED to one mentor. */
  assign: (id: string, mentorId: string) => api<AdminSubmission>(`/submissions/${id}/assign`, { method: "PATCH", body: { mentorId } }),
  /** Open review → another mentor (a new review cycle starts). */
  reassign: (id: string, mentorId: string) => api<AdminSubmission>(`/submissions/${id}/reassign`, { method: "PATCH", body: { mentorId } }),
  /** SUBMITTED_TO_ADMIN → APPROVED. The coordination note is internal (never shown to students). */
  approve: (id: string, coordinationNote?: string) =>
    api<AdminSubmission>(`/submissions/${id}/approve`, { method: "PATCH", body: coordinationNote ? { coordinationNote } : {} }),
  /** SUBMITTED_TO_ADMIN / APPROVED → back to the mentor (SENT_BACK) with a reason. */
  sendBack: (id: string, rejectionReason: string) => api<AdminSubmission>(`/submissions/${id}/reject`, { method: "PATCH", body: { rejectionReason } }),
  /** APPROVED → PUBLISHED: the student sees the result; points are recomputed. */
  publish: (id: string) => api<AdminSubmission>(`/submissions/${id}/publish`, { method: "PATCH" }),
  /** PUBLISHED → withdrawn from the student and back to the mentor (admins never edit scores). */
  reopen: (id: string, reopenNote: string) => api<AdminSubmission>(`/submissions/${id}/reopen`, { method: "PATCH", body: { reopenNote } }),
  resultHistory: (id: string) => api<ResultHistory>(`/submissions/${id}/result-history`),
};

export const resultsAdminApi = {
  report: (filters: ReportFilters & { page?: number; limit?: number } = {}) =>
    api<Page<ResultsPublicationRow> & { summary: { resultsPublished: number; awaitingPublication: number; releases: number; averagePublishedScore: number | null } }>(
      "/admin/reports/results-publication",
      { query: { ...filters } },
    ),
  /** Publish every APPROVED result of the assignment in one release. */
  publishAll: (assignmentId: string, note?: string) =>
    api<{ published: number; releaseId: string | null; notYetPublished: Partial<Record<SubmissionStatus, number>> }>(`/assignments/${assignmentId}/results/publish`, {
      method: "POST",
      body: note ? { note } : {},
    }),
  releases: (assignmentId: string) => api<ResultRelease[]>(`/assignments/${assignmentId}/result-releases`),
};

// ─── Reports ────────────────────────────────────────────────────────────────

/** CSV exports (each download is recorded in the audit log by the backend). */
export const REPORT_EXPORTS = [
  { key: "students", label: "Students", path: "/admin/reports/students.csv" },
  { key: "mentors", label: "Coaches", path: "/admin/reports/mentors.csv" },
  { key: "enrollment", label: "Enrolment (read-only)", path: "/admin/reports/enrollment.csv" },
  { key: "course-participation", label: "Course participation", path: "/admin/reports/course-participation.csv" },
  { key: "assignments", label: "Assignments", path: "/admin/reports/assignments.csv" },
  { key: "reviews", label: "Reviews", path: "/admin/reports/reviews.csv" },
  { key: "results-publication", label: "Results publication", path: "/admin/reports/results-publication.csv" },
  { key: "results", label: "Results (one row per submission)", path: "/admin/reports/results.csv" },
  { key: "mentor-activity", label: "Coach activity", path: "/admin/reports/mentor-activity.csv" },
  { key: "mentor-workload", label: "Coach workload", path: "/admin/reports/mentor-workload.csv", noFilters: true },
] as const;

export const reportsApi = {
  reviews: (filters: ReportFilters = {}) => api<ReviewsReport>("/admin/reports/reviews", { query: { ...filters } }),
  /** Student progress needs a division. */
  studentProgressCsv: (divisionId: string) => downloadCsv("/admin/reports/student-progress.csv", { divisionId }, "student-progress.csv"),
};

// ─── Moderation ─────────────────────────────────────────────────────────────

export const MODERATION_RULES = { note: { min: 1, max: 1000 } };
export type ThreadOp = "lock" | "unlock" | "hide" | "restore" | "archive" | "pin" | "unpin";
export type ResolveAction = "HIDE" | "DELETE" | "LOCK" | "NONE";

export const moderationApi = {
  reports: (params: { status?: ReportStatus; reason?: ReportReason; targetType?: "THREAD" | "COMMENT"; page?: number; limit?: number } = {}) =>
    api<Page<ModerationReport>>("/admin/moderation/reports", { query: params }),
  report: (id: string) => api<ModerationReportDetail>(`/admin/moderation/reports/${id}`),
  /** HIDE / DELETE the reported content, LOCK the thread, or NONE (dismiss). */
  resolve: (id: string, action: ResolveAction, note?: string) =>
    api<unknown>(`/admin/moderation/reports/${id}/resolve`, { method: "POST", body: note ? { action, note } : { action } }),
  actions: (params: { page?: number; limit?: number } = {}) => api<Page<ModerationAction>>("/admin/moderation/actions", { query: params }),
  hiddenComments: (params: { page?: number; limit?: number } = {}) => api<Page<HiddenComment>>("/admin/comments/hidden", { query: params }),
  comment: (id: string, op: "hide" | "restore", reason?: string) =>
    api<unknown>(`/comments/${id}/${op}`, { method: "PATCH", body: reason ? { reason } : {} }),
  thread: (id: string, op: ThreadOp, reason?: string) => api<unknown>(`/threads/${id}/${op}`, { method: "PATCH", body: reason ? { reason } : {} }),
};

// ─── Contact messages (public contact form) ─────────────────────────────────

export type ContactMessageStatus = "NEW" | "HANDLED";
export interface ContactMessage {
  id: string;
  fullName: string;
  email: string;
  /** E.164 (owner 2026-12-25); null on messages sent before the contact form asked for it. */
  whatsapp?: string | null;
  subject: string;
  message: string;
  status: ContactMessageStatus;
  /** QUEUED: an e-mail to the support address was queued; NOT_CONFIGURED: no support e-mail was set. */
  notification: "QUEUED" | "NOT_CONFIGURED";
  handledAt: string | null;
  handledById: string | null;
  createdAt: string;
}

export const contactMessagesApi = {
  list: (params: { status?: ContactMessageStatus; page?: number; limit?: number } = {}) =>
    api<Page<ContactMessage> & { newCount: number }>("/admin/contact-messages", { query: params }),
  setStatus: (id: string, status: ContactMessageStatus) => api<ContactMessage>(`/admin/contact-messages/${id}`, { method: "PATCH", body: { status } }),
};

// ─── Platform settings ──────────────────────────────────────────────────────

export const settingsApi = {
  list: () => api<PlatformSetting[]>("/admin/settings"),
  /** `{ key: value, … }`; every change is audited. */
  update: (changes: Record<string, SettingValue>) => api<PlatformSetting[]>("/admin/settings", { method: "PATCH", body: changes }),
  /** Maintenance: recompute every student's points from published results. */
  recomputeLeaderboard: () => api<{ recomputed: number }>("/admin/leaderboard/recompute", { method: "POST" }),
};
