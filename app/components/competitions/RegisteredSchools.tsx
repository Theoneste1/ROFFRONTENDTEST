"use client";

/**
 * The public list of registered schools (owner 2026-12-08) and the "Registration received" notice shown once after a
 * school registers. School facts only: name, code, place, status and date — never people, numbers or bank details.
 */
import { useState } from "react";
import Link from "next/link";
import { useQuery, keepPreviousData } from "@tanstack/react-query";
import { CheckCircle2, X } from "lucide-react";
import { competitionsPublicApi, type RegisteredSchool } from "@/lib/api/competitions";
import { errorMessage, isApiError } from "@/lib/api/errors";
import { REGISTRATION_STATUS_BADGE, REGISTRATION_STATUS_LABEL, formatDateTime, formatDay } from "@/lib/competitions/rules";
import type { JustRegistered } from "@/lib/competitions/just-registered";
import { SearchInput } from "@/app/admin/components/adminUi";
import Pagination from "@/app/components/ui/Pagination";
import { Alert, LoadingBlock } from "@/app/components/ui/feedback";

const PAGE_SIZE = 20;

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
  const [q, setQ] = useState(highlightCode);
  const [page, setPage] = useState(1);
  // SearchInput keeps its own text: a new key empties the box when "Show all" clears the search.
  const [box, setBox] = useState(0);
  const changeQ = (v: string) => {
    setQ(v);
    setPage(1);
  };
  const showAll = () => {
    changeQ("");
    setBox((b) => b + 1);
  };
  const search = q.trim().length >= 2 ? q.trim() : undefined;
  const list = useQuery({
    queryKey: ["competitions", "public", "registered-schools", search ?? "", page],
    queryFn: () => competitionsPublicApi.registeredSchools({ q: search, page, limit: PAGE_SIZE }),
    placeholderData: keepPreviousData,
    staleTime: 15_000,
  });
  const data = list.data;
  const edition = data?.edition?.name;

  return (
    <section aria-labelledby="registered-schools-title" className="mt-10" data-testid="registered-schools">
      <h2 id="registered-schools-title" className="text-xl font-bold text-slate-900">Registered schools</h2>
      <p className="mt-1 text-sm text-slate-600">
        {edition ? `Schools registered for ${edition}.` : "Schools registered for the current competition."} Search by school name or code.
      </p>
      <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-center">
        <div className="flex-1"><SearchInput key={box} value={q} onChange={changeQ} placeholder="School name or code" label="Search registered schools" /></div>
        {q && (
          <button type="button" onClick={showAll} className="min-h-11 rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-800 hover:bg-slate-50">
            Show all registered schools
          </button>
        )}
      </div>
      <div className="mt-4">
        {list.isLoading ? (
          <LoadingBlock label="Loading registered schools…" />
        ) : list.isError ? (
          <Alert tone="error">{isApiError(list.error) && list.error.status === 429 ? "Too many searches — please wait a minute, then try again." : errorMessage(list.error, "Couldn't load the list. Please try again.")}</Alert>
        ) : !data?.edition ? (
          <Alert tone="info">No competition is open for registration at the moment.</Alert>
        ) : data.data.length === 0 ? (
          <p className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700">
            {search ? `No registered school matches “${search}”.` : "No school has registered yet."}{" "}
            <Link href="/competitions/register" className="font-semibold text-brand underline">Register your school</Link>
          </p>
        ) : (
          <>
            <p className="mb-2 text-xs text-slate-600 tabular-nums">{data.meta.total} {data.meta.total === 1 ? "school" : "schools"}{search ? " found" : " registered"}</p>
            <ul className="divide-y divide-slate-200 overflow-hidden rounded-xl border border-slate-200 bg-white">
              {data.data.map((s, i) => <Row key={`${s.schoolCode ?? s.schoolName}-${i}`} school={s} mine={!!highlightCode && s.schoolCode === highlightCode} />)}
            </ul>
            <Pagination page={data.meta.page} totalPages={data.meta.totalPages} total={data.meta.total} pageSize={data.meta.limit} onPage={setPage} disabled={list.isFetching} />
          </>
        )}
      </div>
    </section>
  );
}

function Row({ school: s, mine }: { school: RegisteredSchool; mine: boolean }) {
  return (
    <li className={`flex flex-col gap-1 p-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4 ${mine ? "bg-brand-light ring-2 ring-inset ring-brand" : ""}`} data-mine={mine || undefined}>
      <div className="min-w-0">
        <p className="font-semibold text-slate-900 break-words">
          {s.schoolName}
          {mine && <span className="ml-2 rounded-full bg-brand px-2.5 py-0.5 align-middle text-[11px] font-medium text-white">Your school</span>}
        </p>
        <p className="text-xs text-slate-600">
          {s.schoolCode ? <span className="font-mono">{s.schoolCode}</span> : null}
          {s.schoolCode ? " · " : ""}
          {[s.sector, s.district, s.province].filter(Boolean).join(", ")}
        </p>
      </div>
      <div className="flex flex-shrink-0 items-center gap-3 text-xs text-slate-700">
        <span className={`rounded-full px-3 py-1 text-[11px] font-medium ${REGISTRATION_STATUS_BADGE[s.status] ?? "bg-gray-100 text-gray-600"}`}>{REGISTRATION_STATUS_LABEL[s.status] ?? s.status}</span>
        <span className="whitespace-nowrap">Registered {formatDay(s.submittedAt)}</span>
      </div>
    </li>
  );
}
