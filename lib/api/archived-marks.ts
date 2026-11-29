/**
 * Archived marks (owner 2026-11-29): every mark a paper move discarded because it was given under the wrong test's
 * questions. GET /admin/test-submissions/archived-marks (tests.view): Administrators every move, a Head Coach the moves
 * of the subjects they head. Read-only.
 */
import { api } from "@/lib/api/client";
import type { Page } from "@/lib/api/types";

export interface ArchivedMark {
  movedAt: string;
  paperCode: string;
  student: string;
  fromTest: string;
  fromSubject: string;
  toTest: string;
  toSubject: string;
  question: number | null;
  marks: number | null;
  state: string;
  markedBy: string;
  comment: string | null;
  movedBy: string;
  movedByRole: string | null;
  reason: string;
}

export const archivedMarksApi = {
  list: (q: { q?: string; page?: number; limit?: number }) =>
    api<Page<ArchivedMark>>("/admin/test-submissions/archived-marks", { query: { q: q.q?.trim() || undefined, page: q.page ?? 1, limit: q.limit ?? 50 } }),
  /** Every row (all pages) for the CSV download. */
  all: async (q: { q?: string }): Promise<ArchivedMark[]> => {
    const out: ArchivedMark[] = [];
    for (let page = 1; page <= 200; page++) {
      const r = await archivedMarksApi.list({ q: q.q, page, limit: 100 });
      out.push(...r.data);
      if (page >= r.meta.totalPages) break;
    }
    return out;
  },
};

/** "Submitted", "Approved", "Draft" … from the stored state. */
export const stateLabel = (s: string) => (s ? s.charAt(0).toUpperCase() + s.slice(1).replace(/_/g, " ") : "—");

/** Marks as shown: up to two decimals, no trailing zeros; "—" when none was given. */
export const marksLabel = (m: number | null) => (m === null ? "—" : String(Math.round(m * 100) / 100));

const CSV_HEADER = ["Moved at", "Paper", "Student", "From subject", "From test", "To subject", "To test", "Question", "Marks", "State", "Marked by", "Comment", "Moved by", "Reason"];

/** RFC 4180 CSV (quoted fields, CRLF lines, BOM so Excel reads UTF-8 names). */
export function archivedMarksCsv(rows: readonly ArchivedMark[]): string {
  const q = (v: unknown) => {
    const s = v === null || v === undefined ? "" : String(v);
    return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const lines = [CSV_HEADER.map(q).join(",")];
  for (const r of rows) {
    lines.push([
      r.movedAt, r.paperCode, r.student, r.fromSubject, r.fromTest, r.toSubject, r.toTest,
      r.question ?? "", r.marks ?? "", stateLabel(r.state), r.markedBy, r.comment ?? "", r.movedBy, r.reason,
    ].map(q).join(","));
  }
  return "﻿" + lines.join("\r\n") + "\r\n";
}
