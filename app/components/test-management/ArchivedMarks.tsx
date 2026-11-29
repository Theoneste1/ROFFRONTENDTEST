"use client";

/**
 * Archived marks (owner 2026-11-29: "an Archived folder where we can find them any time"): every mark a paper move
 * discarded because it was given under the wrong test's questions — the paper, the student, from which test to which,
 * the question, the marks, the coach who gave them, who moved the paper and why. Read-only; Administrators see every
 * move, Head Coaches the moves of the subjects they head (the server decides).
 */
import { useState } from "react";
import { keepPreviousData, useMutation, useQuery } from "@tanstack/react-query";
import { archivedMarksApi, archivedMarksCsv, marksLabel, stateLabel } from "@/lib/api/archived-marks";
import { saveFile } from "@/lib/api/client";
import { errorMessage } from "@/lib/api/errors";
import { formatDateTime } from "@/lib/format";
import { Alert, ErrorState, LoadingBlock } from "@/app/components/ui/feedback";
import { PageFrame } from "@/app/components/ui/PageFrame";
import { btnPrimary, btnSecondary } from "@/app/admin/components/adminUi";

const th = "px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide text-gray-600";
const td = "px-3 py-2 align-top text-sm text-gray-800";

export default function ArchivedMarks() {
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [problem, setProblem] = useState<string | null>(null);
  const list = useQuery({ queryKey: ["archived-marks", q.trim(), page], queryFn: () => archivedMarksApi.list({ q, page }), placeholderData: keepPreviousData });
  const csv = useMutation({
    mutationFn: async () => {
      const rows = await archivedMarksApi.all({ q });
      saveFile({ blob: new Blob([archivedMarksCsv(rows)], { type: "text/csv;charset=utf-8" }), filename: `archived-marks-${new Date().toISOString().slice(0, 10)}.csv` });
    },
    onError: (e) => setProblem(errorMessage(e)),
  });

  return (
    <PageFrame
      title="Archived marks"
      description="Marks removed when a paper was moved to the test it belonged to: they were given under the wrong test's questions. Nothing here counts towards any result; it is kept so you can always see what was given, by whom, and why the paper moved."
      actions={<button type="button" className={btnSecondary} disabled={csv.isPending} onClick={() => { setProblem(null); csv.mutate(); }} data-testid="archived-csv">{csv.isPending ? "Preparing…" : "Download CSV"}</button>}
    >
      {problem && <div className="mb-4"><Alert tone="error">{problem}</Alert></div>}
      <div className="mb-4">
        <input aria-label="Search archived marks" placeholder="Paper code, student, coach or test" value={q}
          onChange={(e) => { setQ(e.target.value); setPage(1); }} className="w-full max-w-md rounded-lg border border-gray-300 px-3 py-2 text-sm" data-testid="archived-search" />
      </div>
      {list.isPending ? <LoadingBlock /> : list.isError ? <ErrorState error={list.error} title="Couldn't load the archived marks" onRetry={() => list.refetch()} /> : list.data.data.length === 0 ? (
        <p className="rounded-xl border border-gray-100 bg-white p-6 text-sm text-gray-600" data-testid="archived-empty">{q.trim() ? "No archived marks match your search." : "No marks have been archived."}</p>
      ) : (
        <>
          <p className="mb-2 text-sm text-gray-700" data-testid="archived-total">{list.data.meta.total} archived mark(s)</p>
          <div className="hidden overflow-x-auto rounded-xl border border-gray-100 bg-white shadow-sm md:block">
            <table className="w-full" data-testid="archived-table">
              <thead className="bg-gray-50"><tr>
                <th className={th}>Moved</th><th className={th}>Paper</th><th className={th}>Student</th><th className={th}>From → to</th>
                <th className={th}>Question</th><th className={th}>Marks</th><th className={th}>Marked by</th><th className={th}>Moved by · reason</th>
              </tr></thead>
              <tbody className="divide-y divide-gray-100">
                {list.data.data.map((r, i) => (
                  <tr key={`${r.movedAt}-${r.paperCode}-${r.question}-${i}`}>
                    <td className={td}>{formatDateTime(r.movedAt)}</td>
                    <td className={`${td} font-mono font-bold text-[#00428C]`}>{r.paperCode || "—"}</td>
                    <td className={td}>{r.student || "—"}</td>
                    <td className={td}><span className="block text-gray-600">{r.fromSubject}: {r.fromTest}</span><span className="block">→ {r.toSubject}: {r.toTest}</span></td>
                    <td className={td}>{r.question === null ? "—" : `Q${r.question}`}</td>
                    <td className={td}><span className="font-semibold">{marksLabel(r.marks)}</span> <span className="text-xs text-gray-600">({stateLabel(r.state)})</span>
                      {r.comment && <span className="mt-1 block text-xs text-gray-600">“{r.comment}”</span>}</td>
                    <td className={td}>{r.markedBy || "—"}</td>
                    <td className={td}>{r.movedBy || "—"}<span className="mt-1 block text-xs text-gray-600">{r.reason}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <ul className="space-y-2 md:hidden" data-testid="archived-cards">
            {list.data.data.map((r, i) => (
              <li key={`${r.movedAt}-${r.paperCode}-${r.question}-${i}`} className="rounded-xl border border-gray-100 bg-white p-3 text-sm shadow-sm">
                <p className="font-mono font-bold text-[#00428C]">{r.paperCode} · {r.question === null ? "—" : `Q${r.question}`} · {marksLabel(r.marks)} ({stateLabel(r.state)})</p>
                <p>{r.student || "—"}</p>
                <p className="text-xs text-gray-600">{r.fromTest} → {r.toTest}</p>
                <p className="text-xs text-gray-600">Marked by {r.markedBy || "—"} · moved by {r.movedBy || "—"} on {formatDateTime(r.movedAt)}</p>
                {r.reason && <p className="text-xs text-gray-600">Reason: {r.reason}</p>}
              </li>
            ))}
          </ul>
          {list.data.meta.totalPages > 1 && (
            <div className="mt-4 flex items-center gap-3 text-sm">
              <button type="button" className={btnSecondary} disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Previous</button>
              <span>Page {page} of {list.data.meta.totalPages}</span>
              <button type="button" className={btnPrimary} disabled={page >= list.data.meta.totalPages} onClick={() => setPage((p) => p + 1)}>Next</button>
            </div>
          )}
        </>
      )}
    </PageFrame>
  );
}
