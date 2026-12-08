"use client";

/**
 * The competition resources library (students, teachers; coaches and staff who only browse): the published resources
 * of one category (Primary School / Juniors / Seniors), filtered by subject, year, type and a search, grouped by
 * subject then year. Each card: title, type, year, edition (amendment C), description, and the Question paper and
 * Marking guide downloads ("No marking guide" when there is none). The backend returns published resources only.
 */
import { useState } from "react";
import Link from "next/link";
import { ChevronRight, Download, FileText } from "lucide-react";
import { competitionResourcesApi, type CompetitionCategory, type CompetitionResource } from "@/lib/api/competitions";
import { saveFile, type DownloadedFile } from "@/lib/api/client";
import { errorMessage } from "@/lib/api/errors";
import { usePublishedResources, useResourceFilterOptions } from "@/lib/queries/competitions";
import { CATEGORIES, CATEGORY_LABEL, RESOURCE_TYPES, RESOURCE_TYPE_LABEL, SUBJECTS, SUBJECT_LABEL } from "@/lib/competitions/rules";
import { groupResources } from "@/lib/competitions/resources";
import { EmptyState, ErrorState, LoadingBlock, Spinner } from "@/app/components/ui/feedback";
import Pagination from "@/app/components/ui/Pagination";
import { SearchInput } from "@/app/admin/components/adminUi";

const LIMIT = 50;

export default function CompetitionResourceLibrary({ category, hrefFor }: { category: CompetitionCategory; hrefFor: (c: CompetitionCategory) => string }) {
  const [subject, setSubject] = useState("");
  const [year, setYear] = useState("");
  const [type, setType] = useState("");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const options = useResourceFilterOptions(category, true);
  const list = usePublishedResources({ category, subject, type, academicYear: year, q, page, limit: LIMIT }, true);
  const set = (fn: (v: string) => void) => (v: string) => {
    fn(v);
    setPage(1);
  };
  const subjects = options.data?.subjects?.length ? options.data.subjects : SUBJECTS;
  const types = options.data?.types?.length ? options.data.types : RESOURCE_TYPES;
  const years = options.data?.years ?? [];
  const filtered = !!(subject || year || type || q);
  const items = list.data?.data ?? [];

  return (
    <div className="min-h-screen bg-gray-50 p-4 sm:p-6 md:p-10 text-gray-800">
      <nav aria-label="Breadcrumb" className="mb-2 text-sm text-gray-600">
        <ol className="flex flex-wrap items-center gap-1">
          <li>Competitions</li>
          <li aria-hidden="true"><ChevronRight className="h-3.5 w-3.5" /></li>
          <li>Resources</li>
          <li aria-hidden="true"><ChevronRight className="h-3.5 w-3.5" /></li>
          <li aria-current="page" className="font-semibold text-gray-900">{CATEGORY_LABEL[category]}</li>
        </ol>
      </nav>
      <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 tracking-tight">{CATEGORY_LABEL[category]} resources</h1>
      <p className="mt-1 text-sm text-gray-600">Model questions, past papers and other resources for the Mathematics, Physics and Computing competitions.</p>

      <div className="mt-5 flex gap-2 overflow-x-auto pb-1" role="tablist" aria-label="Category">
        {CATEGORIES.map((c) => (
          <Link
            key={c}
            href={hrefFor(c)}
            role="tab"
            aria-selected={c === category}
            className={`inline-flex min-h-10 items-center whitespace-nowrap rounded-full px-4 text-sm font-semibold transition-colors ${c === category ? "bg-brand text-white" : "bg-white text-gray-700 border border-gray-300 hover:bg-gray-100"}`}
          >
            {CATEGORY_LABEL[c]}
          </Link>
        ))}
      </div>

      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:flex lg:flex-wrap lg:items-end">
        <SearchInput value={q} onChange={set(setQ)} placeholder="Search titles and descriptions" label="Search resources" />
        <Select label="Subject" value={subject} onChange={set(setSubject)} options={subjects.map((s) => ({ value: s, label: SUBJECT_LABEL[s] ?? s }))} />
        <Select label="Year" value={year} onChange={set(setYear)} options={years.map((y) => ({ value: String(y), label: String(y) }))} />
        <Select label="Type" value={type} onChange={set(setType)} options={types.map((t) => ({ value: t, label: RESOURCE_TYPE_LABEL[t] ?? t }))} />
      </div>

      <div className="mt-6">
        {list.isPending ? (
          <LoadingBlock label="Loading resources…" />
        ) : list.isError ? (
          <ErrorState error={list.error} title="Couldn't load the resources" onRetry={() => void list.refetch()} />
        ) : items.length === 0 ? (
          <div className="rounded-2xl border border-gray-200 bg-white">
            <EmptyState
              title={filtered ? "No resource matches these filters" : `No ${CATEGORY_LABEL[category]} resources yet`}
              description={filtered ? "Clear a filter or try another search." : "Resources appear here as soon as ROF publishes them."}
            />
          </div>
        ) : (
          <div className="space-y-8">
            {groupResources(items).map((g) => (
              <section key={g.subject} aria-labelledby={`subject-${g.subject}`}>
                <h2 id={`subject-${g.subject}`} className="text-lg font-bold text-gray-900">{SUBJECT_LABEL[g.subject]}</h2>
                {g.years.map((y) => (
                  <div key={y.year} className="mt-3">
                    <h3 className="text-sm font-semibold uppercase tracking-wide text-gray-600">{y.year}</h3>
                    <ul className="mt-2 grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
                      {y.items.map((r) => (
                        <li key={r.id}>
                          <ResourceCard resource={r} />
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </section>
            ))}
            <Pagination page={page} totalPages={list.data?.meta.totalPages ?? 1} total={list.data?.meta.total} pageSize={LIMIT} onPage={setPage} disabled={list.isFetching} />
          </div>
        )}
      </div>
    </div>
  );
}

function Select({ label, value, onChange, options }: { label: string; value: string; onChange: (v: string) => void; options: { value: string; label: string }[] }) {
  return (
    <label className="flex flex-col gap-1 text-xs font-semibold text-gray-600">
      {label}
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="min-h-10 w-full rounded-lg border border-gray-300 bg-white px-3 text-sm font-medium text-gray-800 focus:outline-none focus:ring-2 focus:ring-brand/20 lg:w-48"
      >
        <option value="">All</option>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}

function ResourceCard({ resource: r }: { resource: CompetitionResource }) {
  return (
    <article className="flex h-full flex-col rounded-2xl border border-gray-200 bg-white p-4 shadow-sm" data-testid="competition-resource-card">
      <div className="flex flex-wrap items-center gap-2">
        <span className="rounded-full bg-brand-50 px-2.5 py-0.5 text-[11px] font-semibold text-brand-700">{RESOURCE_TYPE_LABEL[r.type] ?? r.type}</span>
        <span className="text-xs font-medium text-gray-600">{r.academicYear}</span>
        {r.edition && <span className="text-xs text-gray-600">· {r.edition.name}</span>}
      </div>
      <h4 className="mt-2 text-base font-bold text-gray-900 break-words">{r.title}</h4>
      {r.description && <p className="mt-1 text-sm text-gray-600 whitespace-pre-line break-words">{r.description}</p>}
      <div className="mt-auto flex flex-wrap gap-2 pt-4">
        <DownloadButton label="Question paper" fetchFile={() => competitionResourcesApi.questionPaper(r.id)} fallbackName={r.questionPaper?.name} />
        {r.markingGuide ? (
          <DownloadButton label="Marking guide" fetchFile={() => competitionResourcesApi.markingGuide(r.id)} fallbackName={r.markingGuide.name} />
        ) : (
          <span className="inline-flex min-h-10 items-center rounded-lg px-3 text-sm text-gray-500">No marking guide</span>
        )}
      </div>
    </article>
  );
}

/** A protected download (the bearer token is needed, so a button, not a link). */
export function DownloadButton({ label, fetchFile, fallbackName, variant = "primary" }: { label: string; fetchFile: () => Promise<DownloadedFile>; fallbackName?: string; variant?: "primary" | "secondary" }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function run() {
    setBusy(true);
    setError(null);
    try {
      const f = await fetchFile();
      saveFile({ ...f, filename: f.filename && !["question-paper", "marking-guide"].includes(f.filename) ? f.filename : fallbackName || f.filename });
    } catch (e) {
      setError(errorMessage(e, "Couldn't download this file."));
    } finally {
      setBusy(false);
    }
  }
  const style =
    variant === "primary"
      ? "bg-brand text-white hover:bg-brand-dark"
      : "border border-gray-300 bg-white text-gray-800 hover:bg-gray-100";
  return (
    <span className="inline-flex flex-col">
      <button type="button" onClick={run} disabled={busy} className={`inline-flex min-h-10 items-center gap-2 rounded-lg px-3 text-sm font-semibold transition-colors disabled:opacity-60 ${style}`}>
        {busy ? <Spinner className="h-4 w-4 !text-current" /> : label === "Question paper" ? <FileText className="h-4 w-4" aria-hidden="true" /> : <Download className="h-4 w-4" aria-hidden="true" />}
        {label}
      </button>
      {error && <span className="mt-1 text-[11px] text-red-600" role="alert">{error}</span>}
    </span>
  );
}
