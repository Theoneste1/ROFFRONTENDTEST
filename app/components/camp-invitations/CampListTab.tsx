"use client";

/**
 * RWANDA OLYMPIAD FOUNDATION DECEMBER CAMP LIST (owner 2026-12-22): every invited student with their picture, camp
 * (Mathematics, Physics or Computing), school, level, gender, whether they confirmed, their arrival and whether the
 * signed parental form is uploaded. A table on computers, one card per student on phones. Re-read every minute.
 */
import { useMemo, useState } from "react";
import { CheckCircle2, Clock, FileCheck2, Search, Users, XCircle } from "lucide-react";
import type { CampInvitationRow, CampResponse } from "@/lib/api/camp-invitations";
import type { PublicCampStudent } from "@/lib/api/public-camp-list";
import { CONFIRMED_LABEL, arrivalOf, campListRows, campListTotals, levelText, type CampListAnswer } from "@/lib/camp-invitations/rules";
import { useCampList } from "@/lib/queries/camp-invitations";
import { usePublicCampList } from "@/lib/queries/public-camp-list";
import { AvatarBadge } from "@/app/components/account/UserAvatar";
import { ErrorState, LoadingBlock } from "@/app/components/ui/feedback";
import { CampContact } from "@/app/components/camp-invitations/CampContact";

const SUBJECT_TONE: Readonly<Record<string, string>> = {
  Mathematics: "bg-blue-50 text-brand ring-blue-200",
  Physics: "bg-violet-50 text-violet-800 ring-violet-200",
  Computing: "bg-teal-50 text-teal-800 ring-teal-200",
};
const CONFIRMED_TONE: Readonly<Record<CampResponse, string>> = {
  ATTENDING: "bg-emerald-50 text-emerald-800 ring-emerald-200",
  DECLINED: "bg-red-50 text-red-800 ring-red-200",
  PENDING: "bg-amber-50 text-amber-900 ring-amber-200",
};
const pill = "inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ring-1";
const GENDER: Readonly<Record<string, string>> = { FEMALE: "Female", MALE: "Male" };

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
    formUploaded: r.parentalFormUploaded, picture: r.pictureUrl ? { kind: "public", url: r.pictureUrl } : null,
  };
}

function nameParts(name: string) {
  const [firstName, ...rest] = name.trim().split(/\s+/);
  return { firstName, lastName: rest.join(" ") };
}

function Avatar({ r }: { r: CampListItem }) {
  const [broken, setBroken] = useState(false);
  const person = { ...nameParts(r.studentName), username: r.username };
  if (r.picture?.kind === "account") return <AvatarBadge user={{ ...person, id: r.picture.studentId, avatarUrl: `/api/v1/users/${r.picture.studentId}/avatar` }} size="md" light />;
  if (r.picture?.kind === "public" && !broken) {
    // eslint-disable-next-line @next/next/no-img-element -- a public picture served by the backend through the /api proxy
    return <img src={r.picture.url} alt="" onError={() => setBroken(true)} className="h-10 w-10 flex-shrink-0 rounded-full bg-slate-200 object-cover" />;
  }
  return <AvatarBadge user={person} size="md" light />;
}
function Subject({ r }: { r: CampListItem }) {
  return <span className={`${pill} ${SUBJECT_TONE[r.subject] ?? "bg-slate-50 text-slate-700 ring-slate-200"}`}>{r.subject}</span>;
}
function Confirmed({ r }: { r: CampListItem }) {
  const Icon = r.response === "ATTENDING" ? CheckCircle2 : r.response === "DECLINED" ? XCircle : Clock;
  return <span className={`${pill} ${CONFIRMED_TONE[r.response]}`}><Icon className="h-3.5 w-3.5" aria-hidden="true" />{CONFIRMED_LABEL[r.response]}</span>;
}
function Form({ r }: { r: CampListItem }) {
  if (r.response === "DECLINED") return <span className="text-sm text-slate-400">—</span>;
  return r.formUploaded
    ? <span className={`${pill} bg-emerald-50 text-emerald-800 ring-emerald-200`}><FileCheck2 className="h-3.5 w-3.5" aria-hidden="true" />Uploaded</span>
    : <span className={`${pill} bg-slate-100 text-slate-700 ring-slate-200`}>Not yet</span>;
}
/** "Sat 26 Dec, 10:00" (or the arrival period); "—" unless the student will attend. */
function arrival(r: CampListItem): string {
  if (r.response !== "ATTENDING" || !r.arrivalDate) return "—";
  const d = new Date(`${r.arrivalDate}T12:00:00Z`);
  if (Number.isNaN(d.getTime())) return arrivalOf(r);
  const day = d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
  const when = r.arrivalTime ?? r.arrivalPeriod;
  return when ? `${day}, ${when}` : day;
}

function Stat({ label, value, icon: Icon, tone }: { label: string; value: number; icon: typeof Users; tone: string }) {
  return (
    <div className="flex items-center gap-3 rounded-xl bg-white p-3 ring-1 ring-slate-200 sm:p-4">
      <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${tone}`}><Icon className="h-5 w-5" aria-hidden="true" /></span>
      <div className="min-w-0">
        <p className="text-xl font-bold leading-none text-slate-900 tabular-nums">{value}</p>
        <p className="mt-1 truncate text-xs font-medium text-slate-600">{label}</p>
      </div>
    </div>
  );
}

function Choice<T extends string>({ label, options, value, onChange }: { label: string; options: { value: T; label: string }[]; value: T; onChange: (v: T) => void }) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-1.5">
      {options.map((o) => (
        <button key={o.value} type="button" aria-pressed={value === o.value} onClick={() => onChange(o.value)}
          className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${value === o.value ? "bg-brand text-white shadow-sm" : "bg-white text-slate-700 ring-1 ring-slate-300 hover:bg-slate-50"}`}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** The staff Camp list (Camps → Camp list). */
export default function CampListTab() {
  const list = useCampList();
  const items = useMemo(() => list.data?.map(fromStaffRow), [list.data]);
  if (list.isPending) return <LoadingBlock label="Loading the camp list…" />;
  if (list.isError) return <ErrorState error={list.error} title="Couldn't load the camp list" onRetry={() => list.refetch()} />;
  return <CampListView items={items ?? []} />;
}

/** The public December Camp list (Competitions → Camp → December 2026 List), no sign-in. */
export function PublicCampListView() {
  const list = usePublicCampList(2026);
  const items = useMemo(() => list.data?.students.map(fromPublicRow), [list.data]);
  if (list.isPending) return <LoadingBlock label="Loading the camp list…" />;
  if (list.isError) return <ErrorState error={list.error} title="Couldn't load the camp list" onRetry={() => list.refetch()} />;
  return <CampListView items={items ?? []} />;
}

export function CampListView({ items }: { items: CampListItem[] }) {
  const [subject, setSubject] = useState("ALL");
  const [answer, setAnswer] = useState<CampListAnswer>("ALL");
  const [search, setSearch] = useState("");
  const all = items;
  const subjects = useMemo(() => [...new Set(all.map((r) => r.subject))].sort(), [all]);
  const rows = useMemo(() => campListRows(all, { subject, answer, search }), [all, subject, answer, search]);
  const totals = campListTotals(subject === "ALL" ? all : all.filter((r) => r.subject === subject));

  return (
    <div className="space-y-4" data-testid="camp-list">
      <header className="overflow-hidden rounded-2xl bg-brand px-5 py-6 text-center text-white shadow-sm sm:px-8 sm:py-8">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-white/70">December 2026</p>
        <h2 className="mt-2 text-lg font-extrabold uppercase leading-snug tracking-wide sm:text-2xl">Rwanda Olympiad Foundation December Camp List</h2>
        <p className="mt-2 text-sm text-white/80">Mathematics · Physics · Computing</p>
      </header>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Invited" value={totals.invited} icon={Users} tone="bg-blue-50 text-brand" />
        <Stat label="Confirmed" value={totals.confirmed} icon={CheckCircle2} tone="bg-emerald-50 text-emerald-700" />
        <Stat label="Not answered yet" value={totals.notYet} icon={Clock} tone="bg-amber-50 text-amber-700" />
        <Stat label="Forms uploaded" value={totals.forms} icon={FileCheck2} tone="bg-teal-50 text-teal-700" />
      </div>

      <div className="space-y-3 rounded-xl bg-white p-3 ring-1 ring-slate-200 sm:p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <Choice label="Camp" value={subject} onChange={setSubject} options={[{ value: "ALL", label: "All camps" }, ...subjects.map((s) => ({ value: s, label: s }))]} />
          <Choice label="Confirmed" value={answer} onChange={setAnswer} options={[
            { value: "ALL", label: "Everyone" }, { value: "ATTENDING", label: "Confirmed" }, { value: "PENDING", label: "Not yet" }, { value: "DECLINED", label: "Not coming" },
          ]} />
        </div>
        <label className="relative block">
          <span className="sr-only">Search by name or school</span>
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
          <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by name or school"
            className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20" />
        </label>
        <p className="text-xs text-slate-500">{rows.length} of {all.length} students</p>
      </div>

      {rows.length === 0 ? (
        <p className="rounded-xl bg-white px-4 py-10 text-center text-sm text-slate-500 ring-1 ring-slate-200">No student matches these choices.</p>
      ) : (
        <>
          {/* Computers and tablets: the table. */}
          <div className="hidden overflow-hidden rounded-xl bg-white ring-1 ring-slate-200 md:block">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm" data-testid="camp-list-table">
                <thead>
                  <tr className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-600">
                    {["#", "Student", "Camp", "School", "Level", "Gender", "Confirmed", "Arrival", "Parental form"].map((h) => (
                      <th key={h} scope="col" className="whitespace-nowrap border-b border-slate-200 px-3 py-3">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {rows.map((r, i) => (
                    <tr key={r.id} className="align-middle odd:bg-white even:bg-slate-50/60 hover:bg-blue-50/40">
                      <td className="px-3 py-3 text-xs tabular-nums text-slate-400">{i + 1}</td>
                      <td className="px-3 py-3">
                        <div className="flex items-center gap-3">
                          <Avatar r={r} />
                          <div className="min-w-0">
                            <p className="font-semibold text-slate-900">{r.studentName}</p>
                            {r.username && <p className="text-xs text-slate-500">@{r.username}</p>}
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-3"><Subject r={r} /></td>
                      <td className="max-w-[16rem] px-3 py-3 text-slate-700">{r.schoolName ?? "—"}</td>
                      <td className="whitespace-nowrap px-3 py-3 text-slate-700">{levelText(r)}</td>
                      <td className="px-3 py-3 text-slate-700">{r.gender ? GENDER[r.gender] : "—"}</td>
                      <td className="px-3 py-3"><Confirmed r={r} /></td>
                      <td className="whitespace-nowrap px-3 py-3 text-slate-700">{arrival(r)}</td>
                      <td className="px-3 py-3"><Form r={r} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Phones: one card per student. */}
          <ul className="space-y-3 md:hidden" data-testid="camp-list-cards">
            {rows.map((r) => (
              <li key={r.id} className="rounded-xl bg-white p-4 ring-1 ring-slate-200">
                <div className="flex items-center gap-3">
                  <Avatar r={r} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold text-slate-900">{r.studentName}</p>
                    <p className="truncate text-xs text-slate-500">{r.schoolName ?? "No school"}</p>
                  </div>
                  <Subject r={r} />
                </div>
                <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 border-t border-slate-100 pt-3 text-sm">
                  <div><dt className="text-xs text-slate-500">Level</dt><dd className="font-medium text-slate-800">{levelText(r)}</dd></div>
                  <div><dt className="text-xs text-slate-500">Gender</dt><dd className="font-medium text-slate-800">{r.gender ? GENDER[r.gender] : "—"}</dd></div>
                  <div><dt className="text-xs text-slate-500">Confirmed</dt><dd className="mt-0.5"><Confirmed r={r} /></dd></div>
                  <div><dt className="text-xs text-slate-500">Parental form</dt><dd className="mt-0.5"><Form r={r} /></dd></div>
                  <div className="col-span-2"><dt className="text-xs text-slate-500">Arrival</dt><dd className="font-medium text-slate-800">{arrival(r)}</dd></div>
                </dl>
              </li>
            ))}
          </ul>
        </>
      )}
      <CampContact className="pt-2" />
    </div>
  );
}
