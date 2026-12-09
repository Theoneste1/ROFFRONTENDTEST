/**
 * Competitions (capability `competitions`, contract v1 2026-12-08 with the owner's amendments A–F).
 *
 * Public (no sign-in): the current edition, the bank list, the registration check and the registration itself.
 * Administration: editions, registrations (list, stats, detail, status, corrections, link a school, export) and the
 * competition resources (manage). Viewers: published resources and their files.
 */
import { api, apiBlob, type DownloadedFile } from "./client";
import type { Page } from "./types";

// ─── Enums ──────────────────────────────────────────────────────────────────

export type CompetitionEditionStatus = "DRAFT" | "OPEN" | "CLOSED" | "ARCHIVED";
export type RegistrationState = "OPEN" | "NOT_YET_OPEN" | "CLOSED";
export type CompetitionRegistrationStatus = "SUBMITTED" | "UNDER_REVIEW" | "NEEDS_CORRECTION" | "APPROVED" | "REJECTED" | "WITHDRAWN";
export type CompetitionContactRole = "TEACHER" | "HEAD_TEACHER" | "DEPUTY_HEAD_TEACHER" | "DIRECTOR_OF_STUDIES" | "OTHER";
export type CompetitionSchoolType = "PUBLIC" | "GOVERNMENT_AIDED" | "PRIVATE";
export type CompetitionCategory = "PRIMARY" | "JUNIOR" | "SENIOR";
export type CompetitionSubject = "MATHEMATICS" | "PHYSICS" | "COMPUTING";
export type CompetitionResourceType = "MODEL_QUESTIONS" | "PAST_PAPER" | "OTHER";
export type CompetitionResourceStatus = "DRAFT" | "PUBLISHED" | "ARCHIVED";
/** Owner 2026-12-09: the language of a competition resource (absent on older backends: English). */
export type CompetitionResourceLanguage = "ENGLISH" | "KINYARWANDA";
export type CoordinatorAccountState = "LINKED_TO_SCHOOL" | "TEACHER_NOT_LINKED" | "OTHER_ROLE" | "NO_ACCOUNT";

export type RegistrationFlag = "SCHOOL_NOT_LISTED" | "LEVEL_MISMATCH" | "SAME_PERSON_CONTACTS";

// ─── Public ─────────────────────────────────────────────────────────────────

export interface CurrentEdition {
  id: string;
  year: number;
  name: string;
  status: CompetitionEditionStatus;
  registrationOpensAt: string;
  registrationClosesAt: string;
  registrationState: RegistrationState;
  message: string | null;
}

export interface CompetitionBank {
  name: string;
  minDigits: number | null;
  maxDigits: number | null;
  instruction: string;
}

/** GET /competitions/registrations/check (amendment A: status and date only — never the reference or personal data). */
export interface RegistrationCheck {
  edition: { id: string; year: number; name: string } | null;
  school: { id: string | null; name: string; code: string | null; district: string | null } | null;
  registered: boolean;
  registration: { status: CompetitionRegistrationStatus; submittedAt: string } | null;
}

/** A directory school's facts (levels and ownership), from the search row or GET /competitions/schools/:id/facts. */
export interface SchoolFacts {
  id: string;
  name: string;
  code: string | null;
  province: string | null;
  district: string | null;
  sector: string | null;
  ownership: CompetitionSchoolType | null;
  /** Education level codes (PPR, PR, OL, AL, PE) — strings or { code } objects; empty or absent when unknown. */
  levels: Array<string | { code: string }> | null;
  /** The school's primary teacher in the LMS, MASKED (owner 2026-12-08), or null; absent on older backends. */
  primaryTeacher?: PrimaryTeacherHint | null;
}

/** A masked summary of a school's primary teacher: the full details stay on the server. */
export interface PrimaryTeacherHint {
  name: string;
  email: string;
  phone: string | null;
  hasPhone: boolean;
}

export interface PersonInput {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
}

export interface BankInput {
  bankName: string;
  accountNumber: string;
}

export interface StudentCounts {
  primaryP5P6: number;
  juniorS1S3: number;
  seniorS4S5: number;
}

export interface NotListedSchoolInput {
  name: string;
  code: string;
  province: string;
  district: string;
  sector: string;
  cell?: string;
}

export interface RegistrationInput {
  editionId: string;
  contact: PersonInput & { role: CompetitionContactRole; roleOther?: string };
  school: { schoolId: string } | { notListed: NotListedSchoolInput };
  schoolType: CompetitionSchoolType;
  headTeacher: PersonInput;
  /** Typed details, or "Use our records": the chosen school's primary teacher, filled by the server. */
  coordinator: (PersonInput & { testDeliveryEmail: string }) | { useSchoolRecord: true; phone?: string; testDeliveryEmail?: string };
  schoolBank?: BankInput;
  coordinatorBank?: BankInput;
  studentCounts: StudentCounts;
  comments?: string;
  additionalInfo?: string;
}

export interface RegistrationReceipt {
  registration: { id: string; reference: string; status: CompetitionRegistrationStatus; schoolName: string; editionName: string; submittedAt: string };
  replayed: boolean;
}

/** One row of the public list of registered schools: school facts only, never people, numbers or bank data. */
export interface RegisteredSchool {
  schoolName: string;
  schoolCode: string | null;
  province: string;
  district: string;
  sector: string;
  status: CompetitionRegistrationStatus;
  submittedAt: string;
}
export interface RegisteredSchoolsPage {
  edition: { id: string; year: number; name: string } | null;
  data: RegisteredSchool[];
  meta: { total: number; page: number; limit: number; totalPages: number };
}

export const competitionsPublicApi = {
  currentEdition: () => api<{ edition: CurrentEdition | null }>("/competitions/editions/current", { auth: false }),
  banks: () => api<{ banks: CompetitionBank[] }>("/competitions/banks", { auth: false }),
  check: (params: { schoolId?: string; schoolCode?: string; editionId?: string }) =>
    api<RegistrationCheck>("/competitions/registrations/check", { query: params, auth: false }),
  /** The public list of registered schools (school facts only). */
  registeredSchools: (params: { q?: string; district?: string; editionId?: string; page?: number; limit?: number }) =>
    api<RegisteredSchoolsPage>("/competitions/registrations/registered-schools", { query: params, auth: false }),
  schoolFacts: (id: string) => api<SchoolFacts>(`/competitions/schools/${encodeURIComponent(id)}/facts`, { auth: false }),
  register: (input: RegistrationInput, idempotencyKey: string) =>
    api<RegistrationReceipt>("/competitions/registrations", {
      method: "POST",
      body: input,
      auth: false,
      headers: { "Idempotency-Key": idempotencyKey },
    }),
};

// ─── Administration: editions and registrations ─────────────────────────────

export interface Edition {
  id: string;
  year: number;
  name: string;
  status: CompetitionEditionStatus;
  registrationOpensAt: string;
  registrationClosesAt: string;
  closedMessage: string | null;
  /** Owner 2026-12-08: the competition day (the confirmation e-mail gives it; tests are e-mailed 2 days before). */
  competitionDate?: string | null;
  /** Owner 2026-12-08: information for registered schools, in the confirmation e-mail. */
  schoolInformation?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface EditionInput {
  year: number;
  name: string;
  status: CompetitionEditionStatus;
  registrationOpensAt: string;
  registrationClosesAt: string;
  closedMessage?: string | null;
  competitionDate?: string | null;
  schoolInformation?: string | null;
}

export interface EditionRef {
  id: string;
  year: number;
  name: string;
}

export interface RegistrationRow {
  id: string;
  reference: string;
  status: CompetitionRegistrationStatus;
  edition: EditionRef;
  school: { id: string | null; name: string; code: string | null; province: string | null; district: string | null; sector: string | null };
  notListed: boolean;
  schoolType: CompetitionSchoolType;
  contactName: string;
  coordinatorName: string;
  studentCounts: StudentCounts;
  totalStudents: number;
  flags: RegistrationFlag[];
  submittedAt: string;
  updatedAt: string;
}

export interface RegistrationFilters {
  editionId?: string;
  q?: string;
  status?: string;
  province?: string;
  district?: string;
  schoolType?: string;
  flag?: string;
  page?: number;
  limit?: number;
  sort?: "submittedAt" | "schoolName" | "reference" | "total";
  order?: "asc" | "desc";
}

export interface RegistrationStats {
  total: number;
  byStatus: Partial<Record<CompetitionRegistrationStatus, number>>;
  byProvince: { province: string; count: number; students: number }[];
  byDistrict: { district: string; count: number; students: number }[];
  bySchoolType: Partial<Record<CompetitionSchoolType, number>>;
  students: StudentCounts & { total: number };
  notListed: number;
  levelMismatch: number;
}

export interface HistoryEntry {
  fromStatus: CompetitionRegistrationStatus | null;
  toStatus: CompetitionRegistrationStatus;
  reason: string | null;
  changedBy: { id: string; name: string } | null;
  at: string;
}

/** GET /admin/competitions/registrations/:id: the row plus the whole submission (masked for view-only holders). */
export interface RegistrationDetail extends RegistrationRow {
  school: RegistrationRow["school"] & { cell?: string | null };
  /** The values proposed for a not-listed school (kept after it is linked to a directory school). */
  proposedSchool?: (NotListedSchoolInput & { cell?: string | null }) | null;
  contact: PersonInput & { role: CompetitionContactRole; roleOther?: string | null };
  headTeacher: PersonInput;
  /** fromLmsAccount: filled from the school's primary teacher's LMS account ("Use our records"). */
  /** lmsAccount (owner 2026-12-08): the coordinator in the LMS — a Teacher of this school, a Teacher elsewhere, another role, none. */
  coordinator: PersonInput & { testDeliveryEmail: string; fromLmsAccount?: boolean; lmsAccount?: CoordinatorAccountState };
  schoolBank: BankInput | null;
  coordinatorBank: BankInput | null;
  comments: string | null;
  additionalInfo: string | null;
  history: HistoryEntry[];
  /** True when contacts and bank numbers are masked (competitions.registrations.view only). */
  masked?: boolean;
}

export type RegistrationCorrection = Partial<Omit<RegistrationInput, "editionId" | "school">> & { reason: string };

const exportQuery = (filters: RegistrationFilters, format: "csv" | "xlsx") => {
  const { page: _page, limit: _limit, ...rest } = filters;
  void _page;
  void _limit;
  return { ...rest, format };
};

export const competitionsAdminApi = {
  editions: () => api<Edition[] | { editions: Edition[] } | { data: Edition[] }>("/admin/competitions/editions").then(unwrapList),
  createEdition: (input: EditionInput) => api<Edition>("/admin/competitions/editions", { method: "POST", body: input }),
  updateEdition: (id: string, input: Partial<EditionInput>) => api<Edition>(`/admin/competitions/editions/${id}`, { method: "PATCH", body: input }),
  registrations: (filters: RegistrationFilters) => api<Page<RegistrationRow>>("/admin/competitions/registrations", { query: { ...filters } }),
  stats: (editionId?: string) => api<RegistrationStats>("/admin/competitions/registrations/stats", { query: { editionId } }),
  registration: (id: string) => api<RegistrationDetail>(`/admin/competitions/registrations/${id}`),
  changeStatus: (id: string, toStatus: CompetitionRegistrationStatus, reason?: string) =>
    api<RegistrationDetail>(`/admin/competitions/registrations/${id}/status`, { method: "POST", body: { toStatus, ...(reason ? { reason } : {}) } }),
  correct: (id: string, body: RegistrationCorrection) => api<RegistrationDetail>(`/admin/competitions/registrations/${id}`, { method: "PATCH", body }),
  linkSchool: (id: string, schoolId: string) => api<RegistrationDetail>(`/admin/competitions/registrations/${id}/link-school`, { method: "POST", body: { schoolId } }),
  /** Owner 2026-12-09: delete a registration for good (reason 3–500) so the school can register again. */
  remove: (id: string, reason: string) => api<{ removed: boolean; reference: string }>(`/admin/competitions/registrations/${id}/remove`, { method: "POST", body: { reason } }),
  exportFile: (filters: RegistrationFilters, format: "csv" | "xlsx"): Promise<DownloadedFile> =>
    apiBlob("/admin/competitions/registrations/export", { query: exportQuery(filters, format) }, `competition-registrations.${format}`),
};

function unwrapList<T>(r: T[] | { editions: T[] } | { data: T[] }): T[] {
  if (Array.isArray(r)) return r;
  if ("editions" in r && Array.isArray(r.editions)) return r.editions;
  if ("data" in r && Array.isArray(r.data)) return r.data;
  return [];
}

// ─── Resources ──────────────────────────────────────────────────────────────

export interface FileInfo {
  name: string;
  size: number;
  mimeType: string;
  uploadedAt: string;
}

export interface CompetitionResource {
  id: string;
  title: string;
  description: string;
  category: CompetitionCategory;
  subject: CompetitionSubject;
  type: CompetitionResourceType;
  language?: CompetitionResourceLanguage;
  academicYear: number;
  status: CompetitionResourceStatus;
  /** Amendment C: the competition edition, when the resource belongs to one. */
  edition?: EditionRef | null;
  questionPaper: FileInfo | null;
  markingGuide: FileInfo | null;
  createdBy?: { id: string; name: string } | null;
  updatedBy?: { id: string; name: string } | null;
  publishedAt: string | null;
  archivedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ResourceVersion {
  id?: string;
  kind: "QUESTION_PAPER" | "MARKING_GUIDE";
  file?: FileInfo | null;
  name?: string;
  replacedAt: string;
  replacedBy?: { id: string; name: string } | null;
}

export interface CompetitionResourceDetail extends CompetitionResource {
  versions?: ResourceVersion[];
}

export interface ResourceFilters {
  category?: CompetitionCategory | "";
  subject?: string;
  type?: string;
  /** Owner 2026-12-09: "" = every language. */
  language?: string;
  academicYear?: number | string;
  editionId?: string;
  status?: string;
  q?: string;
  page?: number;
  limit?: number;
}

export interface ResourceFilterOptions {
  years: number[];
  subjects: CompetitionSubject[];
  types: CompetitionResourceType[];
  /** Owner 2026-12-09: the languages that have published resources (absent on older backends). */
  languages?: CompetitionResourceLanguage[];
}

export interface ResourceMetadataInput {
  title: string;
  description: string;
  category: CompetitionCategory;
  subject: CompetitionSubject;
  type: CompetitionResourceType;
  language?: CompetitionResourceLanguage;
  academicYear: number;
  editionId?: string | null;
}

export type ResourceAction = "publish" | "unpublish" | "archive" | "restore";

export const competitionResourcesApi = {
  /** Published resources only (viewers). */
  list: (filters: ResourceFilters) => api<Page<CompetitionResource>>("/competitions/resources", { query: { ...filters } }),
  filters: (category: CompetitionCategory) => api<ResourceFilterOptions>("/competitions/resources/filters", { query: { category } }),
  questionPaper: (id: string) => apiBlob(`/competitions/resources/${id}/question-paper`, {}, "question-paper"),
  markingGuide: (id: string) => apiBlob(`/competitions/resources/${id}/marking-guide`, {}, "marking-guide"),
};

/** A published resource as everyone sees it without signing in (no staff names, no status fields). */
export type PublicCompetitionResource = Pick<
  CompetitionResource,
  "id" | "title" | "description" | "category" | "subject" | "type" | "language" | "academicYear" | "edition" | "questionPaper" | "markingGuide" | "publishedAt" | "updatedAt"
>;

/** Published resources for anyone, no sign-in (owner 2026-12-08): the same resources and question papers as the signed-in libraries; marking guides need a sign-in. */
export const competitionPublicResourcesApi = {
  list: (filters: ResourceFilters) => api<Page<PublicCompetitionResource>>("/competitions/public/resources", { query: { ...filters }, auth: false }),
  filters: (category: CompetitionCategory) => api<ResourceFilterOptions>("/competitions/public/resources/filters", { query: { category }, auth: false }),
  questionPaper: (id: string) => apiBlob(`/competitions/public/resources/${id}/question-paper`, { auth: false }, "question-paper"),
};

export const competitionResourcesAdminApi = {
  list: (filters: ResourceFilters) => api<Page<CompetitionResource>>("/admin/competitions/resources", { query: { ...filters } }),
  get: (id: string) => api<CompetitionResourceDetail>(`/admin/competitions/resources/${id}`),
  create: (form: FormData) => api<CompetitionResource>("/admin/competitions/resources", { method: "POST", body: form }),
  update: (id: string, input: Partial<ResourceMetadataInput>) => api<CompetitionResource>(`/admin/competitions/resources/${id}`, { method: "PATCH", body: input }),
  replaceQuestionPaper: (id: string, file: File) => api<CompetitionResource>(`/admin/competitions/resources/${id}/question-paper`, { method: "PUT", body: fileForm(file) }),
  replaceMarkingGuide: (id: string, file: File) => api<CompetitionResource>(`/admin/competitions/resources/${id}/marking-guide`, { method: "PUT", body: fileForm(file) }),
  removeMarkingGuide: (id: string) => api<CompetitionResource>(`/admin/competitions/resources/${id}/marking-guide`, { method: "DELETE" }),
  action: (id: string, action: ResourceAction) => api<CompetitionResource>(`/admin/competitions/resources/${id}/${action}`, { method: "POST" }),
  questionPaper: (id: string) => apiBlob(`/admin/competitions/resources/${id}/question-paper`, {}, "question-paper"),
  markingGuide: (id: string) => apiBlob(`/admin/competitions/resources/${id}/marking-guide`, {}, "marking-guide"),
};

function fileForm(file: File): FormData {
  const f = new FormData();
  f.append("file", file);
  return f;
}
