/**
 * Google Contacts sync (owner 2026-12-14): the Super Administrator's connection of the owner's Google Workspace account
 * and the dry run. The Google authorisation never reaches the website: only the account's address and the status.
 */
import { api, apiBlob, type DownloadedFile } from "./client";
import type { Page } from "./types";

export type ConnectionStatus = "NOT_CONNECTED" | "CONNECTED" | "NEEDS_RECONNECT";
export type ProposalAction = "CREATE" | "RENAME" | "NONE" | "REVIEW" | "SKIP";
export type RunStatus = "RUNNING" | "SUCCEEDED" | "FAILED";

export interface RunCounts {
  schools: number; headTeachers: number; teachers: number;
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
  running: { id: string; startedAt: string } | null;
}

export interface GoogleContactsRun {
  id: string; kind: "DRY_RUN" | "APPLY"; status: RunStatus; googleAccountEmail: string;
  startedAt: string; finishedAt: string | null; counts: RunCounts | null; error: string | null; startedBy: string | null;
}

export interface GoogleContactsProposal {
  id: string; schoolKey: string; schoolName: string; registrationId: string | null;
  label: "HT" | "T"; fullName: string; phone: string; sources: ("HEAD_TEACHER" | "CONTACT" | "COORDINATOR")[];
  targetName: string; action: ProposalAction; reason: string; detail: string | null; googleCurrentName: string | null;
}

export interface ProposalsQuery { action?: ProposalAction; search?: string; page?: number; limit?: number }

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
};
