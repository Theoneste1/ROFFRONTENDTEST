/**
 * Programme marks reports (owner 2026-11-29): Mathematics, Physics and Computing, each on its own. The server computes
 * everything (the same rules for the preview, Excel and PDF); this file only carries the data.
 *   GET  /admin/marks-reports/options[?programmeId]   POST /admin/marks-reports/report   POST /admin/marks-reports/export
 *   GET/POST /admin/marks-reports/templates            PUT/DELETE /admin/marks-reports/templates/:id
 *   GET/PUT  /admin/marks-reports/flags/:submissionId  (Suspected to Cheat / Coming to Camp, owner 2026-11-30)
 *   GET/PUT  /marking/papers/:code/flags               (the same, from the coaches' marking screens)
 */
import { api, apiBlob, type DownloadedFile } from "@/lib/api/client";
import type { StaffSubmissionDetail } from "@/lib/api/test-submissions";

export type QuestionState = "NOT_ASSIGNED" | "AWAITING_MARKING" | "IN_PROGRESS" | "SUBMITTED_FOR_REVIEW" | "RETURNED" | "APPROVED";
export type PaperProgress = "COMPLETE" | "IN_PROGRESS" | "NOT_STARTED";
export type CheatingValue = "NOT_ASSESSED" | "YES" | "NO";
export type CampValue = "NOT_DECIDED" | "YES" | "NO";
export const CHEATING_OPTIONS: Array<{ value: CheatingValue; label: string }> = [
  { value: "NOT_ASSESSED", label: "Not assessed" }, { value: "YES", label: "Yes" }, { value: "NO", label: "No" },
];
export const CAMP_OPTIONS: Array<{ value: CampValue; label: string }> = [
  { value: "NOT_DECIDED", label: "Not decided" }, { value: "YES", label: "Yes" }, { value: "NO", label: "No" },
];
/** Which optional columns follow the total (owner §13 order). Undefined means the default: shown, except the note. */
export interface MarksOptionsFlags { showStatus?: boolean; showDetails?: boolean; showCheating?: boolean; showCheatingNote?: boolean; showCamp?: boolean; showPaper?: boolean }

export interface MarksProgramme { id: string; code: string; name: string }
export interface MarksColumn { key: string; label: string }
export interface MarksTestOption {
  id: string; title: string; level: string; levelLabel: string | null; markingMode: "PAPER" | "QUESTION"; status: string;
  opensAt: string; closesAt: string; maxMarks: number; submitted: number; questions: Array<{ order: number; maxMarks: number }>;
}
export interface MarksTemplate {
  id: string; name: string; description: string | null; programmeId: string | null; columns: string[];
  options: MarksOptionsFlags; createdBy: string | null; updatedAt: string; canEdit: boolean;
}
export interface MarksOptions {
  programmes: MarksProgramme[]; columns: MarksColumn[]; defaultColumns: string[];
  programme?: MarksProgramme; tests?: MarksTestOption[];
  levels?: Array<{ value: string; label: string | null }>;
  /** The classes from registration (S1–S6): the report's "Level". */
  grades?: Array<{ value: string; label: string }>;
  schools?: Array<{ id: string; name: string; code: string | null; district: string | null }>;
  districts?: string[]; students?: Array<{ id: string; name: string }>; templates?: MarksTemplate[];
}
export interface MarksFilters {
  level?: string; schoolId?: string; district?: string; studentId?: string; submissionStatus?: string; markingProgress?: PaperProgress;
  suspectedCheating?: CheatingValue; comingToCamp?: CampValue;
  /** The class from registration (S1–S6). */
  grade?: string;
  /** Any further conditions (a row must meet every one). */
  conditions?: MarksCondition[];
}
export type ConditionOp = "is" | "contains" | "atLeast" | "atMost";
/** field: a student column key, "total", "q1"…, "suspectedCheating" or "comingToCamp". */
export interface MarksCondition { field: string; op: ConditionOp; value: string }
export interface MarksRequest {
  programmeId: string; testIds: string[]; filters?: MarksFilters; columns?: string[];
  options?: MarksOptionsFlags; page?: number; limit?: number;
}
export interface Proposal { marks: number | null; by: string | null; status: string }
export interface MarksRow {
  submissionId: string; paperCode: string; testId: string; studentId: string;
  info: Record<string, string | null>;
  cells: Array<{ state: QuestionState; stateLabel: string; approved: number | null; text: string }>;
  total: number | null; totalText: string; progress: PaperProgress; progressLabel: string;
  details?: Array<{ order: number; first: Proposal | null; second: Proposal | null; headCoach: { marks: number; by: string | null; how: string } | null; final: number | null }>;
  flags: {
    suspectedCheating: CheatingValue; cheatingLabel: string; cheatingNote?: string | null; cheatingBy: string | null; cheatingAt: string | null;
    comingToCamp: CampValue; campLabel: string; campBy: string | null; campAt: string | null;
  };
  paperUrl: string;
}
export type TailKey = "suspectedCheating" | "cheatingNote" | "comingToCamp" | "submittedPaper";
/** One paper's two decisions and their history (newest first). */
export interface PaperFlags {
  submissionId: string; paperCode: string;
  suspectedCheating: CheatingValue; cheatingNote: string | null; cheatingBy: string | null; cheatingAt: string | null;
  comingToCamp: CampValue; campBy: string | null; campAt: string | null;
  history: Array<{ id: string; at: string; by: string | null; role: string | null; field: string; from: string | null; to: string | null; note: string | null }>;
}
export interface PaperFlagsChange { suspectedCheating?: CheatingValue; cheatingNote?: string | null; comingToCamp?: CampValue }
export interface QuestionAnalysis {
  order: number; prompt: string; maxMarks: number; submitted: number; approved: number; awaiting: number;
  average: number | null; highest: number | null; lowest: number | null;
  zeroCount: number; zeroPercent: number | null; fullCount: number; fullPercent: number | null;
}
export interface GroupSummary { group: string; students: number; fullyMarked: number; averageTotal: number | null }
export interface MarksReport {
  header: {
    programme: MarksProgramme;
    tests: Array<{ id: string; title: string; level: string | null; markingMode: string; opensAt: string; closesAt: string }>;
    period: { from: string; to: string };
  };
  columns: MarksColumn[];
  /** The columns after the total, in order. */
  tail: Array<{ key: TailKey; label: string }>;
  questions: Array<{ order: number; maxMarks: number; label: string }>;
  rows: MarksRow[];
  analysis: QuestionAnalysis[];
  summary: {
    submitted: number; schools: number; fullyMarked: number; awaiting: number; maxTotal: number;
    distribution: Array<{ band: string; students: number }>; bySchool: GroupSummary[]; byLevel: GroupSummary[]; population: string;
    suspectedCheating: Array<{ value: CheatingValue; label: string; students: number }>;
    comingToCamp: Array<{ value: CampValue; label: string; students: number }>;
  };
  meta: { total: number; page: number; limit: number; totalPages: number };
}

/** Who uses the report: Administrators and Head Coaches (/admin/marks-reports) or Coaches given a subject (/marking/marks-reports). */
export type MarksAudience = "staff" | "coach";
const base = (a: MarksAudience) => (a === "coach" ? "/marking/marks-reports" : "/admin/marks-reports");

/** A Coach of the subject and whether their Head Coach (or an Administrator) gave them its marks report. */
export interface CoachAccess { coachId: string; name: string; username: string; granted: boolean; grantedBy: string | null; grantedAt: string | null }
export type MarkChangeStatus = "PENDING" | "APPROVED" | "REJECTED" | "WITHDRAWN";
/** A mark a Coach changed from the report (applied at once; owner 2026-11-30). */
export interface MarkChange {
  id: string; status: MarkChangeStatus; submissionId: string; testId: string; testTitle: string; subject: string; student: string | null;
  question: number; maxMarks: number; oldMarks: number; newMarks: number; reason: string;
  requestedBy: string | null; requestedAt: string; decidedBy: string | null; decidedAt: string | null; decisionNote: string | null;
  /** Google Workspace (2027-01): LMS (a Coach's change, applied at once) or GOOGLE_SHEET (a PENDING request for a Head Coach or Administrator). */
  source?: "LMS" | "GOOGLE_SHEET"; sheetId?: string | null;
}

export function marksApi(a: MarksAudience) {
  const R = base(a);
  const enc = encodeURIComponent;
  return {
    options: (programmeId?: string) => api<MarksOptions>(`${R}/options`, { query: { programmeId } }),
    report: (body: MarksRequest) => api<MarksReport>(`${R}/report`, { method: "POST", body }),
    export: (body: MarksRequest & { format: "xlsx" | "pdf"; submissionId?: string }): Promise<DownloadedFile> =>
      apiBlob(`${R}/export`, { method: "POST", body }, body.format === "pdf" ? "marks-report.pdf" : "marks-report.xlsx"),
    templates: (programmeId: string) => api<MarksTemplate[]>(`${R}/templates`, { query: { programmeId } }),
    saveTemplate: (body: { name: string; description?: string; programmeId: string; columns: string[]; options?: MarksRequest["options"] }, id?: string) =>
      api<MarksTemplate>(id ? `${R}/templates/${enc(id)}` : `${R}/templates`, { method: id ? "PUT" : "POST", body }),
    deleteTemplate: (id: string) => api<{ deleted: boolean }>(`${R}/templates/${enc(id)}`, { method: "DELETE" }),
    flags: (submissionId: string) => api<PaperFlags>(`${R}/flags/${enc(submissionId)}`),
    setFlags: (submissionId: string, body: PaperFlagsChange) => api<PaperFlags>(`${R}/flags/${enc(submissionId)}`, { method: "PUT", body }),
    markChanges: (q: { programmeId?: string; status?: MarkChangeStatus; submissionId?: string } = {}) => api<MarkChange[]>(`${R}/mark-changes`, { query: { ...q } }),
    /** Coaches only: the paper behind "Open paper" (Administrators and Head Coaches use the test's Submissions routes). */
    paper: (testId: string, submissionId: string) => api<StaffSubmissionDetail>(`/marking/marks-reports/papers/${enc(testId)}/${enc(submissionId)}`),
    paperPage: (testId: string, submissionId: string, versionId: string, page: number): Promise<DownloadedFile> =>
      apiBlob(`/marking/marks-reports/papers/${enc(testId)}/${enc(submissionId)}/versions/${enc(versionId)}/pages/${page}`, {}, `page-${page}`),
    /** Coaches with access: change one approved mark (applied at once, the old mark kept as history). */
    change: (body: { submissionId: string; questionOrder: number; newMarks: number; reason: string }) => api<MarkChange>(`/marking/marks-reports/mark-changes`, { method: "POST", body }),
    // Administrators and Head Coaches: who has access.
    access: (programmeId: string) => api<CoachAccess[]>(`/admin/marks-reports/access`, { query: { programmeId } }),
    setAccess: (body: { programmeId: string; coachId: string; granted: boolean }) => api<CoachAccess[]>(`/admin/marks-reports/access`, { method: "PUT", body }),
    // Google Workspace (2027-01): decide a mark change proposed in a spreadsheet (the subject's Head Coach or an Administrator).
    approveChange: (id: string, note?: string) => api<MarkChange>(`/admin/marks-reports/mark-changes/${enc(id)}/approve`, { method: "POST", body: note ? { note } : {} }),
    rejectChange: (id: string, note: string) => api<MarkChange>(`/admin/marks-reports/mark-changes/${enc(id)}/reject`, { method: "POST", body: { note } }),
  };
}

/** Administrators and Head Coaches (the original report routes). */
export const marksReportsApi = marksApi("staff");

/** The same two decisions from the marking screens (Coaches and Head Coaches who mark the subject), by the paper's code. */
export const markingFlagsApi = {
  flags: (code: string) => api<PaperFlags>(`/marking/papers/${encodeURIComponent(code)}/flags`),
  setFlags: (code: string, body: PaperFlagsChange) => api<PaperFlags>(`/marking/papers/${encodeURIComponent(code)}/flags`, { method: "PUT", body }),
};
