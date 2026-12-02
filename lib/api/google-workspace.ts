/**
 * Google Workspace integration (2027-01; capability googleWorkspace). Super Administrators (settings.manageSystem):
 *
 *   GET    /admin/google-workspace                              overview (connection, credentials, data-protection gate, totals)
 *   PUT    /admin/google-workspace/connection                   connect the ROF Shared Drive
 *   DELETE /admin/google-workspace/connection?revokeAccess=     disconnect (nothing in Drive is deleted)
 *   GET    /admin/google-workspace/tests?programmeId=           published examinations a spreadsheet can be made for
 *   GET    /admin/google-workspace/sheets                       spreadsheets; POST creates one (generated in the background)
 *   GET    /admin/google-workspace/sheets/:id                   one spreadsheet; POST …/regenerate; PUT …/columns; PATCH …/status
 *   GET    /admin/google-workspace/sheets/:id/collaborators     POST adds, PATCH /:cid changes, DELETE /:cid removes
 *   GET    /admin/google-workspace/sheets/:id/papers            paper copies; POST …/papers/backfill, …/papers/reconcile
 *   POST   /admin/google-workspace/papers/:copyId/retry
 *   POST   /admin/google-workspace/sheets/:id/sync              synchronise now; POST /sync/reconcile (all)
 *   GET    /admin/google-workspace/sync/runs, /sync/changes     POST /sync/changes/:id/resolve
 *
 * Administrators (users.manage): /admin/student-change-requests (list, approve, reject). Credentials never reach the
 * browser: the backend holds the service account key.
 */
import { api } from "./client";

export type SheetStatus = "GENERATING" | "ACTIVE" | "FAILED" | "PAUSED" | "DISCONNECTED";
export type ColumnGroup = "IDENTITY" | "MARKS" | "CAMP" | "REMARKS";
export type CollaboratorRole = "VIEWER" | "COMMENTER" | "EDITOR";
export type PaperCopyStatus = "PENDING" | "COPYING" | "COPIED" | "FAILED" | "SKIPPED" | "SUPERSEDED";
export type SyncOutcome = "PENDING" | "APPLIED" | "PROPOSED" | "REJECTED" | "REVERTED" | "CONFLICT" | "FAILED" | "RESOLVED";

export interface GwsOverview {
  enabled: boolean;
  credentialsConfigured: boolean;
  realDataApproved: boolean;
  connection: null | {
    status: "CONNECTED" | "DISCONNECTED"; sharedDriveId: string; sharedDriveName: string; rootFolderName: string; rootFolderUrl: string;
    serviceAccountEmail: string; folderTemplate: string; papersFolderName: string; connectedAt: string; disconnectedAt: string | null;
    lastChangesCheckAt: string | null; lastReconciledAt: string | null;
  };
  totals: {
    spreadsheets: number; rowsSynchronised: number; collaborators: number; campSelectionsRecorded: number;
    spreadsheetsByStatus: Partial<Record<SheetStatus, number>>; lastSuccessfulSync: string | null;
    papersCopied?: number; papersAwaitingCopy?: number; papersFailed?: number; papersSkipped?: number;
    spreadsheetsAwaitingSync?: number; pendingChanges?: number; failedChanges?: number; openConflicts?: number;
    appliedChanges?: number; proposedChanges?: number; refusedChanges?: number;
    lastFailedSync?: { startedAt: string; error: string | null; sheetId: string } | null; lastReconciliation?: string | null;
    pendingMarkRequests?: number; pendingStudentRequests?: number;
  };
}

export interface GwsSheet {
  id: string; title: string; status: SheetStatus; year: number; round: string;
  test: { id: string; title: string; status: string }; programme: { id: string; name: string };
  spreadsheetId: string | null; spreadsheetUrl: string | null; roundFolderUrl: string | null; papersFolderUrl: string | null;
  questions: number; rows: number; editableGroups: Record<ColumnGroup, boolean>; collaborators: number; lastError: string | null;
  createdAt: string; generatedAt: string | null; lastSyncedAt: string | null; lastReconciledAt: string | null;
}

export interface GwsTest {
  id: string; title: string; level: string; opensAt: string; closesAt: string; maxMarks: number;
  programme: { id: string; name: string }; questions: number; submissions: number;
}

export interface GwsCollaborator {
  id: string; email: string; role: CollaboratorRole; groups: ColumnGroup[]; status: "ACTIVE" | "REMOVED" | "FAILED";
  lastError: string | null; addedAt: string; removedAt: string | null;
}

export interface GwsPaperCopy {
  id: string; submissionId: string; paperCode: string; version: number; status: PaperCopyStatus; driveUrl: string | null;
  attempts: number; lastError: string | null; nextAttemptAt: string | null; copiedAt: string | null;
  originalPageFileIds: string[]; sourceSha256: string; pdfSha256: string | null;
}

export interface GwsSyncRun {
  id: string; sheetId: string; trigger: string; status: "RUNNING" | "SUCCEEDED" | "PARTIAL" | "FAILED";
  rowsRead: number; changesSeen: number; applied: number; proposed: number; rejected: number; conflicts: number; failed: number; lmsUpdates: number;
  error: string | null; startedAt: string; finishedAt: string | null;
}

export interface GwsSyncChange {
  id: string; sheetId: string; submissionId: string | null; paperCode: string | null; student: string | null;
  column: string; group: string; sheetValue: string; baselineValue: string; lmsValue: string; outcome: SyncOutcome;
  message: string | null; editor: string; attempts: number; linkedId: string | null; createdAt: string; resolvedAt: string | null; resolution: string | null;
}

export type StudentChangeKind = "NAME" | "SCHOOL" | "LEVEL" | "GENDER" | "NEW_STUDENT";
export interface StudentChangeRequest {
  id: string; kind: StudentChangeKind; status: "PENDING" | "APPROVED" | "REJECTED" | "WITHDRAWN";
  studentId: string | null; student: string | null; username: string | null; sheetId: string | null; testId: string | null;
  current: Record<string, unknown>; proposed: Record<string, unknown>;
  duplicates: Array<{ id: string; username: string; name: string; level: string | null; school: string | null; schoolCode: string | null }>;
  requestedBy: string; requestedAt: string; decidedBy: string | null; decidedAt: string | null; decisionNote: string | null;
}

const G = "/admin/google-workspace";
const enc = encodeURIComponent;

export const googleWorkspaceApi = {
  overview: () => api<GwsOverview>(G),
  connect: (body: { sharedDriveId: string; rootFolderName?: string; folderTemplate?: string; papersFolderName?: string }) =>
    api<GwsOverview>(`${G}/connection`, { method: "PUT", body }),
  disconnect: (revokeAccess: boolean) => api<GwsOverview>(`${G}/connection`, { method: "DELETE", query: { revokeAccess: String(revokeAccess) } }),
  tests: (programmeId?: string) => api<GwsTest[]>(`${G}/tests`, { query: { programmeId } }),
  sheets: (q: { programmeId?: string; status?: SheetStatus } = {}) => api<GwsSheet[]>(`${G}/sheets`, { query: { ...q } }),
  sheet: (id: string) => api<GwsSheet>(`${G}/sheets/${enc(id)}`),
  createSheet: (body: { testId: string; year: number; roundLabel: string; title?: string }) => api<GwsSheet>(`${G}/sheets`, { method: "POST", body }),
  regenerate: (id: string) => api<GwsSheet>(`${G}/sheets/${enc(id)}/regenerate`, { method: "POST" }),
  setColumns: (id: string, body: Partial<Record<ColumnGroup, boolean>>) => api<GwsSheet>(`${G}/sheets/${enc(id)}/columns`, { method: "PUT", body }),
  setStatus: (id: string, status: "ACTIVE" | "PAUSED") => api<GwsSheet>(`${G}/sheets/${enc(id)}/status`, { method: "PATCH", body: { status } }),
  collaborators: (id: string) => api<GwsCollaborator[]>(`${G}/sheets/${enc(id)}/collaborators`),
  addCollaborator: (id: string, body: { email: string; role: CollaboratorRole; groups?: ColumnGroup[]; notify?: boolean; message?: string }) =>
    api<GwsCollaborator>(`${G}/sheets/${enc(id)}/collaborators`, { method: "POST", body }),
  updateCollaborator: (id: string, cid: string, body: { role?: CollaboratorRole; groups?: ColumnGroup[] }) =>
    api<GwsCollaborator>(`${G}/sheets/${enc(id)}/collaborators/${enc(cid)}`, { method: "PATCH", body }),
  removeCollaborator: (id: string, cid: string) => api<GwsCollaborator[]>(`${G}/sheets/${enc(id)}/collaborators/${enc(cid)}`, { method: "DELETE" }),
  papers: (id: string, status?: PaperCopyStatus) => api<{ counts: Partial<Record<PaperCopyStatus, number>>; copies: GwsPaperCopy[] }>(`${G}/sheets/${enc(id)}/papers`, { query: { status } }),
  backfillPapers: (id: string) => api<{ added: number }>(`${G}/sheets/${enc(id)}/papers/backfill`, { method: "POST" }),
  reconcilePapers: (id: string) => api<{ checked: number; missing: number; copied: number; failed: number; skipped: number; linksUpdated: number }>(`${G}/sheets/${enc(id)}/papers/reconcile`, { method: "POST" }),
  retryPaper: (copyId: string) => api<{ id: string; status: string }>(`${G}/papers/${enc(copyId)}/retry`, { method: "POST" }),
  syncNow: (id: string) => api<GwsSyncRun & { runId: string }>(`${G}/sheets/${enc(id)}/sync`, { method: "POST" }),
  reconcileAll: () => api<{ started: boolean }>(`${G}/sync/reconcile`, { method: "POST" }),
  runs: (q: { sheetId?: string; limit?: number } = {}) => api<GwsSyncRun[]>(`${G}/sync/runs`, { query: { ...q } }),
  changes: (q: { sheetId?: string; outcome?: SyncOutcome; page?: number; limit?: number } = {}) =>
    api<{ data: GwsSyncChange[]; meta: { total: number; page: number; limit: number; totalPages: number } }>(`${G}/sync/changes`, { query: { ...q } }),
  resolve: (changeId: string, action: "KEEP_LMS" | "APPLY_SHEET", note?: string) =>
    api<GwsSyncChange>(`${G}/sync/changes/${enc(changeId)}/resolve`, { method: "POST", body: { action, ...(note && { note }) } }),
};

const S = "/admin/student-change-requests";
export const studentRequestsApi = {
  list: (q: { status?: StudentChangeRequest["status"]; kind?: StudentChangeKind; sheetId?: string } = {}) => api<StudentChangeRequest[]>(S, { query: { ...q } }),
  approve: (id: string, body: { note?: string; email?: string; username?: string; confirmNotDuplicate?: boolean } = {}) =>
    api<StudentChangeRequest>(`${S}/${enc(id)}/approve`, { method: "POST", body }),
  reject: (id: string, note: string) => api<StudentChangeRequest>(`${S}/${enc(id)}/reject`, { method: "POST", body: { note } }),
};
