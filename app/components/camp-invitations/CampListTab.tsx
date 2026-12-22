"use client";

/**
 * RWANDA OLYMPIAD FOUNDATION DECEMBER CAMP LIST (owner 2026-12-22): every invited student with their picture, camp
 * (Mathematics, Physics or Computing), school, level, gender, whether they confirmed and their arrival; the staff list
 * also shows whether the signed parental form is uploaded. Layout from the owner's phone mockup (2026-12-22): a banner,
 * four tappable totals that filter, search, camp and answer chips, a compact three-column list (student · camp ·
 * status) and a WhatsApp contact card. Computers get the full table. Re-read every minute.
 */
import { useMemo, useState } from "react";
import { CalendarDays, CheckCircle2, ChevronLeft, ChevronRight, Clock, FileCheck2, MessageCircle, Search, SlidersHorizontal, UserSearch, X, XCircle } from "lucide-react";
import type { CampInvitationRow, CampResponse } from "@/lib/api/camp-invitations";
import type { PublicCampStudent } from "@/lib/api/public-camp-list";
import { LIST_PAGE_SIZE } from "@/lib/camp/journey-2026";
import { CAMP_CONTACT, arrivalOf, campListRows, campListTotals, levelText, type CampListAnswer } from "@/lib/camp-invitations/rules";
import { useCampList } from "@/lib/queries/camp-invitations";
import { useSession } from "@/lib/auth/session";
import { usePublicCampList } from "@/lib/queries/public-camp-list";
import { AvatarBadge } from "@/app/components/account/UserAvatar";
import { ErrorState, LoadingBlock } from "@/app/components/ui/feedback";

/** The owner's mockup: soft green / amber / red for the three answers; everything else is the ROF blue and greys. */
const STATUS_TONE: Readonly<Record<CampResponse, string>> = {
  ATTENDING: "bg-green-100 text-green-900",
  PENDING: "bg-amber-100 text-amber-900",
  DECLINED: "bg-red-100 text-red-900",
};
const STATUS_NUMBER: Readonly<Record<"ALL" | CampResponse, string>> = {
  ALL: "text-brand-700", ATTENDING: "text-green-700", PENDING: "text-amber-700", DECLINED: "text-red-700",
};
const STATUS_TEXT: Readonly<Record<CampResponse, string>> = { ATTENDING: "Confirmed", PENDING: "Not yet", DECLINED: "Not coming" };
const STATUS_ICON = { ATTENDING: CheckCircle2, PENDING: Clock, DECLINED: XCircle } as const;
const GENDER: Readonly<Record<string, string>> = { FEMALE: "Female", MALE: "Male" };
const GENDER_SHORT: Readonly<Record<string, string>> = { FEMALE: "F", MALE: "M" };
const SUBJECT_SHORT: Readonly<Record<string, string>> = { Mathematics: "Math" };

/** One line of the list, from the staff list or the public one. */
export interface CampListItem {
  id: string; studentName: string; username: string | null; subject: string; schoolName: string | null; gradeLevel: string | null;
  gender: "FEMALE" | "MALE" | null; response: CampResponse; arrivalDate: string | null; arrivalTime: string | null; arrivalPeriod: string | null;
  formUploaded: boolean;
  /** Staff: the signed-in picture route of the student; public: the public picture link, or null (initials). */
  picture: { kind: "account"; studentId: string } | { kind: "public"; url: string } | null;
}

export function fromStaffRow(r: CampInvitationRow): CampListItem {
  return {
    id: r.id, studentName: r.studentName, username: r.username, subject: r.subject, schoolName: r.schoolName, gradeLevel: r.gradeLevel ?? null,
    gender: r.gender, response: r.response, arrivalDate: r.arrivalDate, arrivalTime: r.arrivalTime, arrivalPeriod: r.arrivalPeriod,
    formUploaded: !!r.parentalForm?.uploaded, picture: { kind: "account", studentId: r.studentId },
  };
}
export function fromPublicRow(r: PublicCampStudent): CampListItem {
  return {
    id: r.id, studentName: r.studentName, username: null, subject: r.subject, schoolName: r.schoolName, gradeLevel: r.gradeLevel,
    gender: r.gender, response: r.response, arrivalDate: r.arrivalDate, arrivalTime: r.arrivalTime, arrivalPeriod: r.arrivalPeriod,
    formUploaded: false, picture: r.pictureUrl ? { kind: "public", url: r.pictureUrl } : null,
  };
}

function nameParts(name: string) {
  const [firstName, ...rest] = name.trim().split(/\s+/);
  return { firstName, lastName: rest.join(" ") };
}
function initials(name: string) {
  const { firstName, lastName } = nameParts(name);
  return `${firstName?.[0] ?? ""}${lastName?.[0] ?? ""}`.toUpperCase();
}

function Avatar({ r, small = false }: { r: CampListItem; small?: boolean }) {
  const [broken, setBroken] = useState(false);
  const box = small ? "h-7 w-7 text-[10px]" : "h-10 w-10 text-xs";
  if (r.picture?.kind === "account") {
    return <AvatarBadge user={{ ...nameParts(r.studentName), username: r.username, id: r.picture.studentId, avatarUrl: `/api/v1/users/${r.picture.studentId}/avatar` }} size={small ? "xs" : "md"} light />;
  }
  if (r.picture?.kind === "public" && !broken) {
    // eslint-disable-next-line @next/next/no-img-element -- a public picture served by the backend through the /api proxy
    return <img src={r.picture.url} alt="" onError={() => setBroken(true)} className={`${box} flex-shrink-0 rounded-full bg-slate-200 object-cover`} />;
  }
  return <span aria-hidden="true" className={`${box} inline-flex flex-shrink-0 items-center justify-center rounded-full bg-brand-100 font-bold text-brand-700`}>{initials(r.studentName)}</span>;
}

function StatusBadge({ r }: { r: CampListItem }) {
  const Icon = STATUS_ICON[r.response];
  return (
    <span role="status" className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-semibold sm:text-xs ${STATUS_TONE[r.response]}`}>
      <Icon className="h-3 w-3 sm:h-3.5 sm:w-3.5" aria-hidden="true" />{STATUS_TEXT[r.response]}
    </span>
  );
}
function FormBadge({ r }: { r: CampListItem }) {
  if (r.response === "DECLINED") return <span className="text-sm text-slate-400">—</span>;
  return r.formUploaded
    ? <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-brand-100 px-2 py-0.5 text-xs font-semibold text-brand-700"><FileCheck2 className="h-3.5 w-3.5" aria-hidden="true" />Uploaded</span>
    : <span className="inline-flex items-center whitespace-nowrap rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700">Not yet</span>;
}

/** "26 Dec, 10:00" (or the arrival period); null unless the student will attend. */
function arrivalShort(r: CampListItem): string | null {
  if (r.response !== "ATTENDING" || !r.arrivalDate) return null;
  const d = new Date(`${r.arrivalDate}T12:00:00Z`);
  if (Number.isNaN(d.getTime())) return arrivalOf(r);
  const day = d.toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
  const when = r.arrivalTime ?? r.arrivalPeriod;
  return when ? `${day}, ${when}` : day;
}
/** "Sat 26 Dec, 10:00" for the computer table; "—" unless the student will attend. */
function arrivalLong(r: CampListItem): string {
  if (r.response !== "ATTENDING" || !r.arrivalDate) return "—";
  const d = new Date(`${r.arrivalDate}T12:00:00Z`);
  if (Number.isNaN(d.getTime())) return arrivalOf(r);
  const day = d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
  const when = r.arrivalTime ?? r.arrivalPeriod;
  return when ? `${day}, ${when}` : day;
}
const UNDER_STATUS: Readonly<Record<CampResponse, string>> = { ATTENDING: "", PENDING: "Awaiting", DECLINED: "Declined" };

function Stat({ label, value, active, tone, onClick }: { label: string; value: number; active: boolean; tone: string; onClick: () => void }) {
  return (
    <button type="button" aria-pressed={active} onClick={onClick}
      className={`flex h-full flex-col items-center justify-center gap-1 rounded-xl border bg-white px-1 py-2 text-center transition hover:border-brand focus:outline-none focus-visible:ring-2 focus-visible:ring-brand sm:py-4 ${active ? "border-brand" : "border-slate-200"}`}>
      <span className={`text-xl font-bold leading-none tabular-nums sm:text-3xl ${tone}`}>{value}</span>
      <span className="text-[11px] font-semibold leading-tight text-slate-600 sm:text-sm">{label}</span>
    </button>
  );
}

function Chips<T extends string>({ label, options, value, onChange, scroll = false }: { label: string; options: { value: T; label: string }[]; value: T; onChange: (v: T) => void; scroll?: boolean }) {
  return (
    <div role="group" aria-label={label} className={`flex items-center gap-2 ${scroll ? "overflow-x-auto [scrollbar-width:none] sm:flex-wrap" : "flex-wrap"}`}>
      {options.map((o) => (
        <button key={o.value} type="button" aria-pressed={value === o.value} onClick={() => onChange(o.value)}
          className={`shrink-0 whitespace-nowrap rounded-full border px-3 py-1 text-xs font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-brand ${value === o.value ? "border-brand bg-brand text-white" : "border-slate-300 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900"}`}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** "Questions about the camp?" card with Theoneste's WhatsApp (owner 2026-12-22). */
function CampContactCard() {
  return (
    <article className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm" data-testid="camp-contact">
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-100 text-brand-700"><MessageCircle className="h-5 w-5" aria-hidden="true" /></span>
        <div>
          <h3 className="text-base font-bold text-slate-900">Questions about the camp?</h3>
          <p className="mt-0.5 text-[13px] leading-snug text-slate-600">Contact {CAMP_CONTACT.name} on WhatsApp for arrival or invitation questions.</p>
        </div>
      </div>
      <div className="flex items-center justify-between gap-3 border-t border-slate-100 pt-3">
        <span className="text-sm font-semibold text-slate-900">{CAMP_CONTACT.phone}</span>
        <a href={CAMP_CONTACT.whatsapp} target="_blank" rel="noopener noreferrer"
          className="inline-flex items-center gap-2 rounded-lg bg-brand-100 px-3 py-2 text-xs font-semibold text-brand-700 hover:bg-brand-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand">
          <MessageCircle className="h-4 w-4" aria-hidden="true" />WhatsApp
        </a>
      </div>
    </article>
  );
}

/** The staff Camp list (Camps → Camp list). */
export default function CampListTab() {
  const list = useCampList();
  // Owner 2026-12-22: the totals are for Administrators and Super Administrators only.
  const { role } = useSession();
  const showTotals = role === "ADMIN" || role === "SUPER_ADMIN";
  const items = useMemo(() => list.data?.map(fromStaffRow), [list.data]);
  if (list.isPending) return <LoadingBlock label="Loading the camp list…" />;
  if (list.isError) return <ErrorState error={list.error} title="Couldn't load the camp list" onRetry={() => list.refetch()} />;
  return <CampListView items={items ?? []} showTotals={showTotals} />;
}

/** The public December Camp list (Competitions → Camp → December 2026 List), no sign-in. */
export function PublicCampListView() {
  const list = usePublicCampList(2026);
  const items = useMemo(() => list.data?.students.map(fromPublicRow), [list.data]);
  if (list.isPending) return <LoadingBlock label="Loading the camp list…" />;
  if (list.isError) return <ErrorState error={list.error} title="Couldn't load the camp list" onRetry={() => list.refetch()} />;
  return <CampListView items={items ?? []} showForms={false} showTotals={false} />;
}

/**
 * showForms false (the public list, owner 2026-12-22): nothing about the parental form.
 * showTotals false (the public list, owner 2026-12-22): no numbers — the totals are for Admins and Super Admins only.
 */
export function CampListView({ items, showForms = true, showTotals = true }: { items: CampListItem[]; showForms?: boolean; showTotals?: boolean }) {
  const [subject, setSubject] = useState("ALL");
  const [answer, setAnswer] = useState<CampListAnswer>("ALL");
  const [search, setSearch] = useState("");
  // Owner 2026-12-22: the camp and answer filters are hidden until "Filters" is tapped; chosen ones show as tags.
  const [showFilters, setShowFilters] = useState(false);
  const all = items;
  const subjects = useMemo(() => [...new Set(all.map((r) => r.subject))].sort(), [all]);
  const rows = useMemo(() => campListRows(all, { subject, answer, search }), [all, subject, answer, search]);
  // Owner 2026-12-23: at most 15 students at a time, with Previous / Next; back to the first page when the filters change.
  const [page, setPage] = useState(0);
  const filterKey = `${subject}|${answer}|${search}`;
  const [pageKey, setPageKey] = useState(filterKey);
  if (pageKey !== filterKey) { setPageKey(filterKey); setPage(0); }
  const pages = Math.max(1, Math.ceil(rows.length / LIST_PAGE_SIZE));
  const current = Math.min(page, pages - 1);
  const start = current * LIST_PAGE_SIZE;
  const pageRows = rows.slice(start, start + LIST_PAGE_SIZE);
  const totals = campListTotals(subject === "ALL" ? all : all.filter((r) => r.subject === subject));
  const filtered = subject !== "ALL" || answer !== "ALL" || search.trim() !== "";
  const reset = () => { setSubject("ALL"); setAnswer("ALL"); setSearch(""); };
  const ANSWER_LABEL: Record<CampResponse, string> = { ATTENDING: "Confirmed", PENDING: "Not yet", DECLINED: "Not coming" };
  const activeTags = [
    ...(subject !== "ALL" ? [{ key: "subject", label: subject, clear: () => setSubject("ALL") }] : []),
    ...(answer !== "ALL" ? [{ key: "answer", label: ANSWER_LABEL[answer], clear: () => setAnswer("ALL") }] : []),
  ];

  return (
    <div className="space-y-4" data-testid="camp-list">
      <header className="overflow-hidden rounded-2xl bg-brand p-5 text-white shadow-sm sm:p-8">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1 rounded-full bg-brand-700 px-2 py-1 text-[11px] font-semibold uppercase tracking-wide">
            <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />December 2026
          </span>
          {showTotals && <span className="text-xs font-semibold text-brand-100">{totals.confirmed} / {totals.invited} Confirmed</span>}
        </div>
        <h2 className="mt-3 text-xl font-bold leading-tight sm:text-3xl">
          <span className="sm:hidden">December Camp List</span>
          <span className="hidden uppercase tracking-wide sm:inline">Rwanda Olympiad Foundation December Camp List</span>
        </h2>
        <p className="mt-1 text-[13px] text-brand-100 sm:text-sm">
          <span className="sm:hidden">Rwanda Olympiad Foundation · </span>Mathematics, Physics &amp; Computing
        </p>
      </header>

      {showTotals && (
        <section aria-label="Camp attendance summary" className="grid grid-cols-4 gap-2 sm:gap-3">
          <Stat label="Invited" value={totals.invited} active={answer === "ALL"} tone={STATUS_NUMBER.ALL} onClick={() => setAnswer("ALL")} />
          <Stat label="Confirmed" value={totals.confirmed} active={answer === "ATTENDING"} tone={STATUS_NUMBER.ATTENDING} onClick={() => setAnswer("ATTENDING")} />
          <Stat label="Pending" value={totals.notYet} active={answer === "PENDING"} tone={STATUS_NUMBER.PENDING} onClick={() => setAnswer("PENDING")} />
          <Stat label="Declined" value={totals.declined} active={answer === "DECLINED"} tone={STATUS_NUMBER.DECLINED} onClick={() => setAnswer("DECLINED")} />
        </section>
      )}

      <section aria-label="Search and filter students" className="space-y-3">
        <div className="flex items-stretch gap-2">
        <label className="relative flex min-w-0 flex-1 items-center rounded-xl sm:max-w-xl sm:flex-initial sm:basis-[36rem] border border-slate-300 bg-white focus-within:border-brand focus-within:ring-2 focus-within:ring-brand-100">
          <span className="sr-only">Search by name or school</span>
          <Search className="ml-3 h-5 w-5 shrink-0 text-slate-500" aria-hidden="true" />
          <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by name or school..."
            className="w-full border-0 bg-transparent px-2 py-2 text-sm text-slate-900 placeholder:text-slate-500 sm:py-1.5 focus:outline-none focus:ring-0 [&::-webkit-search-cancel-button]:hidden" />
          {search && (
            <button type="button" aria-label="Clear search" onClick={() => setSearch("")} className="mr-1 inline-flex h-8 w-8 items-center justify-center rounded-full text-slate-500 hover:bg-slate-100">
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </label>
        <button type="button" aria-expanded={showFilters} aria-controls="camp-list-filters" onClick={() => setShowFilters((v) => !v)}
          className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl border px-3 text-sm font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-brand ${showFilters ? "border-brand bg-brand text-white" : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"}`}>
          <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />Filters
          {activeTags.length > 0 && <span className={`rounded-full px-1.5 text-[11px] ${showFilters ? "bg-white text-brand" : "bg-brand text-white"}`}>{activeTags.length}</span>}
        </button>
        </div>
        {showFilters && (
          <div id="camp-list-filters" className="space-y-3 rounded-xl border border-slate-200 bg-white p-3" data-testid="camp-list-filters">
            <div className="space-y-1.5">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Camp</p>
              <Chips label="Filter by camp" value={subject} onChange={setSubject} options={[{ value: "ALL", label: "All camps" }, ...subjects.map((s) => ({ value: s, label: s }))]} />
            </div>
            <div className="space-y-1.5">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Answer</p>
              <Chips label="Filter by answer" value={answer} onChange={setAnswer} options={[
                { value: "ALL", label: "Everyone" }, { value: "ATTENDING", label: "Confirmed" }, { value: "PENDING", label: "Not yet" }, { value: "DECLINED", label: "Not coming" },
              ]} />
            </div>
          </div>
        )}
        {!showFilters && activeTags.length > 0 && (
          <div className="flex flex-wrap gap-2" data-testid="camp-list-active-filters">
            {activeTags.map((t) => (
              <button key={t.key} type="button" onClick={t.clear} aria-label={`Remove the filter ${t.label}`}
                className="inline-flex items-center gap-1 rounded-full bg-brand-100 py-1 pl-3 pr-2 text-xs font-semibold text-brand-700 hover:bg-brand-200">
                {t.label}<X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            ))}
          </div>
        )}
        <div className="flex items-center justify-between gap-2">
          {showTotals ? (
            <p className="text-[13px] text-slate-600">
              Showing {rows.length} of {all.length} students{showForms && <> · {totals.forms} parental {totals.forms === 1 ? "form" : "forms"} uploaded</>}
            </p>
          ) : <span />}
          {filtered && <button type="button" onClick={reset} className="text-xs font-semibold text-brand hover:underline">Reset filters</button>}
        </div>
      </section>

      {rows.length === 0 ? (
        <section className="flex flex-col items-center gap-3 rounded-2xl border border-slate-200 bg-white p-6 text-center">
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-500"><UserSearch className="h-6 w-6" aria-hidden="true" /></span>
          <div>
            <h3 className="text-base font-bold text-slate-900">No matching students</h3>
            <p className="mt-1 text-[13px] text-slate-600">Try clearing your search or choosing another camp or answer.</p>
          </div>
          <button type="button" onClick={reset} className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-brand hover:bg-slate-50">Reset all filters</button>
        </section>
      ) : (
        <>
          {/* Computers and tablets: the full table. */}
          <div className="hidden overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm md:block">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm" data-testid="camp-list-table">
                <thead>
                  <tr className="bg-brand-100 text-[11px] font-semibold uppercase tracking-wide text-brand-900">
                    {["#", "Student", "Camp", "School", "Level", "Gender", "Confirmed", "Arrival", ...(showForms ? ["Parental form"] : [])].map((h) => (
                      <th key={h} scope="col" className="whitespace-nowrap border-b border-slate-200 px-3 py-3">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {pageRows.map((r, i) => (
                    <tr key={r.id} className="align-middle odd:bg-white even:bg-slate-50 hover:bg-brand-50">
                      <td className="px-3 py-3 text-xs tabular-nums text-slate-400">{start + i + 1}</td>
                      <td className="px-3 py-3">
                        <div className="flex items-center gap-3">
                          <Avatar r={r} />
                          <div className="min-w-0">
                            <p className="font-semibold text-slate-900">{r.studentName}</p>
                            {r.username && <p className="text-xs text-slate-500">@{r.username}</p>}
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-3 font-semibold text-brand-700">{r.subject}</td>
                      <td className="max-w-[16rem] px-3 py-3 text-slate-700">{r.schoolName ?? <span className="italic text-slate-500">School not listed</span>}</td>
                      <td className="whitespace-nowrap px-3 py-3 text-slate-700">{levelText(r)}</td>
                      <td className="px-3 py-3 text-slate-700">{r.gender ? GENDER[r.gender] : "—"}</td>
                      <td className="px-3 py-3"><StatusBadge r={r} /></td>
                      <td className="whitespace-nowrap px-3 py-3 text-slate-700">{arrivalLong(r)}</td>
                      {showForms && <td className="px-3 py-3"><FormBadge r={r} /></td>}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Phones (owner mockup 2026-12-22): student · camp · status, one compact row each. */}
          <section aria-label="Invited students" className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm md:hidden">
            <table className="w-full border-collapse text-left" data-testid="camp-list-cards">
              <thead className="border-b border-slate-200 bg-brand-100">
                <tr className="text-[11px] font-semibold uppercase tracking-wide text-brand-900">
                  <th scope="col" className="py-3 pl-3 pr-1">Student</th>
                  <th scope="col" className="px-1 py-3">Camp</th>
                  <th scope="col" className="py-3 pl-1 pr-3 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {pageRows.map((r) => {
                  const when = arrivalShort(r);
                  return (
                    <tr key={r.id} className="align-middle odd:bg-white even:bg-slate-50">
                      <td className="py-3 pl-3 pr-1">
                        <div className="flex min-w-0 items-center gap-2">
                          <Avatar r={r} small />
                          <div className="flex min-w-0 flex-col">
                            <span className="text-xs font-semibold leading-snug text-slate-900">{r.studentName}</span>
                            {r.schoolName
                              ? <span className="text-[11px] leading-snug text-slate-500">{r.schoolName}</span>
                              : <span className="text-[11px] italic leading-snug text-slate-500">School not listed</span>}
                          </div>
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-1 py-3">
                        <div className="flex flex-col">
                          <span className="text-[11px] font-semibold text-brand-700">{SUBJECT_SHORT[r.subject] ?? r.subject}</span>
                          <span className="text-[11px] text-slate-500">{levelText(r)}{r.gender ? ` · ${GENDER_SHORT[r.gender]}` : ""}</span>
                        </div>
                      </td>
                      <td className="whitespace-nowrap py-3 pl-1 pr-3 text-right">
                        <div className="flex flex-col items-end gap-1">
                          <StatusBadge r={r} />
                          <span className={`text-[11px] text-slate-500 ${when ? "font-medium text-slate-700" : ""}`}>{when ?? UNDER_STATUS[r.response]}</span>
                          {showForms && r.response !== "DECLINED" && (
                            <span className={`text-[10px] font-semibold ${r.formUploaded ? "text-brand-700" : "text-slate-500"}`}>{r.formUploaded ? "Form uploaded" : "Form not yet"}</span>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </section>
          {pages > 1 && (
            <nav className="flex items-center justify-between gap-2" aria-label="Pages">
              <button type="button" disabled={current === 0} onClick={() => setPage(current - 1)}
                className="inline-flex min-h-10 items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 text-sm font-semibold text-brand disabled:border-slate-200 disabled:text-slate-400">
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />Previous
              </button>
              <span className="text-[13px] text-slate-600">Page {current + 1} of {pages}</span>
              <button type="button" disabled={current >= pages - 1} onClick={() => setPage(current + 1)}
                className="inline-flex min-h-10 items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 text-sm font-semibold text-brand disabled:border-slate-200 disabled:text-slate-400">
                Next<ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </nav>
          )}
        </>
      )}
      <CampContactCard />
    </div>
  );
}
