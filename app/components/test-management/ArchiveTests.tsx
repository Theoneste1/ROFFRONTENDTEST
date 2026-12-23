"use client";

/**
 * Archive tests (owner 2026-11-29): Administrators every test; Coaches and Head Coaches the tests of their own subjects.
 * Archiving hides a test from students, marking lists and the "move a paper" choices and closes it to new answers;
 * nothing is deleted and it can be restored. Only a test with no submitted answers can be archived (move its papers to
 * the right test first). A reason is required and kept in the audit log. The server checks every rule again.
 */
import { useId, useState, type FormEvent } from "react";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { testArchiveApi, type ArchiveAudience, type ArchivableTest } from "@/lib/api/test-archive";
import { errorMessage } from "@/lib/api/errors";
import { Alert, ErrorState, LoadingBlock } from "@/app/components/ui/feedback";
import { PageFrame } from "@/app/components/ui/PageFrame";
import Pagination from "@/app/components/ui/Pagination";
import { LIST_PAGE_SIZE } from "@/lib/list-page-size";
import { Modal, btnPrimary, btnSecondary } from "@/app/admin/components/adminUi";

const field = "mt-1 block w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/30";

export default function ArchiveTests({ audience }: { audience: ArchiveAudience }) {
  const [archived, setArchived] = useState(false);
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [acting, setActing] = useState<{ test: ArchivableTest; kind: "archive" | "restore" } | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const qc = useQueryClient();
  const key = ["test-archive", audience, archived, q.trim(), page];
  // 15 tests at a time (owner 2026-12-23), back to the first page when the tab or the search changes.
  const list = useQuery({ queryKey: key, queryFn: () => testArchiveApi.list(audience, { archived, q, page, limit: LIST_PAGE_SIZE }), placeholderData: keepPreviousData });

  return (
    <PageFrame
      title="Archive tests"
      description={audience === "admin"
        ? "Archive duplicate or unused tests. An archived test is hidden from students, marking and the move-a-paper choices, and gets no new answers. Nothing is deleted; you can restore it."
        : "Archive duplicate or unused tests of your subjects. An archived test is hidden from students, marking and the move-a-paper choices, and gets no new answers. Nothing is deleted; it can be restored."}
    >
      {notice && <div className="mb-4"><Alert tone="success">{notice}</Alert></div>}
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="inline-flex rounded-lg border border-gray-200 bg-white p-1" role="tablist" aria-label="Which tests">
          <button type="button" role="tab" aria-selected={!archived} onClick={() => { setArchived(false); setPage(1); }} data-testid="archive-tab-active"
            className={`rounded-md px-3 py-1.5 text-sm font-semibold ${!archived ? "bg-brand text-white" : "text-gray-700"}`}>Active tests</button>
          <button type="button" role="tab" aria-selected={archived} onClick={() => { setArchived(true); setPage(1); }} data-testid="archive-tab-archived"
            className={`rounded-md px-3 py-1.5 text-sm font-semibold ${archived ? "bg-brand text-white" : "text-gray-700"}`}>Archived tests</button>
        </div>
        <input aria-label="Search tests by title" placeholder="Search by title" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }}
          className="w-64 rounded-lg border border-gray-300 px-3 py-2 text-sm" data-testid="archive-search" />
      </div>
      {list.isPending ? <LoadingBlock /> : list.isError ? <ErrorState error={list.error} title="Couldn't load the tests" onRetry={() => list.refetch()} /> : (
        list.data.data.length === 0 ? (
          <p className="rounded-xl border border-gray-100 bg-white p-6 text-sm text-gray-600" data-testid="archive-empty">
            {archived ? "No archived tests." : "No tests to show."}
          </p>
        ) : (
          <ul className="space-y-2" data-testid="archive-list">
            {list.data.data.map((t) => (
              <li key={t.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-gray-100 bg-white p-4 shadow-sm" data-testid={`archive-row-${t.id}`}>
                <div className="min-w-0">
                  <p className="font-semibold text-gray-900">{t.title}</p>
                  <p className="text-xs text-gray-600">
                    {t.subject.name} · {t.division} · {t.status === "PUBLISHED" ? "Published" : "Draft"}
                    {t.submittedAnswers !== null && <> · {t.submittedAnswers} submitted answer(s)</>}
                  </p>
                  {t.archived && t.archiveReason && <p className="mt-1 text-xs text-gray-600">Archived: {t.archiveReason}</p>}
                  {!t.archived && t.submittedAnswers !== null && t.submittedAnswers > 0 && (
                    <p className="mt-1 text-xs text-amber-800">Has submitted answers: move them to the right test first (Reassign), then archive it.</p>
                  )}
                </div>
                {t.archived ? (
                  <button type="button" className={btnSecondary} onClick={() => { setNotice(null); setActing({ test: t, kind: "restore" }); }} data-testid={`restore-${t.id}`}>Restore</button>
                ) : (
                  <button type="button" className={btnPrimary} disabled={!t.canArchive} onClick={() => { setNotice(null); setActing({ test: t, kind: "archive" }); }} data-testid={`archive-${t.id}`}>Archive</button>
                )}
              </li>
            ))}
          </ul>
        )
      )}
      {list.data && (
        <Pagination page={list.data.meta.page} totalPages={list.data.meta.totalPages} total={list.data.meta.total} pageSize={LIST_PAGE_SIZE} onPage={setPage} disabled={list.isFetching} />
      )}
      {acting && (
        <ArchiveDialog audience={audience} test={acting.test} kind={acting.kind} onClose={() => setActing(null)}
          onDone={async (text) => { setActing(null); setNotice(text); await qc.invalidateQueries({ queryKey: ["test-archive", audience] }); }} />
      )}
    </PageFrame>
  );
}

function ArchiveDialog({ audience, test, kind, onClose, onDone }: {
  audience: ArchiveAudience; test: ArchivableTest; kind: "archive" | "restore"; onClose: () => void; onDone: (text: string) => Promise<void>;
}) {
  const id = useId();
  const [reason, setReason] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const save = useMutation({
    mutationFn: () => (kind === "archive" ? testArchiveApi.archive(audience, test.id, reason.trim()) : testArchiveApi.restore(audience, test.id, reason.trim())),
    onSuccess: () => onDone(kind === "archive" ? `"${test.title}" was archived.` : `"${test.title}" was restored.`),
    onError: (e) => setProblem(errorMessage(e)),
  });
  function submit(e: FormEvent) {
    e.preventDefault();
    if (reason.trim().length < 3) return setProblem("Give the reason (at least 3 characters). It is kept in the audit log.");
    setProblem(null);
    save.mutate();
  }
  return (
    <Modal title={kind === "archive" ? `Archive "${test.title}"?` : `Restore "${test.title}"?`} onClose={onClose}>
      <form onSubmit={submit} noValidate className="space-y-4" data-testid="archive-form">
        {problem && <Alert tone="error">{problem}</Alert>}
        <p className="text-sm text-gray-800">
          {kind === "archive"
            ? "Students, coaches and the move-a-paper choices will no longer see this test, and it will get no new answers. Nothing is deleted; it can be restored."
            : "The test becomes visible again to students and in marking, as before it was archived."}
        </p>
        <div>
          <label htmlFor={`${id}-r`} className="block text-xs font-semibold text-gray-700">Reason (kept in the audit log)</label>
          <textarea id={`${id}-r`} rows={2} maxLength={500} className={field} value={reason} onChange={(e) => { setReason(e.target.value); setProblem(null); }}
            placeholder={kind === "archive" ? "e.g. Duplicate of the Mathematics Seniors test" : "e.g. Archived by mistake"} data-testid="archive-reason" />
        </div>
        <div className="flex justify-end gap-3">
          <button type="button" className={btnSecondary} onClick={onClose}>Cancel</button>
          <button type="submit" className={btnPrimary} disabled={save.isPending} data-testid="archive-confirm">
            {save.isPending ? "Saving…" : kind === "archive" ? "Archive the test" : "Restore the test"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
