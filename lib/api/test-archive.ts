/**
 * Archive a test (owner 2026-11-29): hidden from students, marking lists and move destinations, closed to new answers,
 * restorable; only a test with no submitted answers; a reason is kept in the audit log.
 *   Administrators:            GET /admin/tests?archived=…, POST /admin/tests/:id/archive | /restore   (tests.view / tests.manage)
 *   Coaches and Head Coaches:  GET /marking/tests?archived=…, POST /marking/tests/:id/archive | /restore (tests.mark; their subjects)
 */
import { api } from "@/lib/api/client";
import type { Page } from "@/lib/api/types";

export type ArchiveAudience = "admin" | "coach";

/** One test as the archive page shows it (both audiences mapped to this shape). */
export interface ArchivableTest {
  id: string;
  title: string;
  subject: { id: string; name: string };
  division: string;
  status: string;
  archived: boolean;
  archiveReason: string | null;
  /** Submitted answers (coach list only; null when the list does not say — the server still checks). */
  submittedAnswers: number | null;
  /** Whether the Archive button is offered (the server decides again). */
  canArchive: boolean;
}

interface CoachRow {
  id: string; title: string; subject: { id: string; name: string }; division: string; status: string;
  archived: boolean; archiveReason: string | null; submittedAnswers: number; canArchive: boolean;
}
interface AdminRow {
  id: string; title: string; subject: { id: string; name: string }; division: string; status: string;
  archivedAt?: string | null; archiveReason?: string | null;
}

const base = (who: ArchiveAudience) => (who === "admin" ? "/admin/tests" : "/marking/tests");

export const testArchiveApi = {
  list: async (who: ArchiveAudience, q: { archived: boolean; q?: string; page?: number; limit?: number }): Promise<Page<ArchivableTest>> => {
    const query = { archived: q.archived ? "true" : undefined, q: q.q?.trim() || undefined, page: q.page ?? 1, limit: q.limit ?? 50 };
    if (who === "coach") {
      const r = await api<Page<CoachRow>>(base(who), { query });
      return { ...r, data: r.data.map((x) => ({ ...x })) };
    }
    const r = await api<Page<AdminRow>>(base(who), { query });
    return {
      ...r,
      data: r.data.map((x) => ({
        id: x.id, title: x.title, subject: x.subject, division: x.division, status: x.status,
        archived: !!x.archivedAt || q.archived, archiveReason: x.archiveReason ?? null, submittedAnswers: null, canArchive: !q.archived,
      })),
    };
  },
  archive: (who: ArchiveAudience, id: string, reason: string) =>
    api<unknown>(`${base(who)}/${encodeURIComponent(id)}/archive`, { method: "POST", body: { reason } }),
  restore: (who: ArchiveAudience, id: string, reason: string) =>
    api<unknown>(`${base(who)}/${encodeURIComponent(id)}/restore`, { method: "POST", body: { reason } }),
};
