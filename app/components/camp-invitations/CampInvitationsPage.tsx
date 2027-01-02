"use client";

/**
 * December Camp management (owner 2026-12-06/10/11), for staff in the administrators' and the coach portal.
 *  - Dashboard, Select students, Review & publish, Invitations (campInvitations.send): totals and schools awaiting;
 *    every active student with filters, ticked one by one, a page or all matching, assigned to a camp (drafts);
 *    the drafts by school with the school recipients, letter previews, publication in the background with progress;
 *    every invitation with filters, letter, e-mail history, resend, retry, reminders, stream, corrections, CSV;
 *  - Notices (owner 2026-12-11): ticked students (or a camp) shared, whenever chosen, with their schools, people in the
 *    LMS and any e-mail address; the ticked letters as one ZIP; the history of notices, with withdrawal.
 *  - Select students only (campInvitations.select; owner 2026-12-27): chosen Coaches pick and remove students (drafts).
 *  - Camps, Letter text, Access (campInvitations.manage): the camps, the letter's text, who may send or select.
 * Nothing is sent without a person pressing Publish, Resend or Remind; the backend checks every permission again.
 */
import { LIST_PAGE_SIZE } from "@/lib/list-page-size";
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeftRight, Archive, Bell, ChevronDown, Download, Eye, FileText, History, Mail, Megaphone, Pencil, RefreshCw, RotateCcw, Send, UserPlus, X } from "lucide-react";
import { errorMessage } from "@/lib/api/errors";
import { saveFile, type DownloadedFile } from "@/lib/api/client";
import {
  campInvitationsApi, type CampAccess, type CampCandidate, type CampInput, type CampInvitationRow, type CampListItem, type CampOptions, type CampTemplate,
  type CandidateFilters, type InvitationFilters, type ReviewSchool,
} from "@/lib/api/camp-invitations";
import { useSession } from "@/lib/auth/session";
import { roleLabel } from "@/lib/auth/role-rules";
import { useBackendCapabilities } from "@/lib/queries/capabilities";
import { useAdminUsers } from "@/lib/queries/admin";
import { useSchoolLocations } from "@/lib/queries/school-directory";
import {
  useAssignCampers, useCampCamps, useCampCandidates, useCampCorrections, useCampDashboard, useCampEmails, useCampInvitations, useCampOptions,
  useCampPublication, useCampReview, useCampSchools, useCampSenders, useCampTemplate, useCorrectCampResponse, useDeleteCamp, useGrantSender,
  useMoveCampInvitation, usePublishCamp, useRemindCampSchools, useRemindCampStudents, useResendCampInvitation, useRestoreCampTemplate, useRetryCampEmails, useRevokeSender,
  useSaveCamp, useSaveCampTemplate, useUnassignCamper, useUpdateCampInvitation,
} from "@/lib/queries/camp-invitations";
import {
  DELIVERY_LABEL, EMAIL_KIND_LABEL, MANAGE, SEND, MAX_ZIP_LETTERS, RESPONSE_LABEL, TAB_LABEL, arrivalOf, campTabs, fromKigaliInput, invitationState, parsePeriods,
  parseRecipients, toKigaliInput, type CampTab,
} from "@/lib/camp-invitations/rules";
import { NoticesTab, NotifyDialog } from "@/app/components/camp-invitations/CampNotices";
import CampListTab from "@/app/components/camp-invitations/CampListTab";
import { CampFromReport } from "@/app/components/camp-invitations/CampFromReport";
import { formatDateTime } from "@/lib/format";
import PdfPages from "@/app/components/ui/PdfPages";
import { Alert, ErrorState, LoadingBlock, Spinner } from "@/app/components/ui/feedback";
import { AdminPage, Badge, Card, ConfirmDialog, FilterPills, Modal, TableCard, TableMessage, btnPrimary, btnSecondary, td, th } from "@/app/admin/components/adminUi";
import { CampAnswerForm } from "@/app/components/camp-invitations/CampAnswer";

const field = "mt-1 block w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/30";
const label = "text-sm font-semibold text-gray-700";
const TONE = { gray: "bg-gray-100 text-gray-700", blue: "bg-blue-50 text-blue-800", green: "bg-emerald-50 text-emerald-800", red: "bg-red-50 text-red-800", amber: "bg-amber-50 text-amber-800" } as const;
type Msg = { tone: "success" | "error" | "info"; text: string } | null;
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** A PDF shown in the page (a letter or a sample). */
function PdfBox({ file, label: l }: { file: DownloadedFile | null; label: string }) {
  if (!file) return null;
  return (
    <div className="mt-3 rounded-xl border border-gray-200 bg-gray-50 p-2">
      <div className="max-h-[70vh] overflow-auto"><PdfPages blob={file.blob} label={l} /></div>
      <div className="mt-2 flex justify-end">
        <button type="button" className={btnSecondary} onClick={() => saveFile(file)}><Download className="h-3.5 w-3.5" aria-hidden="true" /> Download PDF</button>
      </div>
    </div>
  );
}

/** A letter (draft or sent) in a dialog. */
function LetterDialog({ id, name, onClose }: { id: string; name: string; onClose: () => void }) {
  const [file, setFile] = useState<DownloadedFile | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    campInvitationsApi.invitationPdf(id).then((f) => live && setFile(f)).catch((e) => live && setError(errorMessage(e)));
    return () => { live = false; };
  }, [id]);
  return (
    <Modal title={`Letter: ${name}`} onClose={onClose} wide>
      {error ? <Alert tone="error">{error}</Alert> : !file ? <LoadingBlock /> : <PdfBox file={file} label={`Letter of ${name}`} />}
    </Modal>
  );
}

function ReasonDialog({ title, body, confirmLabel, onClose, onConfirm }: { title: string; body: string; confirmLabel: string; onClose: () => void; onConfirm: (reason: string) => Promise<unknown> }) {
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  return (
    <Modal title={title} onClose={onClose}>
      <p className="text-sm text-gray-700">{body}</p>
      <label className={`mt-3 block ${label}`}>Reason<textarea className={field} rows={3} value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} /></label>
      {error && <div className="mt-3"><Alert tone="error">{error}</Alert></div>}
      <div className="mt-4 flex justify-end gap-2">
        <button type="button" className={btnSecondary} onClick={onClose}>Cancel</button>
        <button type="button" className={btnPrimary} disabled={reason.trim().length < 3 || busy} onClick={async () => {
          setBusy(true); setError(null);
          try { await onConfirm(reason.trim()); onClose(); } catch (e) { setError(errorMessage(e)); } finally { setBusy(false); }
        }}>{busy && <Spinner className="h-3.5 w-3.5 !text-white" />}{confirmLabel}</button>
      </div>
    </Modal>
  );
}

/**
 * Move a student to another camp of the same year, e.g. from Mathematics to Computing (owner 2026-12-23), even after
 * they accepted. Their answer, arrival and parental form stay; a sent invitation gets the new camp's letter and the
 * student is e-mailed it.
 */
function MoveDialog({ inv, camps, onClose, onMoved }: { inv: CampInvitationRow; camps: CampListItem[]; onClose: () => void; onMoved: (text: string) => void }) {
  const current = camps.find((c) => c.id === inv.campId);
  const others = camps.filter((c) => c.id !== inv.campId && (!current || c.year === current.year));
  const [campId, setCampId] = useState(others[0]?.id ?? "");
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const move = useMoveCampInvitation();
  const sent = inv.status === "PUBLISHED";
  const target = others.find((c) => c.id === campId);
  return (
    <Modal title={`Move ${inv.studentName} to another camp`} onClose={onClose}>
      <p className="text-sm text-gray-700">
        Now in <span className="font-semibold">{inv.campName}</span> ({inv.subject}).
        {sent ? " The student's answer, arrival and parental form are kept. They get the new camp's letter and reference number, and an e-mail telling them about the change." : " This invitation has not been sent yet: it simply moves to the other camp."}
      </p>
      {others.length === 0 ? (
        <div className="mt-3"><Alert tone="info">There is no other camp this year to move the student to.</Alert></div>
      ) : (
        <>
          <label className={`mt-3 block ${label}`}>Move to
            <select className={field} value={campId} onChange={(e) => setCampId(e.target.value)} data-testid="move-camp-select">
              {others.map((c) => <option key={c.id} value={c.id}>{c.campName}{c.subject ? ` (${c.subject})` : ""}</option>)}
            </select>
          </label>
          <label className={`mt-3 block ${label}`}>Reason<textarea className={field} rows={3} value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} placeholder="For example: the student will do Computing instead of Mathematics." /></label>
        </>
      )}
      {error && <div className="mt-3"><Alert tone="error">{error}</Alert></div>}
      <div className="mt-4 flex justify-end gap-2">
        <button type="button" className={btnSecondary} onClick={onClose}>Cancel</button>
        <button type="button" className={btnPrimary} disabled={!target || reason.trim().length < 3 || move.isPending} data-testid="move-camp-confirm" onClick={async () => {
          setError(null);
          try {
            const r = await move.mutateAsync({ id: inv.id, campId, reason: reason.trim() });
            onMoved(`${inv.studentName} is moved to ${r.campName} (${r.subject}).${r.emailed ? " The student is e-mailed the new letter." : ""}`);
            onClose();
          } catch (e) { setError(errorMessage(e)); }
        }}>{move.isPending && <Spinner className="h-3.5 w-3.5 !text-white" />}Move to {target?.subject ?? "the camp"}</button>
      </div>
    </Modal>
  );
}

/** The camps for senders: the newest open camp is chosen until the person picks another. */
function useCampChoice(options: CampOptions | undefined) {
  const [campId, setCampId] = useState<string | null>(null);
  const camps = options?.camps ?? [];
  const camp = camps.find((c) => c.id === campId) ?? camps.find((c) => c.open) ?? camps[0] ?? null;
  return { camps, camp, setCampId };
}

function CampSelect({ camps, value, onChange, allLabel }: { camps: CampListItem[]; value: string | null; onChange: (id: string) => void; allLabel?: string }) {
  return (
    <label className={`block ${label}`}>Camp
      <select className={field} value={value ?? ""} onChange={(e) => onChange(e.target.value)}>
        {allLabel && <option value="">{allLabel}</option>}
        {camps.map((c) => <option key={c.id} value={c.id}>{c.campName}{c.subject ? ` (${c.subject})` : " (every subject)"}{c.open ? "" : " — closed"}</option>)}
      </select>
    </label>
  );
}

function NoCamp({ manage }: { manage: boolean }) {
  return <Alert tone="info">No camp yet. {manage ? "Create one under Camps first." : "Someone who manages the camps creates it under Camps."}</Alert>;
}

/** A school picker: type a name, choose a school (only schools with students). */
function SchoolPicker({ value, onChange }: { value: { id: string; name: string } | null; onChange: (s: { id: string; name: string } | null) => void }) {
  const [q, setQ] = useState("");
  const schools = useCampSchools(q);
  if (value) {
    return (
      <div className={label}>School
        <div className="mt-1 flex items-center gap-2 rounded-lg border border-gray-300 bg-gray-50 px-3 py-2 text-sm font-normal">
          <span className="flex-1 truncate">{value.name}</span>
          <button type="button" aria-label="Any school" className="text-gray-500 hover:text-gray-800" onClick={() => onChange(null)}><X className="h-4 w-4" /></button>
        </div>
      </div>
    );
  }
  return (
    <label className={`relative block ${label}`}>School
      <input className={field} placeholder="Type a school name" value={q} onChange={(e) => setQ(e.target.value)} />
      {q.trim().length >= 2 && (schools.data?.length ?? 0) > 0 && (
        <ul className="absolute z-20 mt-1 max-h-60 w-full overflow-auto rounded-lg border border-gray-200 bg-white text-sm font-normal shadow-lg">
          {schools.data!.map((s) => (
            <li key={s.id}><button type="button" className="block w-full px-3 py-2 text-left hover:bg-gray-50" onClick={() => { onChange({ id: s.id, name: s.name }); setQ(""); }}>{s.name}{s.district ? <span className="text-gray-500"> · {s.district}</span> : null}</button></li>
          ))}
        </ul>
      )}
    </label>
  );
}

// ── Dashboard ───────────────────────────────────────────────────────────────────────────────────────────────────

function Tile({ k, v, tone }: { k: string; v: number | string; tone?: string }) {
  return (
    <Card className="p-4">
      <div className="text-xs font-semibold uppercase tracking-wide text-gray-500">{k}</div>
      <div className={`mt-1 text-2xl font-bold ${tone ?? "text-gray-900"}`}>{v}</div>
    </Card>
  );
}

function DashboardTab({ options }: { options: CampOptions }) {
  const [campId, setCampId] = useState("");
  const d = useCampDashboard({ campId: campId || undefined });
  const remindStudents = useRemindCampStudents();
  const remindSchools = useRemindCampSchools();
  const retry = useRetryCampEmails();
  const [msg, setMsg] = useState<Msg>(null);
  const run = async (f: () => Promise<string>) => { setMsg(null); try { setMsg({ tone: "success", text: await f() }); } catch (e) { setMsg({ tone: "error", text: errorMessage(e) }); } };
  const t = d.data?.totals;
  return (
    <div className="space-y-4">
      <div className="max-w-md"><CampSelect camps={options.camps} value={campId} onChange={setCampId} allLabel="All camps" /></div>
      {msg && <Alert tone={msg.tone}>{msg.text}</Alert>}
      {d.isPending ? <LoadingBlock /> : d.isError ? <ErrorState error={d.error} onRetry={() => d.refetch()} /> : t && (
        <>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-7">
            <Tile k="Selected" v={t.selected} />
            <Tile k="Invitations sent" v={t.published} />
            <Tile k="E-mails delivered" v={t.emails.sent} tone="text-emerald-700" />
            <Tile k="E-mail failures" v={t.emails.failed + t.schoolEmailFailures} tone={t.emails.failed + t.schoolEmailFailures ? "text-red-700" : undefined} />
            <Tile k="Confirmed" v={t.confirmed} tone="text-emerald-700" />
            <Tile k="Declined" v={t.declined} tone="text-amber-700" />
            <Tile k="Awaiting" v={t.awaiting} tone="text-blue-700" />
          </div>
          {d.data.shared && (
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4" data-testid="camp-shared-tiles">
              <Tile k="Not sent yet" v={t.assigned + t.queued} tone={t.assigned + t.queued ? "text-amber-700" : undefined} />
              <Tile k="Shared with schools" v={d.data.shared.schools} />
              <Tile k="Shared with people in the LMS" v={d.data.shared.users} />
              <Tile k="Shared by e-mail" v={d.data.shared.emails} />
            </div>
          )}
          {(t.assigned > 0 || t.queued > 0) && <Alert tone="info">{plural(t.assigned, "student")} assigned and not sent yet{t.queued ? `; ${t.queued} being sent` : ""}. Review & publish sends them.</Alert>}
          {campId && (
            <div className="flex flex-wrap gap-2">
              <button type="button" className={btnSecondary} disabled={!t.awaiting || remindStudents.isPending} onClick={() => run(async () => { const r = await remindStudents.mutateAsync({ campId }); return `${plural(r.reminded, "student")} reminded${r.skipped ? ` (${r.skipped} reminded recently or without e-mail)` : ""}.`; })}>
                <Bell className="h-3.5 w-3.5" aria-hidden="true" /> Remind students awaiting
              </button>
              <button type="button" className={btnSecondary} disabled={!d.data.schoolsAwaiting.length || remindSchools.isPending} onClick={() => run(async () => { const r = await remindSchools.mutateAsync({ campId }); return `${plural(r.schools, "school")} reminded${r.skipped.length ? ` (${r.skipped.length} skipped: reminded recently or no recipient)` : ""}.`; })}>
                <Mail className="h-3.5 w-3.5" aria-hidden="true" /> Remind their schools
              </button>
              <button type="button" className={btnSecondary} disabled={!(t.emails.failed + t.schoolEmailFailures) || retry.isPending} onClick={() => run(async () => { const r = await retry.mutateAsync({ campId }); return `${plural(r.retried, "failed e-mail")} queued again.`; })}>
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" /> Retry failed e-mails
              </button>
            </div>
          )}
          <div className="grid gap-4 xl:grid-cols-2">
            <TableCard>
              <thead><tr className="border-b border-gray-100 bg-gray-50/60 text-left"><th className={th}>{campId ? "Subject" : "Camp"}</th><th className={th}>Selected</th><th className={th}>Sent</th><th className={th}>Confirmed</th><th className={th}>Declined</th><th className={th}>Awaiting</th></tr></thead>
              <tbody className="divide-y divide-gray-100">
                {(campId ? d.data.bySubject.map((s) => ({ key: s.subject, name: s.subject, ...s })) : d.data.byCamp.map((c) => ({ key: c.campId, name: c.campName, ...c }))).map((r) => (
                  <tr key={r.key}><td className={td}>{r.name}</td><td className={td}>{r.selected}</td><td className={td}>{r.published}</td><td className={td}>{r.confirmed}</td><td className={td}>{r.declined}</td><td className={td}>{r.awaiting}</td></tr>
                ))}
                {!(campId ? d.data.bySubject.length : d.data.byCamp.length) && <TableMessage colSpan={6}>Nobody selected yet.</TableMessage>}
              </tbody>
            </TableCard>
            <TableCard>
              <thead><tr className="border-b border-gray-100 bg-gray-50/60 text-left"><th className={th}>Schools with students awaiting</th><th className={th}>Awaiting</th><th className={th}><span className="sr-only">Actions</span></th></tr></thead>
              <tbody className="divide-y divide-gray-100">
                {d.data.schoolsAwaiting.length === 0 ? <TableMessage colSpan={3}>No school is waiting for an answer.</TableMessage> : d.data.schoolsAwaiting.map((s) => (
                  <tr key={s.schoolId}>
                    <td className={td}>{s.schoolName}{s.district && <span className="text-xs text-gray-500"> · {s.district}</span>}</td>
                    <td className={td}>{s.awaiting}</td>
                    <td className={`${td} text-right`}>
                      {campId && <button type="button" className={btnSecondary} disabled={remindSchools.isPending} onClick={() => run(async () => { const r = await remindSchools.mutateAsync({ campId, schoolIds: [s.schoolId] }); return r.schools ? `${s.schoolName} reminded.` : `${s.schoolName} was not reminded (${r.skipped[0]?.reason === "NO_RECIPIENT" ? "no recipient" : "reminded recently"}).`; })}>Remind school</button>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </TableCard>
          </div>
          {!campId && <p className="text-xs text-gray-500">Choose a camp to remind students and schools or retry failed e-mails.</p>}
        </>
      )}
    </div>
  );
}

// ── Select students ─────────────────────────────────────────────────────────────────────────────────────────────

const GRADES = ["S1", "S2", "S3", "S4", "S5", "S6"] as const;

function SelectTab({ options, manage, canPublish = true }: { options: CampOptions; manage: boolean; canPublish?: boolean }) {
  const { camps, camp, setCampId } = useCampChoice(options);
  const [disciplineId, setDisciplineId] = useState<string>("");
  if (!camp) return <NoCamp manage={manage} />;
  const subjectId = camp.disciplineId ?? (disciplineId || options.subjects[0]?.id || "");
  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <CampSelect camps={camps} value={camp.id} onChange={setCampId} />
        {camp.disciplineId ? (
          <div className={label}>Subject<div className="mt-1 rounded-lg border border-gray-200 bg-gray-50 px-3 py-2 text-sm font-normal">{camp.subject} (this camp&apos;s subject)</div></div>
        ) : (
          <label className={`block ${label}`}>Subject of the students you assign
            <select className={field} value={subjectId} onChange={(e) => setDisciplineId(e.target.value)}>
              {options.subjects.map((s) => <option key={s.id} value={s.id}>{s.subject}</option>)}
            </select>
          </label>
        )}
      </div>
      {/* Owner 2027-01-01: add everyone a saved Students report lists. */}
      <CampFromReport key={`report:${camp.id}:${subjectId}`} campId={camp.id} campName={camp.campName} subjectId={camp.disciplineId ? undefined : subjectId || undefined} canPublish={canPublish} />
      {/* Keyed by camp and subject: the ticks and messages start afresh. */}
      <SelectList key={`${camp.id}:${subjectId}`} camp={camp} subjectId={subjectId} options={options} canPublish={canPublish} />
    </div>
  );
}

function SelectList({ camp, subjectId, options, canPublish }: { camp: CampListItem; subjectId: string; options: CampOptions; canPublish: boolean }) {
  const locations = useSchoolLocations();
  const subject = options.subjects.find((s) => s.id === subjectId);
  const [f, setF] = useState<Omit<CandidateFilters, "campId" | "disciplineId">>({ page: 1, limit: LIST_PAGE_SIZE, assigned: "no" });
  const [school, setSchool] = useState<{ id: string; name: string } | null>(null);
  const [search, setSearch] = useState("");
  useEffect(() => { const t = setTimeout(() => setF((p) => ({ ...p, search: search.trim() || undefined, page: 1 })), 350); return () => clearTimeout(t); }, [search]);
  const filters: CandidateFilters = { campId: camp.id, disciplineId: subjectId || undefined, schoolId: school?.id, ...f };
  const candidates = useCampCandidates(filters);
  const assign = useAssignCampers();
  const unassign = useUnassignCamper();
  const [ticked, setTicked] = useState<Set<string>>(() => new Set());
  const [busyAll, setBusyAll] = useState(false);
  const [msg, setMsg] = useState<Msg>(null);
  const data = candidates.data;
  const students = data?.students ?? [];
  const selectable = (c: CampCandidate) => !c.thisCamp;
  const pageSelectable = students.filter(selectable);
  const allOnPage = pageSelectable.length > 0 && pageSelectable.every((s) => ticked.has(s.studentId));
  const setFilter = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((p) => ({ ...p, [k]: e.target.value || undefined, page: 1 }));
  const districts = useMemo(() => (locations.data ?? []).flatMap((p) => p.districts.map((d) => d.district)).sort(), [locations.data]);
  const pages = data ? Math.max(1, Math.ceil(data.total / data.limit)) : 1;
  const toggle = (id: string) => setTicked((p) => { const n = new Set(p); if (n.has(id)) n.delete(id); else n.add(id); return n; });

  return (
    <div className="space-y-4">
      {msg && <Alert tone={msg.tone}>{msg.text}</Alert>}
      <Card className="p-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className={`${label} sm:col-span-2`}>Search<input className={field} placeholder="Name, username or school" value={search} onChange={(e) => setSearch(e.target.value)} /></label>
          <SchoolPicker value={school} onChange={(s) => { setSchool(s); setF((p) => ({ ...p, page: 1 })); }} />
          <label className={label}>District
            <select className={field} value={f.district ?? ""} onChange={setFilter("district")}><option value="">All districts</option>{districts.map((d) => <option key={d} value={d}>{d}</option>)}</select>
          </label>
          <label className={label}>Level (programme)
            <select className={field} value={f.divisionId ?? ""} onChange={setFilter("divisionId")}><option value="">All levels</option>{options.levels.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}</select>
          </label>
          <label className={label}>Grade
            <select className={field} value={f.gradeLevel ?? ""} onChange={setFilter("gradeLevel")}><option value="">All grades</option>{GRADES.map((g) => <option key={g} value={g}>{g}</option>)}</select>
          </label>
          <label className={label}>Gender
            <select className={field} value={f.gender ?? ""} onChange={setFilter("gender")}><option value="">All</option><option value="FEMALE">Female</option><option value="MALE">Male</option></select>
          </label>
          <label className={label}>Selected on a {subject?.subject ?? ""} paper
            <select className={field} value={f.selected ?? ""} onChange={setFilter("selected")}><option value="">Any</option><option value="yes">Yes (Selected or Confirmed)</option><option value="no">No</option></select>
          </label>
          <label className={label}>In this camp
            <select className={field} value={f.assigned ?? ""} onChange={setFilter("assigned")}><option value="">Everyone</option><option value="no">Not yet in this camp</option><option value="yes">Already in this camp</option></select>
          </label>
        </div>
      </Card>
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" className={btnPrimary} disabled={!ticked.size || assign.isPending} onClick={async () => {
          setMsg(null);
          try {
            const r = await assign.mutateAsync({ campId: camp.id, disciplineId: camp.disciplineId ? undefined : subjectId, studentIds: [...ticked] });
            setTicked(new Set());
            setMsg({ tone: "success", text: `${plural(r.assigned, "student")} assigned to the ${camp.campName}${camp.disciplineId ? "" : ` (${subject?.subject})`}.${r.alreadyInCamp ? ` ${r.alreadyInCamp} already in this camp.` : ""} ${canPublish ? "Nothing is sent until you publish under Review & publish." : "Nothing is sent: someone with sending access publishes the invitations."}` });
          } catch (e) { setMsg({ tone: "error", text: errorMessage(e) }); }
        }}>
          <UserPlus className="h-3.5 w-3.5" aria-hidden="true" /> Assign {plural(ticked.size, "ticked student")} to this camp
        </button>
        <button type="button" className={btnSecondary} disabled={!data?.total || busyAll} onClick={async () => {
          setBusyAll(true); setMsg(null);
          try {
            const r = await campInvitationsApi.candidateIds({ ...filters, assigned: "no" });
            setTicked((p) => new Set([...p, ...r.ids]));
            setMsg({ tone: "info", text: `${plural(r.ids.length, "student")} matching the filters ticked${r.truncated ? " (the first 5,000)" : ""}.` });
          } catch (e) { setMsg({ tone: "error", text: errorMessage(e) }); } finally { setBusyAll(false); }
        }}>{busyAll && <Spinner className="h-3.5 w-3.5" />}Tick all matching students</button>
        {ticked.size > 0 && <button type="button" className={btnSecondary} onClick={() => setTicked(new Set())}>Clear ticks</button>}
        <span className="text-xs text-gray-600">{data ? `${plural(data.total, "student")} match` : ""}</span>
      </div>
      {candidates.isPending ? <LoadingBlock /> : candidates.isError ? <ErrorState error={candidates.error} onRetry={() => candidates.refetch()} /> : (
        <>
          <TableCard>
            <thead>
              <tr className="border-b border-gray-100 bg-gray-50/60 text-left">
                <th className={th}><input type="checkbox" aria-label="Tick everyone on this page" disabled={!pageSelectable.length} checked={allOnPage}
                  onChange={() => setTicked((p) => { const n = new Set(p); for (const s of pageSelectable) { if (allOnPage) n.delete(s.studentId); else n.add(s.studentId); } return n; })} /></th>
                <th className={th}>Student</th><th className={th}>School</th><th className={th}>Selected papers</th><th className={th}>Camps</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {students.length === 0 ? <TableMessage colSpan={5}>No student matches these filters.</TableMessage> : students.map((s) => (
                <tr key={s.studentId} className="align-top">
                  <td className={td}><input type="checkbox" aria-label={`Tick ${s.name}`} disabled={!selectable(s)} checked={ticked.has(s.studentId)} onChange={() => toggle(s.studentId)} /></td>
                  <td className={td}>
                    <div className="font-semibold text-gray-900">{s.name}</div>
                    <div className="text-xs text-gray-500">{[s.username, s.gradeLevel, s.level, s.gender === "FEMALE" ? "Female" : s.gender === "MALE" ? "Male" : null].filter(Boolean).join(" · ")}</div>
                    {!s.hasEmail && <div className="text-xs text-red-700">No usable e-mail address</div>}
                  </td>
                  <td className={td}>{s.schoolName ?? "—"}{s.district && <div className="text-xs text-gray-500">{s.district}</div>}</td>
                  <td className={td}>{s.selectedPapers.length ? s.selectedPapers.map((p) => <div key={p.test} className="text-xs text-emerald-700">{p.test} ({p.subject}): {p.status === "CONFIRMED" ? "Confirmed" : "Selected"}</div>) : <span className="text-xs text-gray-500">—</span>}</td>
                  <td className={td}>
                    {s.thisCamp && <Badge className={TONE.blue}>In this camp ({s.thisCamp.subject})</Badge>}
                    {/* Owner 2026-12-27: a draft (not yet published) can be taken out here. */}
                    {s.thisCamp?.id && s.thisCamp.status === "ASSIGNED" && (
                      <div className="mt-1.5">
                        <button type="button" className={`${btnSecondary} !px-2.5 !py-1 text-xs`} disabled={unassign.isPending} data-testid="camp-remove-draft" onClick={async () => {
                          setMsg(null);
                          try { await unassign.mutateAsync(s.thisCamp!.id!); setMsg({ tone: "success", text: `${s.name} was taken out of the ${camp.campName}.` }); } catch (e) { setMsg({ tone: "error", text: errorMessage(e) }); }
                        }}><X className="h-3.5 w-3.5" aria-hidden="true" /> Remove</button>
                      </div>
                    )}
                    {s.otherCamps.map((c) => <div key={c} className="text-xs text-gray-500">{c}</div>)}
                    {!s.thisCamp && !s.otherCamps.length && <span className="text-xs text-gray-500">—</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </TableCard>
          {pages > 1 && (
            <div className="flex items-center justify-end gap-2 text-sm text-gray-700">
              <button type="button" className={btnSecondary} disabled={(f.page ?? 1) <= 1} onClick={() => setF((p) => ({ ...p, page: (p.page ?? 1) - 1 }))}>Previous</button>
              <span>Page {f.page ?? 1} of {pages}</span>
              <button type="button" className={btnSecondary} disabled={(f.page ?? 1) >= pages} onClick={() => setF((p) => ({ ...p, page: (p.page ?? 1) + 1 }))}>Next</button>
            </div>
          )}
        </>
      )}
    </div>
  );
}

// ── Review & publish ────────────────────────────────────────────────────────────────────────────────────────────

function PublishTab({ options, manage }: { options: CampOptions; manage: boolean }) {
  const { camps, camp, setCampId } = useCampChoice(options);
  if (!camp) return <NoCamp manage={manage} />;
  return (
    <div className="space-y-4">
      <div className="max-w-md"><CampSelect camps={camps} value={camp.id} onChange={setCampId} /></div>
      <ReviewCamp key={camp.id} campId={camp.id} />
    </div>
  );
}

function SchoolRecipients({ school, value, onChange }: { school: ReviewSchool; value: string; onChange: (v: string) => void }) {
  const parsed = parseRecipients(value);
  return (
    <label className={`block ${label}`}>School e-mail recipients
      <textarea className={`${field} font-mono text-xs`} rows={2} value={value} onChange={(e) => onChange(e.target.value)} placeholder="One or more e-mail addresses" />
      <span className="mt-1 block text-xs font-normal text-gray-500">
        {school.recipients.length ? `Proposed: ${school.recipients.map((r) => r.label).join(", ")}.` : "No coordinator or school e-mail address is known."}
        {parsed.invalid.length ? <span className="text-red-700"> Not an e-mail address: {parsed.invalid.join(", ")}.</span> : null}
        {!parsed.emails.length ? <span className="text-amber-700"> Without a recipient this school receives no e-mail (its students still do).</span> : null}
      </span>
    </label>
  );
}

function ReviewCamp({ campId }: { campId: string }) {
  const review = useCampReview(campId);
  const publish = usePublishCamp();
  const unassign = useUnassignCamper();
  const [recipients, setRecipients] = useState<Record<string, string>>({});
  const [letterOf, setLetterOf] = useState<{ id: string; name: string } | null>(null);
  const [confirm, setConfirm] = useState(false);
  const [publicationId, setPublicationId] = useState<string | null>(null);
  const [msg, setMsg] = useState<Msg>(null);
  // The schools are e-mailed now (default), or later with a notice (owner 2026-12-11: "I can choose to notify the people at any time").
  const [notifySchools, setNotifySchools] = useState(true);
  const progress = useCampPublication(publicationId);
  const r = review.data;
  const valueOf = (s: ReviewSchool) => recipients[s.schoolId ?? ""] ?? s.recipients.map((x) => x.email).join(", ");
  const invalid = (r?.schools ?? []).some((s) => s.schoolId && parseRecipients(valueOf(s)).invalid.length > 0);
  return (
    <div className="space-y-4">
      {msg && <Alert tone={msg.tone}>{msg.text}</Alert>}
      {publicationId && progress.data && (
        <div data-testid="publication-progress"><Card className="p-4">
          <div className="flex items-center justify-between text-sm">
            <span className="font-semibold text-gray-900">{progress.data.finished ? "Published" : "Sending in the background…"}</span>
            <span>{progress.data.processed} / {progress.data.total} students{progress.data.finished ? (progress.data.notifySchools === false ? " · schools not e-mailed (notify them under Invitations)" : ` · ${plural(progress.data.schoolEmails, "school e-mail")}`) : ""}</span>
          </div>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-gray-100"><div className="h-full bg-brand transition-all" style={{ width: `${progress.data.total ? Math.round((progress.data.processed / progress.data.total) * 100) : 100}%` }} /></div>
          {progress.data.finished && <p className="mt-2 text-xs text-gray-600">The e-mails are delivered by the outbox in the next minutes; follow them under Invitations.</p>}
        </Card></div>
      )}
      {review.isPending ? <LoadingBlock /> : review.isError ? <ErrorState error={review.error} onRetry={() => review.refetch()} /> : r && (
        r.total === 0 ? <Alert tone="info">Nobody is waiting to be published in this camp. Assign students under Select students.</Alert> : (
          <>
            {!r.camp.open && <Alert tone="error">The confirmation deadline of this camp has passed: change it under Camps before publishing.</Alert>}
            <Card className="p-4 text-sm text-gray-700">
              <span className="font-semibold text-gray-900">{plural(r.total, "student")}</span> in {plural(r.schools.length, "school")} will receive their personal letter attached to an e-mail and in their account{notifySchools ? ", and each school one e-mail with the school letter listing its students" : ""}.
              {r.withoutEmail ? <span className="text-amber-700"> {plural(r.withoutEmail, "student")} without a usable e-mail address will only find the invitation in their account and through their school.</span> : null}
              {r.schoolsWithoutRecipient ? <span className="text-amber-700"> {plural(r.schoolsWithoutRecipient, "school")} without a known recipient: add one below.</span> : null}
            </Card>
            {r.schools.map((s) => (
              <Card key={s.schoolId ?? "none"} className="space-y-3 p-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h3 className="text-base font-bold text-gray-900">{s.schoolName}{s.district && <span className="text-sm font-normal text-gray-500"> · {s.district}</span>}</h3>
                  <span className="text-xs text-gray-600">{plural(s.students.length, "student")}</span>
                </div>
                <ul className="divide-y divide-gray-100 rounded-lg border border-gray-100">
                  {s.students.map((st) => (
                    <li key={st.id} className="flex flex-wrap items-center gap-2 px-3 py-2 text-sm">
                      <span className="flex-1 font-medium text-gray-900">{st.name} <span className="font-normal text-gray-500">· {st.subject}</span>{!st.hasEmail && <span className="text-xs text-amber-700"> · no e-mail</span>}</span>
                      <button type="button" className={btnSecondary} onClick={() => setLetterOf({ id: st.id, name: st.name })}><Eye className="h-3.5 w-3.5" aria-hidden="true" /> Preview letter</button>
                      <button type="button" className={btnSecondary} disabled={unassign.isPending} onClick={async () => { try { await unassign.mutateAsync(st.id); } catch (e) { setMsg({ tone: "error", text: errorMessage(e) }); } }}><X className="h-3.5 w-3.5" aria-hidden="true" /> Remove</button>
                    </li>
                  ))}
                </ul>
                {s.schoolId && <SchoolRecipients school={s} value={valueOf(s)} onChange={(v) => setRecipients((p) => ({ ...p, [s.schoolId!]: v }))} />}
              </Card>
            ))}
            {/* Owner 2027-01-01: "I want to choose whether notifying the school or not". */}
            <fieldset className="rounded-2xl border border-gray-100 bg-white p-4 shadow-sm" data-testid="camp-notify-schools">
              <legend className="px-1 text-sm font-bold text-gray-900">The students&apos; schools</legend>
              <div className="mt-1 grid gap-2 sm:grid-cols-2">
                {([[true, "Notify the schools", "Each school gets one e-mail listing its invited students."], [false, "Do not notify the schools", "Only the students are told. You can notify the schools later from Invitations."]] as const).map(([v, title, hint]) => (
                  <label key={String(v)} className={`flex cursor-pointer items-start gap-2.5 rounded-xl border p-3 text-sm ${notifySchools === v ? "border-brand bg-brand-light" : "border-gray-200 hover:border-brand/40"}`}>
                    <input type="radio" name="notify-schools" className="mt-0.5 accent-brand" checked={notifySchools === v} onChange={() => setNotifySchools(v)} data-testid={v ? "camp-notify-yes" : "camp-notify-no"} />
                    <span><span className="block font-semibold text-gray-900">{title}</span><span className="block text-gray-600">{hint}</span></span>
                  </label>
                ))}
              </div>
            </fieldset>
            <div className="flex flex-wrap items-center justify-end gap-4">
              <button type="button" className={btnPrimary} disabled={!r.camp.open || invalid || publish.isPending} onClick={() => setConfirm(true)}><Send className="h-3.5 w-3.5" aria-hidden="true" /> Publish {plural(r.total, "invitation")}</button>
            </div>
          </>
        )
      )}
      {letterOf && <LetterDialog id={letterOf.id} name={letterOf.name} onClose={() => setLetterOf(null)} />}
      {confirm && r && (
        <ConfirmDialog
          title={`Publish ${plural(r.total, "invitation")}?`}
          body={`Each student receives their personal letter attached to an e-mail and in their account${notifySchools ? `, and each of the ${plural(r.schools.filter((s) => s.schoolId).length, "school")} one e-mail with the school letter listing its students` : "; the schools are not e-mailed now (notify them later from Invitations)"}. Sending happens in the background; you can follow it here and under Invitations.`}
          confirmLabel="Publish"
          onClose={() => setConfirm(false)}
          onConfirm={async () => {
            const chosen = Object.fromEntries(r.schools.filter((s) => s.schoolId).map((s) => [s.schoolId!, parseRecipients(valueOf(s)).emails]));
            const pub = await publish.mutateAsync({ campId, schoolRecipients: chosen, notifySchools });
            setPublicationId(pub.id);
            setMsg({ tone: "success", text: `${plural(pub.total, "invitation")} queued for publication.` });
          }}
        />
      )}
    </div>
  );
}

// ── Invitations ─────────────────────────────────────────────────────────────────────────────────────────────────

function StreamCell({ id, stream }: { id: string; stream: string | null }) {
  const save = useUpdateCampInvitation();
  const [v, setV] = useState(stream ?? "");
  const [error, setError] = useState<string | null>(null);
  const changed = v.trim() !== (stream ?? "");
  return (
    <form className="flex items-center gap-1" onSubmit={async (e) => { e.preventDefault(); setError(null); try { await save.mutateAsync({ id, stream: v.trim() }); } catch (err) { setError(errorMessage(err)); } }}>
      <input aria-label="Stream" className="w-24 rounded-md border border-gray-300 px-2 py-1 text-sm" value={v} maxLength={60} onChange={(e) => setV(e.target.value)} />
      {changed && <button type="submit" className={btnSecondary} disabled={save.isPending}>Save</button>}
      {error && <span className="text-xs text-red-700">{error}</span>}
    </form>
  );
}

function EmailsDialog({ inv, onClose }: { inv: CampInvitationRow; onClose: () => void }) {
  const emails = useCampEmails({ invitationId: inv.id });
  const corrections = useCampCorrections(inv.id);
  return (
    <Modal title={`History: ${inv.studentName}`} onClose={onClose} wide>
      <h3 className="text-sm font-bold text-gray-900">E-mails</h3>
      {emails.isPending ? <LoadingBlock /> : emails.isError ? <ErrorState error={emails.error} /> : (
        <ul className="mt-2 divide-y divide-gray-100 text-sm">
          {emails.data.length === 0 ? <li className="py-2 text-gray-500">No e-mail yet.</li> : emails.data.map((e) => (
            <li key={e.id} className="flex flex-wrap gap-x-3 py-2">
              <span className="font-medium text-gray-900">{EMAIL_KIND_LABEL[e.kind] ?? e.kind}</span>
              <span className="text-gray-600">{e.recipient}</span>
              <span className="text-gray-500">{formatDateTime(e.createdAt)}</span>
              <Badge className={TONE[e.status === "SENT" ? "green" : e.status === "FAILED" ? "red" : "blue"]}>{DELIVERY_LABEL[e.status]}</Badge>
              {e.error && <span className="text-xs text-red-700">{e.error}</span>}
            </li>
          ))}
        </ul>
      )}
      <h3 className="mt-4 text-sm font-bold text-gray-900">Corrections of the answer</h3>
      {corrections.isPending ? <LoadingBlock /> : (corrections.data ?? []).length === 0 ? <p className="mt-1 text-sm text-gray-500">None.</p> : (
        <ul className="mt-2 divide-y divide-gray-100 text-sm">
          {corrections.data!.map((c) => (
            <li key={c.id} className="py-2">
              <div className="text-gray-900">{c.by ?? "Someone"} · {formatDateTime(c.at)}{c.reason && <span className="text-gray-600"> — “{c.reason}”</span>}</div>
              <div className="text-xs text-gray-600">{Object.entries(c.changes ?? {}).map(([k, v]) => `${k}: ${String(v.from ?? "—")} → ${String(v.to ?? "—")}`).join(" · ")}</div>
            </li>
          ))}
        </ul>
      )}
    </Modal>
  );
}

function CorrectDialog({ inv, camp, onClose }: { inv: CampInvitationRow; camp: CampListItem | undefined; onClose: () => void }) {
  const correct = useCorrectCampResponse();
  const [reason, setReason] = useState("");
  const [done, setDone] = useState(false);
  if (!camp) return null;
  const student = {
    id: inv.id, referenceNumber: inv.referenceNumber, studentName: inv.studentName, studentFirstName: inv.studentName, schoolName: inv.schoolName, subject: inv.subject, stream: inv.stream,
    camp: { id: camp.id, name: camp.campName, dates: camp.campDates, venue: camp.venue, reportingDate: camp.reportingDate, reportingTime: camp.reportingTime, arrivalMode: camp.arrivalMode, arrivalPeriods: camp.arrivalPeriods, departure: camp.departure, arrivalInstructions: camp.arrivalInstructions, additionalInstructions: camp.additionalInstructions, whatToBring: camp.whatToBring },
    confirmationDeadline: camp.confirmationDeadline, deadlineText: "", open: true, publishedAt: inv.publishedAt,
    answer: inv.response === "PENDING" ? null : { response: inv.response, arrivalDate: inv.arrivalDate, arrivalTime: inv.arrivalTime, arrivalPeriod: inv.arrivalPeriod, respondedAt: inv.respondedAt, declineReason: inv.declineReason, guardianName: inv.guardianName, guardianPhone: inv.guardianPhone, contactPhone: inv.contactPhone, notes: inv.notes },
  } as const;
  return (
    <Modal title={`Correct the answer: ${inv.studentName}`} onClose={onClose} wide>
      {done ? <Alert tone="success">The answer is corrected; the change is recorded with your name and the reason.</Alert> : (
        <div className="space-y-4">
          <Alert tone="info">Use this when the student told you their answer another way. The original and new values, your name, the date and the reason are recorded.</Alert>
          <label className={`block ${label}`}>Reason for the correction<input className={field} value={reason} maxLength={500} onChange={(e) => setReason(e.target.value)} placeholder="e.g. The school phoned to confirm" /></label>
          <CampAnswerForm inv={student} submitLabel="Save the correction" sender={{
            send: (a) => { if (reason.trim().length < 3) return Promise.reject(new Error("Give a reason for the correction (at least 3 characters).")); return correct.mutateAsync({ id: inv.id, answer: { ...a, reason: reason.trim() } }); },
            pending: correct.isPending, error: correct.error,
          }} onDone={() => setDone(true)} />
        </div>
      )}
    </Modal>
  );
}

function InvitationsTab({ options, canManage }: { options: CampOptions; canManage: boolean }) {
  const [f, setF] = useState<InvitationFilters>({ page: 1, limit: LIST_PAGE_SIZE });
  const [school, setSchool] = useState<{ id: string; name: string } | null>(null);
  const [search, setSearch] = useState("");
  useEffect(() => { const t = setTimeout(() => setF((p) => ({ ...p, search: search.trim() || undefined, page: 1 })), 350); return () => clearTimeout(t); }, [search]);
  const filters: InvitationFilters = { ...f, schoolId: school?.id };
  const list = useCampInvitations(filters);
  const retry = useRetryCampEmails();
  const resend = useResendCampInvitation();
  const remind = useRemindCampStudents();
  const [letterOf, setLetterOf] = useState<CampInvitationRow | null>(null);
  const [historyOf, setHistoryOf] = useState<CampInvitationRow | null>(null);
  const [resendOf, setResendOf] = useState<CampInvitationRow | null>(null);
  const [correctOf, setCorrectOf] = useState<CampInvitationRow | null>(null);
  const [moveOf, setMoveOf] = useState<CampInvitationRow | null>(null);
  const [msg, setMsg] = useState<Msg>(null);
  // Ticked students, across pages (owner 2026-12-11): notify chosen people about them, or download their letters.
  const [ticked, setTicked] = useState<Map<string, CampInvitationRow>>(new Map());
  const [notifyOf, setNotifyOf] = useState<{ ids?: string[]; count: number } | null>(null);
  const [zipping, setZipping] = useState(false);
  const toggle = (i: CampInvitationRow, on: boolean) => setTicked((m) => { const n = new Map(m); if (on) n.set(i.id, i); else n.delete(i.id); return n; });
  const setFilter = (k: keyof InvitationFilters) => (e: { target: { value: string } }) => setF((p) => ({ ...p, [k]: e.target.value || undefined, page: 1 }));
  const data = list.data;
  const pages = data ? Math.max(1, Math.ceil(data.total / data.limit)) : 1;
  const run = async (f2: () => Promise<string>) => { setMsg(null); try { setMsg({ tone: "success", text: await f2() }); } catch (e) { setMsg({ tone: "error", text: errorMessage(e) }); } };
  return (
    <div className="space-y-4">
      {msg && <Alert tone={msg.tone}>{msg.text}</Alert>}
      <Card className="p-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <CampSelect camps={options.camps} value={f.campId ?? ""} onChange={(v) => setF((p) => ({ ...p, campId: v || undefined, page: 1 }))} allLabel="All camps" />
          <SchoolPicker value={school} onChange={(s) => { setSchool(s); setF((p) => ({ ...p, page: 1 })); }} />
          <label className={label}>Student or reference<input className={field} value={search} onChange={(e) => setSearch(e.target.value)} /></label>
          <label className={label}>Invitation
            <select className={field} value={f.status ?? ""} onChange={setFilter("status")}><option value="">All</option><option value="ASSIGNED">Assigned (not sent)</option><option value="QUEUED">Being sent</option><option value="PUBLISHED">Sent</option></select>
          </label>
          <label className={label}>Attendance
            <select className={field} value={f.response ?? ""} onChange={setFilter("response")}><option value="">All</option><option value="PENDING">Awaiting answer</option><option value="ATTENDING">Confirmed</option><option value="DECLINED">Declined</option></select>
          </label>
          <label className={label}>Student e-mail
            <select className={field} value={f.delivery ?? ""} onChange={setFilter("delivery")}><option value="">All</option><option value="SENT">Sent</option><option value="PENDING">Queued</option><option value="FAILED">Failed</option><option value="NONE">Not sent</option></select>
          </label>
          <label className={label}>Parental form
            <select className={field} value={f.parentalForm ?? ""} onChange={setFilter("parentalForm")}><option value="">All</option><option value="UPLOADED">Uploaded</option><option value="MISSING">Not uploaded</option></select>
          </label>
        </div>
      </Card>
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm text-gray-700">{data ? plural(data.total, "invitation") : ""}</span>
        <span className="flex-1" />
        {f.campId && <button type="button" className={btnSecondary} disabled={remind.isPending} onClick={() => run(async () => { const r = await remind.mutateAsync({ campId: f.campId!, schoolId: school?.id }); return `${plural(r.reminded, "student")} reminded${r.skipped ? ` (${r.skipped} skipped: reminded recently or no e-mail)` : ""}.`; })}><Bell className="h-3.5 w-3.5" aria-hidden="true" /> Remind those awaiting</button>}
        {f.campId && <button type="button" className={btnSecondary} disabled={remind.isPending} onClick={() => run(async () => { const r = await remind.mutateAsync({ campId: f.campId!, schoolId: school?.id, missingForm: true }); return `${plural(r.reminded, "student")} reminded to upload the signed parental form${r.skipped ? ` (${r.skipped} skipped: reminded recently or no e-mail)` : ""}.`; })}><Bell className="h-3.5 w-3.5" aria-hidden="true" /> Remind: parental form missing</button>}
        {f.campId && <button type="button" className={btnSecondary} disabled={retry.isPending} onClick={() => run(async () => { const r = await retry.mutateAsync({ campId: f.campId!, schoolId: school?.id }); return `${plural(r.retried, "failed e-mail")} queued again.`; })}><RefreshCw className="h-3.5 w-3.5" aria-hidden="true" /> Retry failed e-mails</button>}
        {f.campId && <button type="button" className={btnSecondary} onClick={() => setNotifyOf({ count: 0 })}><Megaphone className="h-3.5 w-3.5" aria-hidden="true" /> Notify about this camp</button>}
        <button type="button" className={btnSecondary} disabled={!data?.total} onClick={() => run(async () => { saveFile(await campInvitationsApi.invitationsCsv(filters)); return "The CSV is downloaded."; })}><Download className="h-3.5 w-3.5" aria-hidden="true" /> Export CSV</button>
      </div>
      {ticked.size > 0 && (
        <div className="sticky top-2 z-10 flex flex-wrap items-center gap-2 rounded-xl border border-brand/30 bg-blue-50 px-4 py-3 text-sm" data-testid="camp-ticked-bar">
          <span className="font-semibold text-gray-900">{plural(ticked.size, "student")} ticked</span>
          <span className="flex-1" />
          <button type="button" className={btnPrimary} onClick={() => setNotifyOf({ ids: [...ticked.keys()], count: ticked.size })}><Megaphone className="h-3.5 w-3.5" aria-hidden="true" /> Notify…</button>
          <button type="button" className={btnSecondary} disabled={zipping || ticked.size > MAX_ZIP_LETTERS} title={ticked.size > MAX_ZIP_LETTERS ? `At most ${MAX_ZIP_LETTERS} letters per download` : undefined}
            onClick={async () => { setZipping(true); await run(async () => { saveFile(await campInvitationsApi.lettersZip([...ticked.keys()])); return `${plural(ticked.size, "letter")} downloaded as one ZIP.`; }); setZipping(false); }}>
            {zipping ? <Spinner className="h-3.5 w-3.5" /> : <Archive className="h-3.5 w-3.5" aria-hidden="true" />} Download letters (ZIP)
          </button>
          <button type="button" className={btnSecondary} onClick={() => setTicked(new Map())}><X className="h-3.5 w-3.5" aria-hidden="true" /> Clear</button>
        </div>
      )}
      {list.isPending ? <LoadingBlock /> : list.isError ? <ErrorState error={list.error} onRetry={() => list.refetch()} /> : (
        <>
          <TableCard>
            <thead>
              <tr className="border-b border-gray-100 bg-gray-50/60 text-left">
                <th className={`${th} w-8`}>
                  <input type="checkbox" className="accent-brand" aria-label="Tick every student of this page"
                    checked={!!data?.invitations.length && data.invitations.every((i) => ticked.has(i.id))}
                    onChange={(e) => setTicked((m) => { const n = new Map(m); for (const i of data?.invitations ?? []) { if (e.target.checked) n.set(i.id, i); else n.delete(i.id); } return n; })} />
                </th>
                <th className={th}>Student</th><th className={th}>Camp</th><th className={th}>Stream</th><th className={th}>Status</th><th className={th}>Arrival</th><th className={th}>Parent or guardian</th><th className={th}><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {data!.invitations.length === 0 ? <TableMessage colSpan={8}>No invitation matches these filters.</TableMessage> : data!.invitations.map((i) => {
                const st = invitationState(i);
                return (
                  <tr key={i.id} className="align-top">
                    <td className={td}><input type="checkbox" className="accent-brand" aria-label={`Tick ${i.studentName}`} checked={ticked.has(i.id)} onChange={(e) => toggle(i, e.target.checked)} /></td>
                    <td className={td}>
                      <div className="font-semibold text-gray-900">{i.studentName}</div>
                      {i.studentEmail && <div className="text-xs text-gray-500">{i.studentEmail}</div>}
                      <div className="text-xs text-gray-500">{[i.schoolName, i.schoolCode && `code ${i.schoolCode}`, i.district].filter(Boolean).join(" · ") || "—"}</div>
                      {i.referenceNumber && <div className="text-xs text-gray-500">{i.referenceNumber}</div>}
                    </td>
                    <td className={td}>{i.campName}<div className="text-xs text-gray-500">{i.subject} Olympiad{i.level ? ` · ${i.level}` : ""}{i.gradeLevel ? ` · ${i.gradeLevel}` : ""}</div></td>
                    <td className={td}><StreamCell key={`${i.id}:${i.stream ?? ""}`} id={i.id} stream={i.stream} /></td>
                    <td className={td}>
                      <Badge className={TONE[st.tone]}>{st.label}</Badge>
                      {i.status === "PUBLISHED" && <div className="mt-1 text-xs text-gray-500">E-mail: {DELIVERY_LABEL[i.emailState]}{i.resendCount ? ` · resent ${i.resendCount}×` : ""}{i.reminderCount ? ` · reminded ${i.reminderCount}×` : ""}</div>}
                      {i.respondedAt && <div className="text-xs text-gray-500">{RESPONSE_LABEL[i.response]} {formatDateTime(i.respondedAt)}</div>}
                      {i.declineReason && <div className="text-xs text-gray-600">“{i.declineReason}”</div>}
                      {i.status === "PUBLISHED" && i.parentalForm && (i.parentalForm.uploaded ? (
                        <div className="text-xs text-emerald-700">Parental form uploaded{i.parentalForm.uploadedAt ? ` ${formatDateTime(i.parentalForm.uploadedAt)}` : ""}{" · "}
                          <button type="button" className="font-semibold text-brand hover:underline" onClick={() => run(async () => { saveFile(await campInvitationsApi.parentalForm(i.id)); return `The signed parental form of ${i.studentName} is downloaded.`; })}>Open</button>
                        </div>
                      ) : <div className="text-xs text-amber-700">Parental form not uploaded</div>)}
                    </td>
                    <td className={td}>{i.response === "ATTENDING" ? arrivalOf(i) : "—"}</td>
                    <td className={td}>{i.guardianName || i.guardianPhone ? [i.guardianName, i.guardianPhone].filter(Boolean).join(", ") : "—"}{i.contactPhone && <div className="text-xs text-gray-600">Student: {i.contactPhone}</div>}</td>
                    <td className={`${td} whitespace-nowrap`}>
                      <div className="flex flex-wrap justify-end gap-1.5">
                        <button type="button" className={btnSecondary} onClick={() => setLetterOf(i)} aria-label={`Letter of ${i.studentName}`}><FileText className="h-3.5 w-3.5" aria-hidden="true" /></button>
                        <button type="button" className={btnSecondary} onClick={() => setHistoryOf(i)} aria-label={`History of ${i.studentName}`}><History className="h-3.5 w-3.5" aria-hidden="true" /></button>
                        {i.status === "PUBLISHED" && i.emailState === "FAILED" && <button type="button" className={btnSecondary} onClick={() => run(async () => { const r = await retry.mutateAsync({ invitationId: i.id }); return `${plural(r.retried, "failed e-mail")} of ${i.studentName} queued again.`; })}><RefreshCw className="h-3.5 w-3.5" aria-hidden="true" /> Retry</button>}
                        {i.status === "PUBLISHED" && <button type="button" className={btnSecondary} onClick={() => setResendOf(i)}><RotateCcw className="h-3.5 w-3.5" aria-hidden="true" /> Resend</button>}
                        {i.status === "PUBLISHED" && canManage && <button type="button" className={btnSecondary} onClick={() => setCorrectOf(i)}><Pencil className="h-3.5 w-3.5" aria-hidden="true" /> Correct</button>}
                        {i.status !== "QUEUED" && <button type="button" className={btnSecondary} onClick={() => setMoveOf(i)} data-testid={`move-camp-${i.id}`}><ArrowLeftRight className="h-3.5 w-3.5" aria-hidden="true" /> Move camp</button>}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </TableCard>
          {pages > 1 && (
            <div className="flex items-center justify-end gap-2 text-sm text-gray-700">
              <button type="button" className={btnSecondary} disabled={(f.page ?? 1) <= 1} onClick={() => setF((p) => ({ ...p, page: (p.page ?? 1) - 1 }))}>Previous</button>
              <span>Page {f.page ?? 1} of {pages}</span>
              <button type="button" className={btnSecondary} disabled={(f.page ?? 1) >= pages} onClick={() => setF((p) => ({ ...p, page: (p.page ?? 1) + 1 }))}>Next</button>
            </div>
          )}
        </>
      )}
      {letterOf && <LetterDialog id={letterOf.id} name={letterOf.studentName} onClose={() => setLetterOf(null)} />}
      {historyOf && <EmailsDialog inv={historyOf} onClose={() => setHistoryOf(null)} />}
      {correctOf && <CorrectDialog inv={correctOf} camp={options.camps.find((c) => c.id === correctOf.campId)} onClose={() => setCorrectOf(null)} />}
      {notifyOf && (
        <NotifyDialog invitationIds={notifyOf.ids} camp={options.camps.find((c) => c.id === f.campId) ?? null} count={notifyOf.ids ? notifyOf.count : data?.total ?? 0}
          onClose={() => setNotifyOf(null)} onDone={(text) => { setMsg({ tone: "success", text }); if (notifyOf.ids) setTicked(new Map()); }} />
      )}
      {moveOf && <MoveDialog inv={moveOf} camps={options.camps} onClose={() => setMoveOf(null)} onMoved={(text) => setMsg({ tone: "success", text })} />}
      {resendOf && (
        <ReasonDialog title={`Send the invitation again to ${resendOf.studentName}?`} body="The student receives the invitation e-mail again, with the link to their letter. The letter, the reference number and any answer are unchanged." confirmLabel="Send again"
          onClose={() => setResendOf(null)} onConfirm={async (reason) => { await resend.mutateAsync({ id: resendOf.id, reason }); setMsg({ tone: "success", text: `The invitation is sent again to ${resendOf.studentName}.` }); }} />
      )}
    </div>
  );
}

// ── Camps (manage) ──────────────────────────────────────────────────────────────────────────────────────────────

function CampForm({ c, options, onDone }: { c: CampListItem | null; options: CampOptions; onDone: (text: string) => void }) {
  const save = useSaveCamp();
  const remove = useDeleteCamp();
  const year = new Date().getFullYear();
  const [v, setV] = useState({
    year: String(c?.year ?? year), campName: c?.campName ?? `December Camp ${year}`, disciplineId: c?.disciplineId ?? "",
    campDates: c?.campDates ?? "", venue: c?.venue ?? "", reportingDate: c?.reportingDate ?? "", reportingTime: c?.reportingTime ?? "",
    arrivalMode: c?.arrivalMode ?? "EXACT_TIME", periods: (c?.arrivalPeriods ?? []).join("\n"),
    departure: c?.departure ?? "", arrivalInstructions: c?.arrivalInstructions ?? "", additionalInstructions: c?.additionalInstructions ?? "",
    whatToBring: (c?.whatToBring ?? []).join("\n"),
    confirmationDeadline: toKigaliInput(c?.confirmationDeadline), referencePrefix: c?.referencePrefix ?? "ROF/CAMP",
    signatoryName: c?.signatoryName ?? "", signatoryTitle: c?.signatoryTitle ?? "",
  });
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const set = (k: keyof typeof v) => (e: { target: { value: string } }) => setV((p) => ({ ...p, [k]: e.target.value }));
  const deadline = fromKigaliInput(v.confirmationDeadline);
  const periods = parsePeriods(v.periods);
  const complete = !!(v.campName.trim() && v.campDates.trim() && v.venue.trim() && v.reportingDate.trim() && /^\d{4}$/.test(v.year) && deadline
    && (v.arrivalMode === "PERIODS" ? periods.length > 0 : v.reportingTime.trim()));
  const locked = !!c && c.selected > 0;
  return (
    <Card className="p-4 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="text-base font-bold text-gray-900">{c ? c.campName : "New camp"}</h2>
          <p className="mt-1 text-xs text-gray-600">{c ? `${c.subject ?? "Every subject"} · ${plural(c.selected, "student")} selected · ${c.published} sent · ${c.attending} will attend · ${c.declined} declined · ${c.open ? "open" : "closed"}` : "A subject's camp (Mathematics, Physics or Computing), or a camp for every subject where each camper has their own subject."}</p>
        </div>
        {c && c.selected === 0 && <button type="button" className={btnSecondary} onClick={() => setConfirmDelete(true)}><X className="h-3.5 w-3.5" aria-hidden="true" /> Delete</button>}
      </div>
      {error && <div className="mt-3"><Alert tone="error">{error}</Alert></div>}
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <label className={label}>Camp name<input className={field} value={v.campName} onChange={set("campName")} maxLength={200} placeholder="Physics December Camp 2026" /></label>
        <label className={label}>Subject
          <select className={field} value={v.disciplineId} onChange={set("disciplineId")} disabled={locked}>
            <option value="">Every subject (each camper has their own)</option>
            {options.subjects.map((s) => <option key={s.id} value={s.id}>{s.subject}</option>)}
          </select>
          {locked && <span className="mt-1 block text-xs font-normal text-gray-500">Students are assigned: the subject cannot change.</span>}
        </label>
        <label className={label}>Year<input className={field} inputMode="numeric" value={v.year} onChange={set("year")} maxLength={4} /></label>
        <label className={label}>Camp dates<input className={field} placeholder="20 – 27 December 2026" value={v.campDates} onChange={set("campDates")} maxLength={200} /></label>
        <label className={label}>Venue<input className={field} placeholder="EXCELLA SCHOOL, Kigali" value={v.venue} onChange={set("venue")} maxLength={300} /></label>
        <label className={label}>Expected arrival date<input className={field} placeholder="Sunday, 20 December 2026" value={v.reportingDate} onChange={set("reportingDate")} maxLength={100} /></label>
        <fieldset className="sm:col-span-2">
          <legend className={label}>How students give their arrival time</legend>
          <div className="mt-1 flex flex-wrap gap-4 text-sm">
            <label className="flex items-center gap-2"><input type="radio" checked={v.arrivalMode === "EXACT_TIME"} onChange={() => setV((p) => ({ ...p, arrivalMode: "EXACT_TIME" }))} /> An exact time</label>
            <label className="flex items-center gap-2"><input type="radio" checked={v.arrivalMode === "PERIODS"} onChange={() => setV((p) => ({ ...p, arrivalMode: "PERIODS" }))} /> One of these arrival periods</label>
          </div>
        </fieldset>
        <label className={label}>Expected arrival time (in the letter){v.arrivalMode === "PERIODS" ? " — optional" : ""}<input className={field} placeholder="before 11:00 AM (Kigali time)" value={v.reportingTime} onChange={set("reportingTime")} maxLength={50} /></label>
        {v.arrivalMode === "PERIODS" && <label className={label}>Arrival periods (one per line)<textarea className={field} rows={3} value={v.periods} onChange={set("periods")} placeholder={"Morning (8:00–12:00)\nAfternoon (12:00–17:00)"} /></label>}
        <label className={`${label} sm:col-span-2`}>Departure (optional)<input className={field} placeholder="Sunday, 27 December 2026, after lunch" value={v.departure} onChange={set("departure")} maxLength={200} /></label>
        <label className={`${label} sm:col-span-2`}>Arrival instructions (optional)<textarea className={field} rows={2} value={v.arrivalInstructions} onChange={set("arrivalInstructions")} maxLength={2000} /></label>
        <label className={`${label} sm:col-span-2`}>What to bring (optional, one item per line)<textarea className={field} rows={4} value={v.whatToBring} onChange={set("whatToBring")} placeholder={"A scientific calculator, notebooks and pens\nToiletries and a bed sheet"} /></label>
        <label className={`${label} sm:col-span-2`}>Other instructions (optional)<textarea className={field} rows={2} value={v.additionalInstructions} onChange={set("additionalInstructions")} maxLength={2000} /></label>
        <label className={label}>Confirmation deadline (Kigali time)<input className={field} type="datetime-local" value={v.confirmationDeadline} onChange={set("confirmationDeadline")} /></label>
        <label className={label}>Reference prefix<input className={field} value={v.referencePrefix} onChange={set("referencePrefix")} maxLength={40} /></label>
        <label className={label}>Signatory name (optional)<input className={field} value={v.signatoryName} onChange={set("signatoryName")} maxLength={120} placeholder="Obed Nsanzimfura" /></label>
        <label className={label}>Signatory title<input className={field} value={v.signatoryTitle} onChange={set("signatoryTitle")} maxLength={120} placeholder="Program Manager" /></label>
      </div>
      <p className="mt-2 text-xs text-gray-500">Obed Nsanzimfura&apos;s signature is printed only when he is the signatory. Any other signatory appears with their name and title, without a signature. Without a signatory, the letter is signed by the Rwanda Olympiad Foundation.</p>
      <div className="mt-4 flex justify-end">
        <button type="button" className={btnPrimary} disabled={!complete || save.isPending} onClick={async () => {
          setError(null);
          const input: CampInput = {
            year: Number(v.year), campName: v.campName, disciplineId: v.disciplineId || null, campDates: v.campDates, venue: v.venue,
            reportingDate: v.reportingDate, reportingTime: v.reportingTime, arrivalMode: v.arrivalMode as CampInput["arrivalMode"], arrivalPeriods: v.arrivalMode === "PERIODS" ? periods : [],
            departure: v.departure.trim() || null, arrivalInstructions: v.arrivalInstructions.trim() || null, additionalInstructions: v.additionalInstructions.trim() || null,
            whatToBring: v.whatToBring.split(/\r?\n/).map((x) => x.trim()).filter(Boolean).slice(0, 20).map((x) => x.slice(0, 200)), confirmationDeadline: deadline!,
            referencePrefix: v.referencePrefix, signatoryName: v.signatoryName.trim() || null, signatoryTitle: v.signatoryTitle.trim() || null,
          };
          try { await save.mutateAsync({ campId: c?.id, input }); onDone(c ? "Camp details saved. Letters not yet sent follow them." : `${input.campName} created.`); } catch (e) { setError(errorMessage(e)); }
        }}>{save.isPending && <Spinner className="h-3.5 w-3.5 !text-white" />}{c ? "Save" : "Create camp"}</button>
      </div>
      {confirmDelete && c && (
        <ConfirmDialog title={`Delete the ${c.campName}?`} body="Nobody is assigned to this camp. It is removed from the list." confirmLabel="Delete" tone="danger"
          onClose={() => setConfirmDelete(false)} onConfirm={async () => { await remove.mutateAsync(c.id); onDone(`${c.campName} deleted.`); }} />
      )}
    </Card>
  );
}

function CampsTab({ options }: { options: CampOptions }) {
  const camps = useCampCamps(true);
  const [adding, setAdding] = useState(false);
  const [msg, setMsg] = useState<Msg>(null);
  if (camps.isPending) return <LoadingBlock />;
  if (camps.isError) return <ErrorState error={camps.error} onRetry={() => camps.refetch()} />;
  const done = (text: string) => { setAdding(false); setMsg({ tone: "success", text }); };
  return (
    <div className="space-y-4">
      <Alert tone="info">What the letters say about each camp. Answers close at the confirmation deadline. Letters not yet sent follow every change; letters already sent keep their text.</Alert>
      {msg && <Alert tone={msg.tone}>{msg.text}</Alert>}
      {adding ? <CampForm c={null} options={options} onDone={done} /> : (
        <button type="button" className={btnPrimary} onClick={() => { setAdding(true); setMsg(null); }}><UserPlus className="h-3.5 w-3.5" aria-hidden="true" /> New camp</button>
      )}
      {camps.data.map((c) => <CampSummary key={`${c.id}:${c.updatedAt}`} c={c} options={options} onDone={done} />)}
    </div>
  );
}

/**
 * One camp, folded (owner 2027-01-02: "the details should be hidden, unless I click to it or review it"): its name,
 * subject, dates, venue and answers; "Review details" opens the form to read or change them.
 */
function CampSummary({ c, options, onDone }: { c: CampListItem; options: CampOptions; onDone: (text: string) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <Card className="overflow-hidden">
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} data-testid={`camp-summary-${c.id}`}
        className="flex w-full flex-wrap items-center justify-between gap-3 p-4 text-left hover:bg-brand-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand sm:px-6">
        <span className="min-w-0">
          <span className="block text-base font-bold text-gray-900">{c.campName}{c.subject ? <span className="font-semibold text-gray-600"> · {c.subject}</span> : null}</span>
          <span className="mt-0.5 block text-sm text-gray-600">{[c.campDates, c.venue].filter(Boolean).join(" · ")}</span>
          <span className="mt-1.5 flex flex-wrap gap-1.5">
            <Badge className={c.open ? "bg-emerald-50 text-emerald-800" : "bg-gray-100 text-gray-700"}>{c.open ? "Open for answers" : "Closed"}</Badge>
            <Badge className="bg-brand-light text-brand">{c.published} invited · {c.attending} coming · {c.declined} not coming</Badge>
            {c.assigned > 0 && <Badge className="bg-amber-50 text-amber-800">{c.assigned} not yet published</Badge>}
          </span>
        </span>
        <span className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-sm font-semibold ${open ? "border-brand bg-brand text-white" : "border-brand/30 bg-white text-brand"}`}>
          {open ? "Hide details" : "Review details"}
          <ChevronDown className={`h-4 w-4 transition-transform ${open ? "rotate-180" : ""}`} aria-hidden="true" />
        </span>
      </button>
      {open && <div className="border-t border-gray-100"><CampForm c={c} options={options} onDone={(t) => { setOpen(false); onDone(t); }} /></div>}
    </Card>
  );
}

// ── Letter text (manage) ────────────────────────────────────────────────────────────────────────────────────────

function TemplateTab({ options }: { options: CampOptions }) {
  const template = useCampTemplate(true);
  const [msg, setMsg] = useState<Msg>(null);
  const t = template.data;
  if (template.isPending) return <LoadingBlock />;
  if (template.isError || !t) return <ErrorState error={template.error} onRetry={() => template.refetch()} />;
  return <TemplateEditor key={`${t.updatedAt ?? "default"}:${t.isDefault}`} t={t} options={options} msg={msg} setMsg={setMsg} />;
}

function TemplateEditor({ t, options, msg, setMsg }: { t: CampTemplate; options: CampOptions; msg: Msg; setMsg: (m: Msg) => void }) {
  const save = useSaveCampTemplate();
  const restore = useRestoreCampTemplate();
  const [subject, setSubject] = useState(t.subject);
  const [body, setBody] = useState(t.body);
  const [sample, setSample] = useState<DownloadedFile | null>(null);
  const [sampleCamp, setSampleCamp] = useState<string>("");
  const [sampleSubject, setSampleSubject] = useState<string>("");
  const [confirmRestore, setConfirmRestore] = useState(false);
  const bodyRef = useRef<HTMLTextAreaElement>(null);
  const changed = subject !== t.subject || body !== t.body;
  const insert = (key: string) => {
    const el = bodyRef.current;
    const token = `{{${key}}}`;
    if (!el) { setBody((b) => b + token); return; }
    const [a, b] = [el.selectionStart, el.selectionEnd];
    setBody(body.slice(0, a) + token + body.slice(b));
    requestAnimationFrame(() => { el.focus(); el.setSelectionRange(a + token.length, a + token.length); });
  };
  return (
    <div className="space-y-4">
      {msg && <Alert tone={msg.tone}>{msg.text}</Alert>}
      <Card className="p-4 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-gray-900">The letter&apos;s text and the e-mail subject</h2>
            <p className="mt-1 text-xs text-gray-600">
              {t.isDefault ? "The default ROF text." : `Last edited${t.updatedBy ? ` by ${t.updatedBy}` : ""}${t.updatedAt ? `, ${formatDateTime(t.updatedAt)}` : ""}.`}
              {" "}The letter&apos;s design adds the header, the date, the student&apos;s name and school, the subject line, the confirmation link, the signature and the footer around this text. Formatting: a blank line between paragraphs, “- ” for a bullet, **bold** (the camp&apos;s name shows in blue), *italic*, and <code>{"{{camp_details}}"}</code> on a line of its own where the Camp Details and What to Bring lists go.
            </p>
          </div>
          <button type="button" className={btnSecondary} disabled={t.isDefault || restore.isPending} onClick={() => setConfirmRestore(true)}><RotateCcw className="h-3.5 w-3.5" aria-hidden="true" /> Restore default</button>
        </div>
        <label className={`mt-4 block ${label}`}>The student&apos;s e-mail subject<input className={field} value={subject} maxLength={200} onChange={(e) => setSubject(e.target.value)} /></label>
        <label className={`mt-4 block ${label}`}>The letter&apos;s text<textarea ref={bodyRef} className={`${field} font-mono text-[13px] leading-relaxed`} rows={14} value={body} maxLength={20000} onChange={(e) => setBody(e.target.value)} /></label>
        <div className="mt-3">
          <p className="text-xs font-semibold uppercase tracking-wider text-gray-500">Placeholders (click to insert)</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {t.placeholders.map((p) => (
              <button key={p.key} type="button" title={p.description} onClick={() => insert(p.key)} className="rounded-full border border-gray-200 bg-white px-2.5 py-1 font-mono text-[11px] text-gray-700 hover:bg-gray-50">{`{{${p.key}}}`}</button>
            ))}
          </div>
        </div>
        <div className="mt-4 flex flex-wrap items-center justify-end gap-2">
          {options.camps.length > 0 && (
            <select aria-label="Sample camp" className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm" value={sampleCamp} onChange={(e) => setSampleCamp(e.target.value)}>
              {options.camps.map((c) => <option key={c.id} value={c.id}>{c.campName}</option>)}
            </select>
          )}
          <select aria-label="Sample subject" className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm" value={sampleSubject} onChange={(e) => setSampleSubject(e.target.value)}>
            <option value="">The camp&apos;s subject</option>
            {options.subjects.map((s) => <option key={s.id} value={s.id}>{s.subject}</option>)}
          </select>
          <button type="button" className={btnSecondary} onClick={async () => {
            try { setSample(await campInvitationsApi.templatePreview({ campId: sampleCamp || options.camps[0]?.id, disciplineId: sampleSubject || undefined, subject, body })); } catch (e) { setMsg({ tone: "error", text: errorMessage(e) }); }
          }}><Eye className="h-3.5 w-3.5" aria-hidden="true" /> Preview the letter</button>
          <button type="button" className={btnSecondary} disabled={!changed} onClick={() => { setSubject(t.subject); setBody(t.body); }}>Discard</button>
          <button type="button" className={btnPrimary} disabled={!changed || save.isPending} onClick={async () => {
            setMsg(null);
            try { await save.mutateAsync({ subject, body }); setMsg({ tone: "success", text: "Saved. Letters not yet sent use it; letters already sent keep their text." }); } catch (e) { setMsg({ tone: "error", text: errorMessage(e) }); }
          }}>{save.isPending && <Spinner className="h-3.5 w-3.5 !text-white" />}Save</button>
        </div>
        <PdfBox file={sample} label="Sample letter" />
      </Card>
      {confirmRestore && (
        <ConfirmDialog title="Restore the default text?" body="The e-mail subject and the letter's text go back to the default ROF text." confirmLabel="Restore default"
          onClose={() => setConfirmRestore(false)} onConfirm={async () => { await restore.mutateAsync(); setMsg({ tone: "success", text: "The default text is in use again." }); }} />
      )}
    </div>
  );
}

// ── Access (manage) ─────────────────────────────────────────────────────────────────────────────────────────────

/** Sending access: ROF Staff and Head Coaches; select students only (owner 2026-12-27): Coaches too. */
const SEND_ROLES = ["ROF_STAFF", "HEAD_COACH"] as const;
const SELECT_ROLES = ["ROF_STAFF", "HEAD_COACH", "MENTOR"] as const;
const ACCESS_LABEL: Record<CampAccess, string> = { SEND: "Full sending access", SELECT: "Select students only" };

function AccessTab() {
  const senders = useCampSenders(true);
  const grant = useGrantSender();
  const revoke = useRevokeSender();
  const [search, setSearch] = useState("");
  const [userId, setUserId] = useState("");
  const [reason, setReason] = useState("");
  const [expires, setExpires] = useState("");
  const [msg, setMsg] = useState<Msg>(null);
  const [revoking, setRevoking] = useState<string | null>(null);
  const [access, setAccess] = useState<CampAccess>("SELECT");
  const users = useAdminUsers({ search: search.trim() || undefined, limit: 20, isActive: true });
  const roles: readonly string[] = access === "SEND" ? SEND_ROLES : SELECT_ROLES;
  const candidates = useMemo(() => (users.data?.data ?? []).filter((u) => roles.includes(u.role)), [users.data, roles]);
  const already = new Set((senders.data ?? []).map((s) => s.user.id));
  return (
    <div className="space-y-4">
      <Alert tone="info">Administrators and Super Administrators manage the camps and send invitations by default. Here you can give chosen people access, one person at a time: <strong>Select students only</strong> (Coaches, Head Coaches or ROF Staff choose and remove students; they never publish or see the answers) or <strong>Full sending access</strong> (Head Coaches or ROF Staff also publish invitations and follow the answers). It can expire and be revoked at any time.</Alert>
      {msg && <Alert tone={msg.tone}>{msg.text}</Alert>}
      <Card className="p-4 sm:p-6">
        <h2 className="text-base font-bold text-gray-900">Give access</h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <label className={`${label} sm:col-span-2`}>Access
            <select className={field} value={access} onChange={(e) => { setAccess(e.target.value as CampAccess); setUserId(""); }} data-testid="camp-access-kind">
              <option value="SELECT">{ACCESS_LABEL.SELECT} — Coaches, Head Coaches, ROF Staff</option>
              <option value="SEND">{ACCESS_LABEL.SEND} — Head Coaches, ROF Staff</option>
            </select>
          </label>
          <label className={label}>Find a person<input className={field} placeholder="Name, username or e-mail" value={search} onChange={(e) => setSearch(e.target.value)} /></label>
          <label className={label}>Person
            <select className={field} value={userId} onChange={(e) => setUserId(e.target.value)}>
              <option value="">Choose…</option>
              {candidates.map((u) => <option key={u.id} value={u.id} disabled={already.has(u.id)}>{u.firstName} {u.lastName} ({roleLabel(u.role)}){already.has(u.id) ? " — has access" : ""}</option>)}
            </select>
          </label>
          <label className={`${label} sm:col-span-2`}>Reason<input className={field} placeholder={access === "SELECT" ? "e.g. Selects the Mathematics campers" : "e.g. Sends the December camp invitations"} value={reason} maxLength={500} onChange={(e) => setReason(e.target.value)} /></label>
          <label className={label}>Expires (optional, Kigali time)<input className={field} type="datetime-local" value={expires} onChange={(e) => setExpires(e.target.value)} /></label>
        </div>
        <div className="mt-4 flex justify-end">
          <button type="button" className={btnPrimary} disabled={!userId || reason.trim().length < 3 || grant.isPending} onClick={async () => {
            setMsg(null);
            try {
              await grant.mutateAsync({ userId, reason: reason.trim(), expiresAt: expires ? fromKigaliInput(expires) ?? undefined : undefined, access });
              setUserId(""); setReason(""); setExpires("");
              setMsg({ tone: "success", text: `${ACCESS_LABEL[access]} given.` });
            } catch (e) { setMsg({ tone: "error", text: errorMessage(e) }); }
          }}><UserPlus className="h-3.5 w-3.5" aria-hidden="true" /> Give access</button>
        </div>
      </Card>
      {senders.isPending ? <LoadingBlock /> : senders.isError ? <ErrorState error={senders.error} onRetry={() => senders.refetch()} /> : (
        <TableCard>
          <thead><tr className="border-b border-gray-100 bg-gray-50/60 text-left"><th className={th}>Person</th><th className={th}>Access</th><th className={th}>Reason</th><th className={th}>Given</th><th className={th}>Expires</th><th className={th}><span className="sr-only">Actions</span></th></tr></thead>
          <tbody className="divide-y divide-gray-100">
            {senders.data.length === 0 ? <TableMessage colSpan={6}>Nobody has been given access.</TableMessage> : senders.data.map((s) => (
              <tr key={s.overrideId}>
                <td className={td}><div className="font-semibold text-gray-900">{s.user.firstName} {s.user.lastName}</div><div className="text-xs text-gray-500">{roleLabel(s.user.role)} · {s.user.username}</div></td>
                <td className={td}><Badge className={(s.access ?? "SEND") === "SEND" ? TONE.blue : TONE.gray}>{ACCESS_LABEL[s.access ?? "SEND"]}</Badge></td>
                <td className={td}>{s.reason}</td>
                <td className={td}>{formatDateTime(s.grantedAt)}{s.grantedBy ? <div className="text-xs text-gray-500">by {s.grantedBy}</div> : null}</td>
                <td className={td}>{s.expiresAt ? formatDateTime(s.expiresAt) : "—"}</td>
                <td className={`${td} text-right`}><button type="button" className={btnSecondary} onClick={() => setRevoking(s.overrideId)}><X className="h-3.5 w-3.5" aria-hidden="true" /> Revoke</button></td>
              </tr>
            ))}
          </tbody>
        </TableCard>
      )}
      {revoking && (
        <ConfirmDialog title="Revoke this access?" body="This person can no longer select students for the camps (nor publish invitations or see the answers)." confirmLabel="Revoke" tone="danger"
          onClose={() => setRevoking(null)} onConfirm={async () => { await revoke.mutateAsync(revoking); setMsg({ tone: "success", text: "Access revoked." }); }} />
      )}
    </div>
  );
}

// ── The page ────────────────────────────────────────────────────────────────────────────────────────────────────

export default function CampInvitationsPage() {
  const { knownPermissions, permissionsStatus } = useSession();
  const { detection } = useBackendCapabilities();
  const tabs = campTabs(detection, knownPermissions);
  const [tab, setTab] = useState<CampTab | null>(null);
  const current = tabs.includes(tab as CampTab) ? (tab as CampTab) : tabs[0];
  const manage = !!knownPermissions?.has(MANAGE);
  const canPublish = !!knownPermissions?.has(SEND);
  const options = useCampOptions(tabs.length > 0);
  return (
    <AdminPage title="Camps" description="December Camps: select students for the Mathematics, Physics and Computing camps, publish their personal invitation letters to them and their schools, and follow their attendance confirmations.">
      {permissionsStatus === "loading" || !detection ? <LoadingBlock /> : !current ? (
        <Alert tone="info">You don&apos;t have access to the camps. Ask an Administrator if you need it.</Alert>
      ) : options.isPending ? <LoadingBlock /> : options.isError ? <ErrorState error={options.error} onRetry={() => options.refetch()} /> : (
        <>
          {tabs.length > 1 && <div className="mb-4"><FilterPills label="Section" options={tabs.map((t) => ({ value: t, label: TAB_LABEL[t] }))} value={current} onChange={setTab} /></div>}
          {current === "dashboard" && <DashboardTab options={options.data} />}
          {current === "list" && <CampListTab />}
          {current === "select" && <SelectTab options={options.data} manage={manage} canPublish={canPublish} />}
          {current === "publish" && <PublishTab options={options.data} manage={manage} />}
          {current === "invitations" && <InvitationsTab options={options.data} canManage={manage} />}
          {current === "notices" && <NoticesTab camps={options.data.camps} />}
          {current === "camps" && <CampsTab options={options.data} />}
          {current === "template" && <TemplateTab options={options.data} />}
          {current === "access" && <AccessTab />}
        </>
      )}
    </AdminPage>
  );
}
