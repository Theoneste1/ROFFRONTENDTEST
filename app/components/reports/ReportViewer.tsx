"use client";

/**
 * A saved report on live data: a summary (counts by the source's summary fields, e.g. submissions by status, subject,
 * level, school and corrected), its rows (only those the viewer may see), CSV / Excel / PDF downloads (download
 * level), edit, share and delete as allowed.
 */
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, BarChart3, Download, Pencil, Share2, Trash2 } from "lucide-react";
import { saveFile } from "@/lib/api/client";
import { errorMessage, isApiError } from "@/lib/api/errors";
import { customReportsApi, topCounts, type ExportFormat, type ReportSummary } from "@/lib/reports/custom-reports";
import { useDeleteReport, useReport, useReportRun, useReportSummary } from "@/lib/queries/custom-reports";
import { formatDateTime } from "@/lib/format";
import { Alert, EmptyState, ErrorState, LoadingBlock } from "@/app/components/ui/feedback";
import { ConfirmDialog, SearchInput, btnDanger, btnPrimary, btnSecondary } from "@/app/admin/components/adminUi";
import ReportTable from "./ReportTable";
import ShareDialog from "./ShareDialog";

export default function ReportViewer({ id, base, openShare = false }: { id: string; base: string; openShare?: boolean }) {
  const router = useRouter();
  const report = useReport(id);
  const [page, setPage] = useState(1);
  // Search the report (owner 2026-12-26: "on the report I should be able to search anyone").
  const [search, setSearch] = useState("");
  const run = useReportRun(id, page, search);
  const remove = useDeleteReport();
  const [sharing, setSharing] = useState(false);
  // Arriving from Registration data's "Share with people" (?share=1): the sharing opens once the report is loaded.
  const [shareOpened, setShareOpened] = useState(false);
  if (openShare && !shareOpened && report.data?.myAccess.manage) { setShareOpened(true); setSharing(true); }
  const [deleting, setDeleting] = useState(false);
  // The summary is hidden until someone asks for it (owner 2026-12-26); read only then.
  const [showSummary, setShowSummary] = useState(false);
  const summary = useReportSummary(id, report.isSuccess && showSummary);
  const [exporting, setExporting] = useState<ExportFormat | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  async function exportAs(format: ExportFormat) {
    setExporting(format);
    setProblem(null);
    try {
      saveFile(await customReportsApi.export(id, format));
    } catch (err) {
      setProblem(isApiError(err) && err.code === "EXPORT_TOO_LARGE" ? "This report has more than 20 000 rows. Add a filter, then export again." : errorMessage(err));
    } finally {
      setExporting(null);
    }
  }

  const back = (
    <Link href={base} className="mb-4 inline-flex items-center gap-1.5 text-xs font-medium text-brand hover:underline">
      <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" /> All reports
    </Link>
  );
  if (report.isPending) return <>{back}<LoadingBlock /></>;
  if (report.isError) return <>{back}{isApiError(report.error) && report.error.status === 404 ? <EmptyState title="Report not found" description="It does not exist, was deleted, or is not shared with you." /> : <ErrorState error={report.error} onRetry={() => report.refetch()} />}</>;
  const r = report.data;

  return (
    <div data-testid="report-viewer">
      {back}
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">{r.name}</h1>
          {r.description && <p className="mt-1 text-sm text-gray-600">{r.description}</p>}
          <p className="mt-1 text-xs text-gray-500">Updated {formatDateTime(r.updatedAt)}{r.createdBy && ` · created by ${r.createdBy.firstName} ${r.createdBy.lastName}`}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {r.myAccess.download && (
            <>
              <button type="button" className={btnSecondary} disabled={!!exporting} onClick={() => void exportAs("csv")} data-testid="export-csv"><Download className="h-3.5 w-3.5" aria-hidden="true" /> {exporting === "csv" ? "Exporting…" : "CSV"}</button>
              <button type="button" className={btnSecondary} disabled={!!exporting} onClick={() => void exportAs("xlsx")} data-testid="export-xlsx"><Download className="h-3.5 w-3.5" aria-hidden="true" /> {exporting === "xlsx" ? "Exporting…" : "Excel"}</button>
              <button type="button" className={btnSecondary} disabled={!!exporting} onClick={() => void exportAs("pdf")} data-testid="export-pdf"><Download className="h-3.5 w-3.5" aria-hidden="true" /> {exporting === "pdf" ? "Exporting…" : "PDF"}</button>
            </>
          )}
          {r.source === "REGISTRATION_VIEW" && r.myAccess.manage && (
            <Link href="/admin/registration-data" className={btnSecondary} data-testid="edit-in-registration-data"><Pencil className="h-3.5 w-3.5" aria-hidden="true" /> Change it in Registration data</Link>
          )}
          {r.myAccess.edit && <Link href={`${base}/${id}/edit`} className={btnSecondary} data-testid="edit-report"><Pencil className="h-3.5 w-3.5" aria-hidden="true" /> Edit</Link>}
          {r.myAccess.manage && <button type="button" className={btnPrimary} onClick={() => setSharing(true)} data-testid="share-report"><Share2 className="h-3.5 w-3.5" aria-hidden="true" /> Share</button>}
          {r.myAccess.manage && <button type="button" className={btnDanger} onClick={() => setDeleting(true)}><Trash2 className="h-3.5 w-3.5" aria-hidden="true" /> Delete</button>}
        </div>
      </div>
      {!r.myAccess.download && <p className="mb-3 text-xs text-gray-600" data-testid="report-view-only">You can view this report; downloading is not allowed.</p>}
      {problem && <div className="mb-3"><Alert tone="error">{problem}</Alert></div>}
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <div className="w-full max-w-md" data-testid="report-search">
          <SearchInput value={search} onChange={(v) => { setSearch(v); setPage(1); }} placeholder="Search by name, school, username…" label="Search this report" />
        </div>
        <button type="button" className={btnSecondary} aria-expanded={showSummary} aria-controls="report-summary-area" onClick={() => setShowSummary((v) => !v)} data-testid="report-summary-toggle">
          <BarChart3 className="h-4 w-4" aria-hidden="true" /> {showSummary ? "Hide summary" : "Show summary"}
        </button>
      </div>
      <div id="report-summary-area">
        {showSummary && (summary.isPending ? <LoadingBlock label="Counting…" /> : summary.data && summary.data.groups.length > 0 ? <SummaryPanel summary={summary.data} /> : summary.data ? <p className="mb-3 text-sm text-gray-600">No summary for this report.</p> : null)}
      </div>
      {run.isPending ? <LoadingBlock /> : run.isError ? <ErrorState error={run.error} onRetry={() => run.refetch()} /> : <ReportTable data={run.data} page={page} onPage={setPage} busy={run.isFetching} />}
      {sharing && <ShareDialog reportId={id} onClose={() => setSharing(false)} />}
      {deleting && (
        <ConfirmDialog title="Delete this report?" body="It disappears for everyone it is shared with. Its history is kept." confirmLabel="Delete report" tone="danger"
          onClose={() => setDeleting(false)} onConfirm={async () => { await remove.mutateAsync(id); router.replace(base); }} />
      )}
    </div>
  );
}

/** The total and one compact card per summary group (its top values; the rest counted as "more"). */
function SummaryPanel({ summary }: { summary: ReportSummary }) {
  return (
    <section className="mb-4 rounded-2xl border border-gray-100 bg-white p-4 shadow-sm" aria-labelledby="report-summary-title" data-testid="report-summary">
      <div className="mb-3 flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h2 id="report-summary-title" className="text-sm font-bold text-gray-900">Summary</h2>
        <p className="text-xs text-gray-600"><span className="text-lg font-bold text-brand" data-testid="report-summary-total">{summary.total.toLocaleString("en")}</span> row{summary.total === 1 ? "" : "s"} in all</p>
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        {summary.groups.map((g) => {
          const { shown, more } = topCounts(g.counts);
          return (
            <div key={g.key} className="min-w-0 rounded-xl border border-gray-200 p-3" data-testid={`report-summary-${g.key}`}>
              <h3 className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-gray-500">{g.label}</h3>
              {shown.length === 0 ? <p className="text-xs text-gray-600">—</p> : (
                <ul className="space-y-1 text-xs">
                  {shown.map((c) => (
                    <li key={c.value} className="flex items-start justify-between gap-2">
                      <span className="min-w-0 break-words text-gray-800">{c.value || "—"}</span>
                      <span className="shrink-0 font-bold tabular-nums text-gray-900">{c.count.toLocaleString("en")}</span>
                    </li>
                  ))}
                </ul>
              )}
              {more > 0 && <p className="mt-1.5 text-[11px] text-gray-500">and {more} more</p>}
            </div>
          );
        })}
      </div>
    </section>
  );
}
