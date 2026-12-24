/**
 * Google Contacts sync (owner 2026-12-14): the Super Administrator's connection of the owner's Google Workspace account
 * and the dry run. The Google authorisation never reaches the website: only the account's address and the status.
 */
import { api, apiBlob, type DownloadedFile } from "./client";
import type { Page } from "./types";

export type ConnectionStatus = "NOT_CONNECTED" | "CONNECTED" | "NEEDS_RECONNECT";
export type ProposalAction = "CREATE" | "RENAME" | "NONE" | "REVIEW" | "SKIP";
export type RunStatus = "RUNNING" | "SUCCEEDED" | "FAILED";
export type RunKind = "DRY_RUN" | "APPLY" | "AUTO";
/** PR 2: the owner's choice on an entry of a dry run (null = the default). */
export type Choice = "CREATE" | "RENAME" | "SKIP";
export type ApplyResult = "DONE" | "CHANGED" | "FAILED";
export type ChangeStatus = "DONE" | "UNDONE" | "KEPT" | "UNDO_FAILED";

/** PR 2: an apply (or automatic) run's counts, and its undo once done. */
export interface ApplyCounts {
  toApply: number; created: number; renamed: number; changed: number; failed: number;
  waitingForYou?: number; alreadyCorrect?: number;
  undo?: { undone: number; kept: number; failed: number; left: number; stopped?: string };
}

export interface SavedRun {
  id: string; kind: RunKind; status: RunStatus; startedAt: string; finishedAt: string | null; counts: ApplyCounts | null; error: string | null;
  sourceRunId: string | null; undoStartedAt: string | null; undoneAt: string | null;
}

export interface RunCounts {
  schools: number; headTeachers: number; teachers: number;
  /** People who come (also) from an LMS Teacher account (owner 2026-12-25); missing on older runs. */
  lmsTeachers?: number;
  create: number; rename: number; alreadyCorrect: number; review: number; skipped: number;
  duplicatesAvoided: number; googleContactsRead: number; schoolsWithChanges: number;
}

export interface GoogleContactsStatus {
  configured: boolean;
  /** Names of the server settings still missing (never their values). */
  missingSettings: string[];
  expectedAccount: string | null;
  connection: { status: ConnectionStatus; account: string | null; connectedAt: string | null; connectedBy: string | null; lastError: string | null };
  latestDryRun: { id: string; startedAt: string; finishedAt: string | null; counts: RunCounts | null } | null;
  running: { id: string; startedAt: string; kind?: RunKind; undoing?: boolean; counts?: ApplyCounts | RunCounts | null } | null;
  /** PR 2 (absent on an older server). */
  latestApply?: SavedRun | null;
  latestAuto?: SavedRun | null;
  autoSync?: { on: boolean; lastAt: string | null; canSwitchOn: boolean };
}

export interface GoogleContactsRun {
  id: string; kind: RunKind; status: RunStatus; googleAccountEmail: string;
  startedAt: string; finishedAt: string | null; counts: RunCounts | null; error: string | null; startedBy: string | null;
  /** PR 2: an apply's dry run; a dry run's apply (once applied); the undo. */
  sourceRunId?: string | null; appliedBy?: { id: string; status: RunStatus; startedAt: string } | null;
  undoStartedAt?: string | null; undoneAt?: string | null;
}

export interface GoogleContactsProposal {
  id: string; schoolKey: string; schoolName: string; registrationId: string | null;
  label: "HT" | "T"; fullName: string; phone: string; sources: ("HEAD_TEACHER" | "CONTACT" | "COORDINATOR" | "LMS_TEACHER")[];
  targetName: string; action: ProposalAction; reason: string; detail: string | null; googleCurrentName: string | null;
  /** PR 2. */
  choice?: Choice | null; canRename?: boolean; result?: ApplyResult | null; resultDetail?: string | null;
}

export interface ProposalsQuery { action?: ProposalAction; search?: string; page?: number; limit?: number; result?: ApplyResult }

export interface ApplySummary { willCreate: number; willRename: number; reviewWaiting: number; skippedByYou: number }

export interface GoogleContactsChange {
  id: string; kind: "CREATED" | "RENAMED"; status: ChangeStatus; schoolName: string; label: "HT" | "T"; fullName: string; phone: string;
  newName: string; previousName: string | null; detail: string | null; createdAt: string; undoneAt: string | null;
}

export interface GoogleContactsSkip { id: string; schoolName: string; label: "HT" | "T"; fullName: string; phone: string; createdAt: string }

const A = "/admin/google-contacts";
const id_ = (id: string) => encodeURIComponent(id);

export const googleContactsApi = {
  status: () => api<GoogleContactsStatus>(A),
  /** The Google consent page to open; Google returns to the backend, which sends the browser back to this page. */
  connect: () => api<{ url: string }>(`${A}/connect`, { method: "POST" }),
  disconnect: () => api<GoogleContactsStatus>(`${A}/disconnect`, { method: "POST" }),
  startDryRun: () => api<Pick<GoogleContactsRun, "id" | "kind" | "status" | "startedAt">>(`${A}/dry-runs`, { method: "POST" }),
  runs: (q: { page?: number; limit?: number } = {}) => api<Page<GoogleContactsRun>>(`${A}/runs`, { query: q }),
  run: (id: string) => api<GoogleContactsRun>(`${A}/runs/${id_(id)}`),
  proposals: (id: string, q: ProposalsQuery) => api<Page<GoogleContactsProposal>>(`${A}/runs/${id_(id)}/proposals`, { query: { ...q } }),
  proposalsCsv: (id: string, q: Omit<ProposalsQuery, "page" | "limit">): Promise<DownloadedFile> =>
    apiBlob(`${A}/runs/${id_(id)}/proposals.csv`, { query: { ...q } }, "google-contacts-dry-run.csv"),
  // PR 2: choices, apply, undo, automatic saving, "not saved".
  choose: (runId: string, ids: string[], choice: Choice | null) =>
    api<ApplySummary & { updated: number }>(`${A}/runs/${id_(runId)}/choices`, { method: "POST", body: { ids, choice } }),
  summary: (runId: string) => api<ApplySummary>(`${A}/runs/${id_(runId)}/summary`),
  apply: (runId: string) => api<Pick<GoogleContactsRun, "id" | "kind" | "status" | "startedAt">>(`${A}/runs/${id_(runId)}/apply`, { method: "POST" }),
  changes: (runId: string, q: { page?: number; limit?: number; status?: ChangeStatus } = {}) =>
    api<Page<GoogleContactsChange>>(`${A}/runs/${id_(runId)}/changes`, { query: { ...q } }),
  undo: (runId: string) => api<{ id: string; undoing: number }>(`${A}/runs/${id_(runId)}/undo`, { method: "POST" }),
  setAutoSync: (on: boolean) => api<GoogleContactsStatus>(`${A}/settings`, { method: "PATCH", body: { autoSync: on } }),
  skips: (q: { page?: number; limit?: number; search?: string } = {}) => api<Page<GoogleContactsSkip>>(`${A}/skips`, { query: { ...q } }),
  removeSkip: (id: string) => api<{ removed: boolean }>(`${A}/skips/${id_(id)}`, { method: "DELETE" }),
};
