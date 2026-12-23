"use client";

/**
 * The public list of registered schools (owner 2026-12-08; the camp list's look 2026-12-22) and the "Registration
 * received" notice shown once after a school registers. The list shows school facts only: name, code, place and date —
 * never the status (owner 2026-12-22), people, numbers or bank details.
 */
import { LIST_PAGE_SIZE } from "@/lib/list-page-size";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useQuery, keepPreviousData } from "@tanstack/react-query";
import { CheckCircle2, ChevronLeft, ChevronRight, School, Search, SlidersHorizontal, X } from "lucide-react";
import { competitionsPublicApi, type RegisteredSchool } from "@/lib/api/competitions";
import { errorMessage, isApiError } from "@/lib/api/errors";
import { REGISTRATION_STATUS_LABEL, formatDateTime, registeredDayParts, registeredSchoolsShowing, schoolInitials } from "@/lib/competitions/rules";
import type { JustRegistered } from "@/lib/competitions/just-registered";
import { useSchoolLocations } from "@/lib/queries/school-directory";
import { Alert, LoadingBlock } from "@/app/components/ui/feedback";

/** Owner 2026-12-23: at most 15 schools at a time, with Previous / Next. */
const PAGE_SIZE = LIST_PAGE_SIZE;

export function JustRegisteredNotice({ receipt, onClose }: { receipt: JustRegistered; onClose: () => void }) {
  const c = receipt.counts;
  return (
    <section className="relative rounded-xl border border-brand/30 bg-brand-light p-4 sm:p-5 text-gray-900" role="status" aria-labelledby="just-registered-title" data-testid="competition-confirmation">
      <button type="button" onClick={onClose} aria-label="Close this message" className="absolute right-2 top-2 inline-flex h-10 w-10 items-center justify-center rounded-lg text-gray-600 hover:bg-white">
        <X className="h-4 w-4" aria-hidden="true" />
      </button>
      <div className="flex items-start gap-3 pr-10">
        <CheckCircle2 className="mt-0.5 h-6 w-6 flex-shrink-0 text-brand" aria-hidden="true" />
        <div>
          <h2 id="just-registered-title" className="text-lg font-bold">Registration received</h2>
          <p className="mt-1 text-sm">
            {receipt.schoolName} is registered{receipt.editionName ? ` for ${receipt.editionName}` : ""} — you can see it in the list below.
          </p>
        </div>
      </div>
      <div className="mt-4 rounded-lg border border-brand/30 bg-white p-3 text-center">
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-600">Your reference number</p>
        <p className="mt-1 break-all font-mono text-2xl font-bold text-brand-700" data-testid="competition-reference">{receipt.reference}</p>
        <p className="mt-1 text-xs text-slate-600">Keep it: quote it whenever you contact ROF about this registration. It is also in the confirmation e-mail.</p>
      </div>
      <dl className="mt-4 grid grid-cols-1 gap-2 text-sm sm:grid-cols-3">
        <div><dt className="text-xs text-gray-600">Submitted</dt><dd>{formatDateTime(receipt.submittedAt)}</dd></div>
        <div><dt className="text-xs text-gray-600">Status</dt><dd>{REGISTRATION_STATUS_LABEL[receipt.status as keyof typeof REGISTRATION_STATUS_LABEL] ?? receipt.status}</dd></div>
        <div><dt className="text-xs text-gray-600">Estimated students</dt><dd>P4–P6: {c.primaryP5P6} · S1–S3: {c.juniorS1S3} · S4–S5: {c.seniorS4S5}</dd></div>
      </dl>
      <p className="mt-4 text-sm font-semibold">What happens next</p>
      <ol className="mt-1 list-decimal space-y-1 pl-5 text-sm">
        <li>We have e-mailed a confirmation to you and to the coordinating teacher, with the competition information and the links to the competition resources. Please share the resources with your students.</li>
        <li>ROF reviews the registration and contacts you if anything needs correcting.</li>
        <li>The competition tests are e-mailed to the address given for receiving the tests, 2 days before the competition.</li>
        <li>You can tell us the final number of students later.</li>
      </ol>
      <p className="mt-4 text-sm">
        <Link href="/competitions/register" className="font-semibold text-brand underline">Register another school</Link>
      </p>
    </section>
  );
}

/** The registered schools of the current edition, searchable; `highlightCode` marks (and first searches for) one school. */
export function RegisteredSchoolsList({ highlightCode }: { highlightCode: string }) {
  const [text, setText] = useState(highlightCode);
  const [q, setQ] = useState(highlightCode);
  const [district, setDistrict] = useState("");
  const [page, setPage] = useState(1);
  // Owner 2026-12-22: the filters are hidden until "Filters" is tapped; a chosen district shows as a removable tag.
  const [showFilters, setShowFilters] = useState(false);
  useEffect(() => {
    const next = text.trim();
    if (next === q) return;
    const t = setTimeout(() => { setQ(next); setPage(1); }, 350);
    return () => clearTimeout(t);
  }, [text, q]);
  const chooseDistrict = (d: string) => { setDistrict(d); setPage(1); };
  const search = q.length >= 2 ? q : undefined;
  const list = useQuery({
    queryKey: ["competitions", "public", "registered-schools", search ?? "", district, page],
    queryFn: () => competitionsPublicApi.registeredSchools({ q: search, district: district || undefined, page, limit: PAGE_SIZE }),
    placeholderData: keepPreviousData,
    staleTime: 15_000,
  });
  const locations = useSchoolLocations();
  const data = list.data;
  const narrowed = !!search || !!district;
  const reset = () => { setText(""); setQ(""); setDistrict(""); setPage(1); };

  return (
    <section aria-label="Registered schools" className="space-y-4" data-testid="registered-schools">
      <div className="space-y-3">
        <div className="flex items-stretch gap-2">
          <label className="relative flex min-w-0 flex-1 items-center rounded-xl border border-slate-300 bg-white focus-within:border-brand focus-within:ring-2 focus-within:ring-brand-100 sm:max-w-xl sm:flex-initial sm:basis-[36rem]">
            <span className="sr-only">Search registered schools</span>
            <Search className="ml-3 h-5 w-5 shrink-0 text-slate-500" aria-hidden="true" />
            <input type="search" value={text} maxLength={80} onChange={(e) => setText(e.target.value)} placeholder="School name or code..."
              className="min-h-10 w-full border-0 bg-transparent px-2 py-2 text-sm text-slate-900 placeholder:text-slate-500 focus:outline-none focus:ring-0 [&::-webkit-search-cancel-button]:hidden" />
            {text && (
              <button type="button" aria-label="Clear search" onClick={() => { setText(""); setQ(""); setPage(1); }} className="mr-1 inline-flex h-10 w-10 items-center justify-center rounded-full text-slate-500 hover:bg-slate-100">
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </label>
          <button type="button" aria-expanded={showFilters} aria-controls="registered-schools-filters" onClick={() => setShowFilters((v) => !v)}
            className={`inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-xl border px-3 text-sm font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-brand ${showFilters ? "border-brand bg-brand text-white" : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"}`}>
            <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />Filters
            {district && <span className={`rounded-full px-1.5 text-[11px] ${showFilters ? "bg-white text-brand" : "bg-brand text-white"}`}>1</span>}
          </button>
        </div>
        {showFilters && (
          <div id="registered-schools-filters" className="rounded-xl border border-slate-200 bg-white p-3" data-testid="registered-schools-filters">
            <label className="block space-y-1.5">
              <span className="block text-[11px] font-semibold uppercase tracking-wide text-slate-500">District</span>
              <select value={district} onChange={(e) => chooseDistrict(e.target.value)} className="min-h-10 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand-100 sm:w-80">
                <option value="">All districts</option>
                {(locations.data ?? []).map((p) => (
                  <optgroup key={p.province} label={p.province}>
                    {p.districts.map((d) => <option key={d.district} value={d.district}>{d.district}</option>)}
                  </optgroup>
                ))}
              </select>
            </label>
          </div>
        )}
        {!showFilters && district && (
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => chooseDistrict("")} aria-label={`Remove the filter ${district}`}
              className="inline-flex min-h-8 items-center gap-1 rounded-full bg-brand-100 py-1 pl-3 pr-2 text-xs font-semibold text-brand-700 hover:bg-brand-200">
              {district}<X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        )}
        {data?.edition && (
          <div className="flex items-center justify-between gap-2">
            <p className="text-[13px] text-slate-600">{registeredSchoolsShowing(data.meta, data.data.length, narrowed)}</p>
            {narrowed && <button type="button" onClick={reset} className="text-xs font-semibold text-brand hover:underline">Show all registered schools</button>}
          </div>
        )}
      </div>

      {list.isLoading ? (
        <LoadingBlock label="Loading registered schools…" />
      ) : list.isError ? (
        <Alert tone="error">{isApiError(list.error) && list.error.status === 429 ? "Too many searches — please wait a minute, then try again." : errorMessage(list.error, "Couldn't load the list. Please try again.")}</Alert>
      ) : !data?.edition ? (
        <Alert tone="info">No competition is open for registration at the moment.</Alert>
      ) : data.data.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-slate-200 bg-white p-6 text-center">
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-500"><School className="h-6 w-6" aria-hidden="true" /></span>
          <div>
            <h3 className="text-base font-bold text-slate-900">{narrowed ? "No matching school" : "No school has registered yet"}</h3>
            <p className="mt-1 text-[13px] text-slate-600">{search ? `No registered school matches “${search}”.` : narrowed ? "No registered school in this district yet." : "Be the first: register your school."}</p>
          </div>
          {narrowed && <button type="button" onClick={reset} className="min-h-10 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-brand hover:bg-slate-50">Show all registered schools</button>}
        </div>
      ) : (
        <>
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <table className="w-full border-collapse text-left text-sm">
              <thead className="border-b border-slate-200 bg-brand-100">
                <tr className="text-[11px] font-semibold uppercase tracking-wide text-brand-900">
                  <th scope="col" className="hidden px-3 py-3 md:table-cell">#</th>
                  <th scope="col" className="py-3 pl-3 pr-1 md:px-3">School</th>
                  <th scope="col" className="hidden px-3 py-3 md:table-cell">Code</th>
                  <th scope="col" className="hidden px-3 py-3 md:table-cell">Province</th>
                  <th scope="col" className="hidden px-3 py-3 md:table-cell">District</th>
                  <th scope="col" className="hidden px-3 py-3 md:table-cell">Sector</th>
                  <th scope="col" className="px-1 py-3 md:hidden">Location</th>
                  <th scope="col" className="py-3 pl-1 pr-3 text-right md:px-3 md:text-left">Registered</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {data.data.map((s, i) => (
                  <Row key={`${s.schoolCode ?? s.schoolName}-${i}`} school={s} n={(data.meta.page - 1) * data.meta.limit + i + 1} mine={!!highlightCode && s.schoolCode === highlightCode} />
                ))}
              </tbody>
            </table>
          </div>
          {data.meta.totalPages > 1 && (
            <nav className="flex items-center justify-between gap-2" aria-label="Pages">
              <button type="button" disabled={page <= 1 || list.isFetching} onClick={() => setPage((p) => p - 1)}
                className="inline-flex min-h-10 items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 text-sm font-semibold text-brand disabled:border-slate-200 disabled:text-slate-400">
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />Previous
              </button>
              <span className="text-[13px] text-slate-600">Page {data.meta.page} of {data.meta.totalPages}</span>
              <button type="button" disabled={page >= data.meta.totalPages || list.isFetching} onClick={() => setPage((p) => p + 1)}
                className="inline-flex min-h-10 items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 text-sm font-semibold text-brand disabled:border-slate-200 disabled:text-slate-400">
                Next<ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </nav>
          )}
        </>
      )}
    </section>
  );
}

function Row({ school: s, n, mine }: { school: RegisteredSchool; n: number; mine: boolean }) {
  const when = registeredDayParts(s.submittedAt);
  return (
    <tr className={`align-middle ${mine ? "bg-brand-50 outline outline-2 -outline-offset-2 outline-brand" : "odd:bg-white even:bg-slate-50"}`} data-mine={mine || undefined}>
      <td className="hidden px-3 py-3 text-xs text-slate-400 md:table-cell">{n}</td>
      <td className="py-3 pl-3 pr-1 md:px-3">
        <div className="flex min-w-0 items-center gap-2 md:gap-3">
          <span aria-hidden="true" className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand-100 text-[10px] font-bold text-brand-700 md:h-9 md:w-9 md:text-xs">{schoolInitials(s.schoolName)}</span>
          <div className="flex min-w-0 flex-col">
            <span className="break-words text-xs font-semibold leading-snug text-slate-900 md:text-sm">{s.schoolName}</span>
            {s.schoolCode && <span className="text-[11px] text-slate-500 md:hidden">Code {s.schoolCode}</span>}
            {mine && <span className="mt-0.5 w-fit rounded-full bg-brand px-2 py-0.5 text-[10px] font-semibold text-white">Your school</span>}
          </div>
        </div>
      </td>
      <td className="hidden px-3 py-3 text-slate-700 md:table-cell">{s.schoolCode ?? "—"}</td>
      <td className="hidden px-3 py-3 text-slate-700 md:table-cell">{s.province}</td>
      <td className="hidden px-3 py-3 font-semibold text-brand-700 md:table-cell">{s.district}</td>
      <td className="hidden px-3 py-3 text-slate-700 md:table-cell">{s.sector}</td>
      <td className="px-1 py-3 md:hidden">
        <div className="flex flex-col">
          <span className="text-[11px] font-semibold text-brand-700">{s.district}</span>
          <span className="text-[11px] text-slate-500">{s.sector}</span>
        </div>
      </td>
      <td className="whitespace-nowrap py-3 pl-1 pr-3 text-right md:px-3 md:text-left">
        <div className="flex flex-col items-end md:hidden">
          <span className="text-[11px] font-semibold text-slate-900">{when.day}</span>
          <span className="text-[11px] text-slate-500">{when.year}</span>
        </div>
        <span className="hidden text-slate-700 md:inline">{when.day} {when.year}</span>
      </td>
    </tr>
  );
}
