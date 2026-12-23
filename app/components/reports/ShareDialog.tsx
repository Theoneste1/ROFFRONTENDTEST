"use client";

/**
 * Who may use a report (owner 2026-11-28): people, roles and schools (a school = its teachers with an active
 * assignment), each "View only", "View and download" or "View, download and edit", with an optional end date; saved
 * together. Every grant ever given stays listed: Active, Expired or Revoked (the last two greyed, as history); "Revoke"
 * takes an active one away at once. Never students; (since 2026-11-29 Coaches too: blind marking off). The "Access
 * log" tab lists every view, download and change of access. The backend checks everything again and records it.
 */
import Pagination from "@/app/components/ui/Pagination";
import { usePagedRows } from "@/app/components/ui/usePagedRows";
import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { X } from "lucide-react";
import { usersApi } from "@/lib/api/admin";
import { adminSchoolsApi } from "@/lib/api/school-directory";
import { errorMessage } from "@/lib/api/errors";
import type { Role } from "@/lib/api/types";
import { roleLabel } from "@/lib/auth/roles";
import {
  ACCESS_CHOICES, GRANT_STATE_LABEL, SHAREABLE_ROLES, accessActionLabel, choiceOf, dateOfExpiry, expiryFromDate, grantInputs, grantState,
  isBlindSource, kigaliDateTime, kigaliToday, levelsOf, shareableRolesFor, shareableUserRole,
  type AccessChoice, type GrantState, type ReportGrant, type ReportGrantsView,
} from "@/lib/reports/custom-reports";
import { useSession } from "@/lib/auth/session";
import { useReportAccessLog, useReportGrants, useRevokeGrant, useSetGrants } from "@/lib/queries/custom-reports";
import { Alert, ErrorState, LoadingBlock } from "@/app/components/ui/feedback";
import { Modal, btnPrimary, btnSecondary } from "@/app/admin/components/adminUi";

const control = "w-full rounded-xl border border-gray-300 bg-white p-2.5 text-sm focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20";
const label = "mb-1 block text-xs font-semibold text-gray-700";
const keyOf = (g: ReportGrant) => (g.user ? `user:${g.user.id}` : g.school ? `school:${g.school.id}` : `role:${g.role}`);

function whoText(g: ReportGrant): string {
  if (g.user) return `${g.user.firstName} ${g.user.lastName}`.trim() || g.user.username;
  if (g.school) return `Teachers of ${g.school.name}`;
  return `All ${SHAREABLE_ROLES.find((r) => r.value === g.role)?.label ?? (g.role ? roleLabel(g.role) : "")}`;
}
function whoDetail(g: ReportGrant): string {
  if (g.user) return `@${g.user.username} · ${roleLabel(g.user.role)}`;
  if (g.school) return g.school.code ? `School code ${g.school.code}` : "School";
  return "Role";
}

const STATE_BADGE: Record<GrantState, string> = {
  ACTIVE: "bg-emerald-100 text-emerald-900",
  EXPIRED: "bg-amber-100 text-amber-900",
  REVOKED: "bg-gray-200 text-gray-700",
};
function StateBadge({ state }: { state: GrantState }) {
  return <span className={`inline-flex shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold ${STATE_BADGE[state]}`} data-testid="grant-state">{GRANT_STATE_LABEL[state]}</span>;
}

/** Debounced text for a search box. */
function useDebounced(value: string, ms = 300) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}

function Editor({ reportId, view, onClose }: { reportId: string; view: ReportGrantsView; onClose: () => void }) {
  const viewerRole = useSession().role;
  const source = view.report.source;
  const blind = isBlindSource(source);
  const save = useSetGrants(reportId);
  const revoke = useRevokeGrant(reportId);
  const [grants, setGrants] = useState<ReportGrant[]>(() => view.grants.filter((g) => grantState(g) === "ACTIVE"));
  const history = view.grants.filter((g) => grantState(g) !== "ACTIVE" && !grants.some((x) => keyOf(x) === keyOf(g)));
  const persisted = new Set(view.grants.filter((g) => grantState(g) === "ACTIVE" && g.id).map((g) => g.id!));
  const [choice, setChoice] = useState<AccessChoice>("view");
  const [expiry, setExpiry] = useState("");
  const [search, setSearch] = useState("");
  const [schoolText, setSchoolText] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const today = kigaliToday();
  const userQ = useDebounced(search.trim());
  const schoolQ = useDebounced(schoolText.trim());
  const found = useQuery({ queryKey: ["report-share-users", userQ], queryFn: () => usersApi.list({ search: userQ, limit: 8 }), enabled: userQ.length >= 2 });
  const schools = useQuery({ queryKey: ["report-share-schools", schoolQ], queryFn: () => adminSchoolsApi.list({ q: schoolQ, isActive: true, limit: 8 }), enabled: schoolQ.length >= 2 });
  const people = (found.data?.data ?? []).filter((u) => shareableUserRole(u.role, source));

  function add(who: Pick<ReportGrant, "user" | "role" | "school">) {
    if (expiry && expiry < today) return setProblem("The expiry date has already passed. Choose a later date, or no expiry.");
    setProblem(null);
    const expiresAt = expiry ? expiryFromDate(expiry) : null;
    const g: ReportGrant = { ...who, ...levelsOf(choice), expiresAt, state: "ACTIVE" };
    const k = keyOf(g);
    setGrants((list) => (list.some((x) => keyOf(x) === k) ? list.map((x) => (keyOf(x) === k ? { ...x, ...levelsOf(choice), expiresAt } : x)) : [...list, g]));
  }
  const patch = (k: string, p: Partial<ReportGrant>) => setGrants((list) => list.map((g) => (keyOf(g) === k ? { ...g, ...p } : g)));

  async function revokeOne(g: ReportGrant) {
    setProblem(null);
    try {
      if (g.id && persisted.has(g.id)) await revoke.mutateAsync(g.id);
      setGrants((list) => list.filter((x) => keyOf(x) !== keyOf(g)));
    } catch (err) {
      setProblem(errorMessage(err));
    }
  }
  async function submit() {
    const past = grants.find((g) => g.expiresAt && new Date(g.expiresAt).getTime() <= Date.now());
    if (past) return setProblem(`The expiry date for ${whoText(past)} has already passed. Choose a later date, or no expiry.`);
    try {
      await save.mutateAsync(grantInputs(grants));
      onClose();
    } catch (err) {
      setProblem(errorMessage(err));
    }
  }

  return (
    <>
      {/* Owner 2026-12-03: a shared report shows everything it contains. */}
      <div className="mb-4"><Alert tone="info"><span data-testid="share-all-note">Everyone you share this report with sees all of it, every row and column, including personal data and bank details. Sharing with a school shows that school&apos;s students only.</span></Alert></div>
      {blind && (
        <div className="mb-4"><Alert tone="info"><span data-testid="share-blind-note">Submission reports are never shared with students.</span></Alert></div>
      )}
      <div className="mb-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor="share-access" className={label}>Access for those you add</label>
          <select id="share-access" className={control} value={choice} onChange={(e) => setChoice(e.target.value as AccessChoice)} data-testid="share-access">
            {ACCESS_CHOICES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="share-expiry" className={label}>Expires on (optional)</label>
          <input id="share-expiry" type="date" className={control} min={today} value={expiry} onChange={(e) => setExpiry(e.target.value)} data-testid="share-expiry" />
        </div>
      </div>

      <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="min-w-0">
          <label htmlFor="share-user" className={label}>Add a person</label>
          <input id="share-user" className={control} placeholder="Name, username or e-mail" value={search} onChange={(e) => setSearch(e.target.value)} data-testid="share-search" />
          {found.data && userQ.length >= 2 && search.trim().length >= 2 && (
            <ul className="mt-1 max-h-40 overflow-y-auto rounded-xl border border-gray-200 text-sm">
              {people.map((u) => (
                <li key={u.id}>
                  <button type="button" className="w-full px-3 py-1.5 text-left hover:bg-gray-50"
                    onClick={() => { add({ user: { id: u.id, firstName: u.firstName, lastName: u.lastName, username: u.username, role: u.role }, role: null, school: null }); setSearch(""); }}>
                    {u.firstName} {u.lastName} <span className="text-xs text-gray-500">@{u.username} · {roleLabel(u.role)}</span>
                  </button>
                </li>
              ))}
              {people.length === 0 && <li className="px-3 py-1.5 text-xs text-gray-600">{blind ? "No account matches that may see this report (never students)." : "No staff account matches. Reports are never shared with students."}</li>}
            </ul>
          )}
        </div>
        <div className="min-w-0">
          <label htmlFor="share-role" className={label}>Add a role</label>
          <select id="share-role" className={control} value="" onChange={(e) => e.target.value && add({ role: e.target.value as Role, user: null, school: null })} data-testid="share-role">
            <option value="">Choose a role…</option>
            {shareableRolesFor(viewerRole, source).map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
          </select>
        </div>
        <div className="min-w-0">
          <label htmlFor="share-school" className={label}>Add a school&apos;s teachers</label>
          <input id="share-school" className={control} placeholder="School name or code" value={schoolText} onChange={(e) => setSchoolText(e.target.value)} data-testid="share-school-search" />
          {schools.isError && schoolText.trim().length >= 2 && <p className="mt-1 text-xs text-red-700">{errorMessage(schools.error)}</p>}
          {schools.data && schoolQ.length >= 2 && schoolText.trim().length >= 2 && (
            <ul className="mt-1 max-h-40 overflow-y-auto rounded-xl border border-gray-200 text-sm" data-testid="share-school-results">
              {schools.data.data.map((s) => (
                <li key={s.id}>
                  <button type="button" className="w-full px-3 py-1.5 text-left hover:bg-gray-50" data-testid="share-school-result"
                    onClick={() => { add({ school: { id: s.id, name: s.name, code: s.code }, user: null, role: null }); setSchoolText(""); }}>
                    Teachers of {s.name} <span className="text-xs text-gray-500">{[s.code, s.district ?? s.location].filter(Boolean).join(" · ")}</span>
                  </button>
                </li>
              ))}
              {schools.data.data.length === 0 && <li className="px-3 py-1.5 text-xs text-gray-600">No school matches. Check the spelling or try the school code.</li>}
            </ul>
          )}
        </div>
      </div>

      <h3 className="mb-2 text-sm font-bold text-gray-900">Who has access</h3>
      {grants.length === 0 ? (
        <p className="text-sm text-gray-600" data-testid="share-none">Only you and the report builders can use this report.</p>
      ) : (
        <ul className="divide-y divide-gray-100 rounded-xl border border-gray-200" data-testid="share-grants">
          {grants.map((g) => {
            const k = keyOf(g);
            const saved = !!g.id && persisted.has(g.id);
            return (
              <li key={k} className="grid grid-cols-1 gap-2 p-3 sm:grid-cols-[minmax(0,1fr)_11rem_9.5rem_auto] sm:items-center" data-testid="share-grant" data-grantee={k}>
                <div className="min-w-0">
                  <p className="flex flex-wrap items-center gap-2 text-sm font-semibold text-gray-900">
                    <span className="break-words">{whoText(g)}</span> <StateBadge state="ACTIVE" />
                    {!saved && <span className="text-[11px] font-semibold text-brand">Not saved yet</span>}
                  </p>
                  <p className="text-xs text-gray-500">{whoDetail(g)}</p>
                </div>
                <select className={control} aria-label={`Access for ${whoText(g)}`} value={choiceOf(g)} onChange={(e) => patch(k, levelsOf(e.target.value as AccessChoice))} data-testid="grant-access">
                  {ACCESS_CHOICES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
                </select>
                <input type="date" className={control} aria-label={`Expires on, for ${whoText(g)}`} min={today} value={dateOfExpiry(g.expiresAt)}
                  onChange={(e) => patch(k, { expiresAt: e.target.value ? expiryFromDate(e.target.value) : null })} data-testid="grant-expiry" />
                <button type="button" className="inline-flex items-center justify-center gap-1 rounded-lg border border-red-200 px-3 py-2 text-xs font-semibold text-red-800 hover:bg-red-50 disabled:opacity-60"
                  disabled={revoke.isPending} onClick={() => void revokeOne(g)} aria-label={`Revoke access for ${whoText(g)}`} data-testid="grant-revoke">
                  <X className="h-3.5 w-3.5" aria-hidden="true" /> Revoke
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {history.length > 0 && (
        <div className="mt-4" data-testid="share-history">
          <h3 className="mb-2 text-sm font-bold text-gray-900">Earlier access <span className="font-normal text-gray-500">(kept as history)</span></h3>
          <ul className="divide-y divide-gray-100 rounded-xl border border-gray-200 bg-gray-50">
            {history.map((g) => {
              const state = grantState(g);
              return (
                <li key={`${keyOf(g)}-${g.id ?? ""}`} className="flex flex-wrap items-center justify-between gap-2 p-3 text-gray-500" data-testid="share-grant-history" data-grantee={keyOf(g)}>
                  <span className="min-w-0 break-words text-sm">{whoText(g)} <span className="text-xs">· {ACCESS_CHOICES.find((c) => c.value === choiceOf(g))?.label}</span></span>
                  <span className="flex items-center gap-2 text-xs">
                    {state === "REVOKED" ? `Revoked ${kigaliDateTime(g.revokedAt)}` : `Ended ${kigaliDateTime(g.expiresAt)}`}
                    <StateBadge state={state} />
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {problem && <div className="mt-3"><Alert tone="error">{problem}</Alert></div>}
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" className={btnPrimary} disabled={save.isPending} data-testid="share-save" onClick={() => void submit()}>
          {save.isPending ? "Saving…" : "Save access"}
        </button>
        <button type="button" className={btnSecondary} onClick={onClose}>Cancel</button>
      </div>
    </>
  );
}

function AccessLog({ reportId }: { reportId: string }) {
  const log = useReportAccessLog(reportId);
  const { pageRows, pager } = usePagedRows(log.data?.entries ?? []);
  if (log.isPending) return <LoadingBlock />;
  if (log.isError) return <ErrorState error={log.error} onRetry={() => log.refetch()} />;
  if (log.data.entries.length === 0) return <p className="text-sm text-gray-600">Nobody has opened or downloaded this report yet.</p>;
  return (
    <>
      <p className="mb-2 text-xs text-gray-600">Every view, download and change of access, newest first. Times are Kigali time.</p>
      <ul className="divide-y divide-gray-100 rounded-xl border border-gray-200" data-testid="access-log">
        {pageRows.map((e) => (
          <li key={e.id} className="grid grid-cols-1 gap-0.5 p-3 text-sm sm:grid-cols-[10rem_minmax(0,1fr)_9rem_5rem] sm:items-center sm:gap-3" data-testid="access-log-entry">
            <span className="text-xs text-gray-600">{kigaliDateTime(e.at)}</span>
            <span className="min-w-0 break-words font-semibold text-gray-900">
              {e.actor ? `${e.actor.firstName} ${e.actor.lastName}`.trim() || e.actor.username : "Someone"}
              {e.actor && <span className="ml-1 text-xs font-normal text-gray-500">@{e.actor.username}{e.actorRole ? ` · ${roleLabel(e.actorRole as Role)}` : ""}</span>}
            </span>
            <span className="text-gray-800" data-testid="access-log-action">{accessActionLabel(e)}</span>
            <span className="text-xs text-gray-600">{typeof e.rows === "number" ? `${e.rows.toLocaleString("en")} row${e.rows === 1 ? "" : "s"}` : ""}</span>
          </li>
        ))}
      </ul>
      <Pagination {...pager} />
    </>
  );
}

export default function ShareDialog({ reportId, onClose }: { reportId: string; onClose: () => void }) {
  const grants = useReportGrants(reportId);
  const [tab, setTab] = useState<"access" | "log">("access");
  const tabBtn = (t: "access" | "log", text: string) => (
    <button type="button" role="tab" aria-selected={tab === t} onClick={() => setTab(t)} data-testid={`share-tab-${t}`}
      className={`rounded-lg px-3 py-1.5 text-sm font-semibold ${tab === t ? "bg-brand text-white" : "text-gray-700 hover:bg-gray-100"}`}>{text}</button>
  );
  return (
    <Modal wide title="Who can use this report" onClose={onClose}>
      <div role="tablist" aria-label="Sharing" className="mb-4 inline-flex gap-1 rounded-xl border border-gray-200 p-1">
        {tabBtn("access", "Access")}
        {tabBtn("log", "Access log")}
      </div>
      {tab === "log" && <AccessLog reportId={reportId} />}
      {/* Kept mounted while the log is shown: unsaved changes stay. */}
      <div className={tab === "access" ? "" : "hidden"}>
        <p className="mb-4 text-xs text-gray-600">View: open the report. Download: CSV, Excel or PDF. Edit: change it. Each person still sees only the rows they are allowed to see.</p>
        {grants.isPending ? <LoadingBlock /> : grants.isError ? <ErrorState error={grants.error} onRetry={() => grants.refetch()} /> : <Editor reportId={reportId} view={grants.data} onClose={onClose} />}
      </div>
    </Modal>
  );
}
