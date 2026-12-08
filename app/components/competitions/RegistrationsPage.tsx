"use client";

/**
 * Competition registrations (administrators; Head Coaches and ROF Staff with the permission): stats for the edition,
 * search and filters, the paginated list, CSV / Excel exports and the edition settings (competitions.registrations.manage).
 */
import { useMemo, useState } from "react";
import Link from "next/link";
import { Settings2 } from "lucide-react";
import { saveFile } from "@/lib/api/client";
import { competitionsAdminApi, type RegistrationFilters } from "@/lib/api/competitions";
import { useSession } from "@/lib/auth/session";
import { useEditions, useRegistrationStats, useRegistrations } from "@/lib/queries/competitions";
import { useSchoolLocations } from "@/lib/queries/school-directory";
import { districtsOf, provincesOf } from "@/lib/schools/school-cascade";
import { defaultEdition } from "@/lib/competitions/admin";
import {
  COUNT_FIELDS, COUNT_SHORT, FLAG_LABEL, REGISTRATIONS_MANAGE, REGISTRATIONS_VIEW, REGISTRATION_STATUSES, REGISTRATION_STATUS_BADGE, REGISTRATION_STATUS_LABEL,
  SCHOOL_TYPES, SCHOOL_TYPE_LABEL, formatDay,
} from "@/lib/competitions/rules";
import { AdminPage, Badge, CsvButton, MetricCard, Notice, SearchInput, SelectFilter, TableCard, TableMessage, btnSecondary, td, th } from "@/app/admin/components/adminUi";
import { ErrorState } from "@/app/components/ui/feedback";
import Pagination from "@/app/components/ui/Pagination";
import CompetitionsGate from "./CompetitionsGate";
import EditionSettings from "./EditionSettings";

const LIMIT = 25;
const all = (label: string) => [{ value: "", label }];

export default function RegistrationsPage({ portal }: { portal: "/admin" | "/mentor" }) {
  return (
    <CompetitionsGate anyOf={[REGISTRATIONS_VIEW, REGISTRATIONS_MANAGE]} title="Competition registrations">
      <Registrations portal={portal} />
    </CompetitionsGate>
  );
}

function Registrations({ portal }: { portal: "/admin" | "/mentor" }) {
  const { can } = useSession();
  const manage = can(REGISTRATIONS_MANAGE);
  const editions = useEditions(true);
  const [chosenEdition, setChosenEdition] = useState<string | null>(null);
  const editionId = chosenEdition ?? defaultEdition(editions.data)?.id ?? "";
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");
  const [province, setProvince] = useState("");
  const [district, setDistrict] = useState("");
  const [schoolType, setSchoolType] = useState("");
  const [flag, setFlag] = useState("");
  const [page, setPage] = useState(1);
  const [settings, setSettings] = useState(false);
  const locations = useSchoolLocations();

  const filters: RegistrationFilters = useMemo(
    () => ({ editionId: editionId || undefined, q: q || undefined, status: status || undefined, province: province || undefined, district: district || undefined, schoolType: schoolType || undefined, flag: flag || undefined }),
    [editionId, q, status, province, district, schoolType, flag],
  );
  // The list waits for the editions (to open on the right one); a failed editions list shows every edition.
  const ready = !editions.isPending;
  const list = useRegistrations({ ...filters, page, limit: LIMIT, sort: "submittedAt", order: "desc" }, ready);
  const stats = useRegistrationStats(editionId, ready);
  const set = (fn: (v: string) => void) => (v: string) => {
    fn(v);
    setPage(1);
  };
  const edition = editions.data?.find((e) => e.id === editionId);
  const download = (format: "csv" | "xlsx") => async () => saveFile(await competitionsAdminApi.exportFile(filters, format));

  return (
    <AdminPage
      title="Competition registrations"
      description={edition ? `${edition.name} · schools registered for the competitions` : "Schools registered for the competitions"}
      actions={
        manage ? (
          <>
            <CsvButton label="Export CSV" onDownload={download("csv")} />
            <CsvButton label="Export Excel" onDownload={download("xlsx")} />
            <button type="button" className={btnSecondary} onClick={() => setSettings(true)}>
              <Settings2 className="h-4 w-4" aria-hidden="true" /> Edition settings
            </button>
          </>
        ) : undefined
      }
    >
      {editions.isSuccess && editions.data.length === 0 && (
        <Notice tone="info">No competition edition exists yet.{manage ? " Create one in Edition settings to open registration." : ""}</Notice>
      )}

      {stats.data && (
        <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5" data-testid="competition-stats">
          <MetricCard label="Registrations" value={stats.data.total} subtext={REGISTRATION_STATUSES.filter((s) => stats.data.byStatus?.[s]).map((s) => `${REGISTRATION_STATUS_LABEL[s]} ${stats.data.byStatus[s]}`).join(" · ") || "None yet"} />
          <MetricCard label="Estimated students" value={stats.data.students?.total ?? 0} subtext={COUNT_FIELDS.map((f) => `${COUNT_SHORT[f]}: ${stats.data.students?.[f] ?? 0}`).join(" · ")} />
          <MetricCard label="By school type" value={SCHOOL_TYPES.reduce((n, t) => n + (stats.data.bySchoolType?.[t] ?? 0), 0)} subtext={SCHOOL_TYPES.map((t) => `${SCHOOL_TYPE_LABEL[t]} ${stats.data.bySchoolType?.[t] ?? 0}`).join(" · ")} />
          <MetricCard label="School not listed" value={stats.data.notListed ?? 0} subtext="Need linking to a directory school" />
          <MetricCard label="Level mismatch" value={stats.data.levelMismatch ?? 0} subtext="Estimates at levels the directory does not list" />
        </div>
      )}

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <SearchInput value={q} onChange={set(setQ)} placeholder="Reference, school, code, name or e-mail" label="Search registrations" />
        {editions.data && editions.data.length > 0 && (
          <SelectFilter label="Edition" value={editionId} onChange={(v) => { setChosenEdition(v); setPage(1); }} options={editions.data.map((e) => ({ value: e.id, label: e.name }))} />
        )}
        <SelectFilter label="Status" value={status} onChange={set(setStatus)} options={[...all("All"), ...REGISTRATION_STATUSES.map((s) => ({ value: s, label: REGISTRATION_STATUS_LABEL[s] }))]} />
        <SelectFilter label="Province" value={province} onChange={(v) => { setProvince(v); setDistrict(""); setPage(1); }} options={[...all("All"), ...provincesOf(locations.data).map((p) => ({ value: p, label: p }))]} />
        {province && <SelectFilter label="District" value={district} onChange={set(setDistrict)} options={[...all("All"), ...districtsOf(locations.data, province).map((d) => ({ value: d, label: d }))]} />}
        <SelectFilter label="School type" value={schoolType} onChange={set(setSchoolType)} options={[...all("All"), ...SCHOOL_TYPES.map((t) => ({ value: t, label: SCHOOL_TYPE_LABEL[t] }))]} />
        <SelectFilter label="Flag" value={flag} onChange={set(setFlag)} options={[...all("Any"), { value: "SCHOOL_NOT_LISTED", label: FLAG_LABEL.SCHOOL_NOT_LISTED }, { value: "LEVEL_MISMATCH", label: FLAG_LABEL.LEVEL_MISMATCH }]} />
      </div>

      {list.isError ? (
        <ErrorState error={list.error} title="Couldn't load the registrations" onRetry={() => void list.refetch()} />
      ) : (
        <TableCard
          footer={<Pagination page={page} totalPages={list.data?.meta.totalPages ?? 1} total={list.data?.meta.total} pageSize={LIMIT} onPage={setPage} disabled={list.isFetching} />}
        >
          <thead>
            <tr>
              <th className={th}>Reference</th>
              <th className={th}>School</th>
              <th className={th}>Type</th>
              <th className={th}>Contact</th>
              <th className={th}>Coordinator</th>
              <th className={th}>Estimated students</th>
              <th className={th}>Flags</th>
              <th className={th}>Status</th>
              <th className={th}>Submitted</th>
            </tr>
          </thead>
          <tbody>
            {list.isPending || !ready ? (
              <TableMessage colSpan={9}>Loading…</TableMessage>
            ) : list.data.data.length === 0 ? (
              <TableMessage colSpan={9}>No registration matches these filters.</TableMessage>
            ) : (
              list.data.data.map((r) => (
                <tr key={r.id} className="border-b border-gray-200 hover:bg-gray-50">
                  <td className={`${td} whitespace-nowrap font-mono text-xs`}>
                    <Link href={`${portal}/competitions/registrations/${r.id}`} className="font-semibold text-brand hover:underline">{r.reference}</Link>
                  </td>
                  <td className={td}>
                    <div className="font-medium">{r.school.name}</div>
                    <div className="text-xs text-gray-600">{[r.school.code, r.school.district].filter(Boolean).join(" · ")}</div>
                  </td>
                  <td className={`${td} whitespace-nowrap`}>{SCHOOL_TYPE_LABEL[r.schoolType] ?? r.schoolType}</td>
                  <td className={td}>{r.contactName}</td>
                  <td className={td}>{r.coordinatorName}</td>
                  <td className={`${td} whitespace-nowrap`}>
                    <div className="font-semibold">{r.totalStudents}</div>
                    <div className="text-xs text-gray-600">{COUNT_FIELDS.map((f) => `${COUNT_SHORT[f]} ${r.studentCounts?.[f] ?? 0}`).join(" · ")}</div>
                  </td>
                  <td className={td}>
                    <div className="flex flex-wrap gap-1">
                      {r.flags.map((f) => (
                        <Badge key={f} className={f === "SAME_PERSON_CONTACTS" ? "bg-gray-100 text-gray-700" : "bg-amber-50 text-amber-800"}>{FLAG_LABEL[f] ?? f}</Badge>
                      ))}
                    </div>
                  </td>
                  <td className={td}><Badge className={REGISTRATION_STATUS_BADGE[r.status] ?? "bg-gray-100"}>{REGISTRATION_STATUS_LABEL[r.status] ?? r.status}</Badge></td>
                  <td className={`${td} whitespace-nowrap`}>{formatDay(r.submittedAt)}</td>
                </tr>
              ))
            )}
          </tbody>
        </TableCard>
      )}
      {settings && <EditionSettings editions={editions.data ?? []} onClose={() => setSettings(false)} />}
    </AdminPage>
  );
}
