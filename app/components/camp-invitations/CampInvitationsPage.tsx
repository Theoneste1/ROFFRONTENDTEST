"use client";

/**
 * Olympiad Camp Invitations (owner 2026-12-06), for staff in the administrators' portal and in the coach portal.
 *  - Send / Responses (campInvitations.send): choose a camp and the campers' subject, filter every active student and
 *    tick them (owner 2026-12-10), preview each student's e-mail and letter, send, follow deliveries and answers, set
 *    each camper's stream, retry failed e-mails, resend with a reason, export the answers.
 *  - Template / Camp details / Access (campInvitations.manage): the official template and letterhead, the camps (one
 *    for every subject), and who may send.
 * Nothing is sent without a person pressing Send; the backend checks every permission again.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { Download, Eye, FileText, RefreshCw, RotateCcw, Send, Upload, UserPlus, X } from "lucide-react";
import { errorMessage } from "@/lib/api/errors";
import { saveFile, type DownloadedFile } from "@/lib/api/client";
import type { CampCandidate, CampInput, CampListItem, CampSubjectOption, CampTemplate, CandidateFilters } from "@/lib/api/camp-invitations";
import { useSession } from "@/lib/auth/session";
import { roleLabel } from "@/lib/auth/role-rules";
import { useBackendCapabilities } from "@/lib/queries/capabilities";
import { useAdminUsers } from "@/lib/queries/admin";
import { useSchoolLocations } from "@/lib/queries/school-directory";
import { campInvitationsApi } from "@/lib/api/camp-invitations";
import {
  useCampCamps, useCampCandidates, useCampInvitations, useCampOptions, useCampSenders, useCampTemplate, useDeleteCamp, useGrantSender,
  useResendCampInvitation, useRestoreCampTemplate, useRestoreLetterhead, useRetryCampInvitation, useRevokeSender, useSaveCamp, useSaveCampTemplate,
  useSendCampInvitations, useSetCampStream, useUploadLetterhead,
} from "@/lib/queries/camp-invitations";
import {
  DELIVERY_LABEL, RESPONSE_LABEL, SKIP_REASON, TAB_LABEL, campTabs, fromKigaliInput, invitationState, toKigaliInput, type CampTab,
} from "@/lib/camp-invitations/rules";
import { formatDateTime } from "@/lib/format";
import PdfPages from "@/app/components/ui/PdfPages";
import { Alert, ErrorState, LoadingBlock, Spinner } from "@/app/components/ui/feedback";
import { AdminPage, Badge, Card, ConfirmDialog, FilterPills, Modal, TableCard, TableMessage, btnPrimary, btnSecondary, td, th } from "@/app/admin/components/adminUi";

const field = "mt-1 block w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/30";
const TONE = { gray: "bg-gray-100 text-gray-700", blue: "bg-blue-50 text-blue-800", green: "bg-emerald-50 text-emerald-800", red: "bg-red-50 text-red-800", amber: "bg-amber-50 text-amber-800" } as const;
type Msg = { tone: "success" | "error" | "info"; text: string } | null;

/** A PDF shown in the page (the official letter, the letterhead or a sample). */
function PdfBox({ file, label }: { file: DownloadedFile | null; label: string }) {
  if (!file) return null;
  return (
    <div className="mt-3 rounded-xl border border-gray-200 bg-gray-50 p-2">
      <div className="max-h-[70vh] overflow-auto">
        <PdfPages blob={file.blob} label={label} />
      </div>
      <div className="mt-2 flex justify-end">
        <button type="button" className={btnSecondary} onClick={() => saveFile(file)}>
          <Download className="h-3.5 w-3.5" aria-hidden="true" /> Download PDF
        </button>
      </div>
    </div>
  );
}

/** The camps and subjects for senders; the newest open camp and the first subject are chosen until the person picks. */
function useCampChoice(enabled: boolean) {
  const options = useCampOptions(enabled);
  const [campId, setCampId] = useState<string | null>(null);
  const [disciplineId, setDisciplineId] = useState<string | null>(null);
  const camps = options.data?.camps ?? [];
  const subjects = options.data?.subjects ?? [];
  const camp = camps.find((c) => c.id === campId) ?? camps.find((c) => c.open) ?? camps[0] ?? null;
  const subject = subjects.find((s) => s.id === disciplineId) ?? subjects[0] ?? null;
  return { options, camps, subjects, camp, subject, setCampId, setDisciplineId };
}

function CampSelect({ camps, value, onChange }: { camps: CampListItem[]; value: string | null; onChange: (id: string) => void }) {
  return (
    <label className="block text-sm font-semibold text-gray-700">Camp
      <select className={field} value={value ?? ""} onChange={(e) => onChange(e.target.value)}>
        {camps.map((c) => <option key={c.id} value={c.id}>{c.campName}{c.open ? "" : " (closed)"}</option>)}
      </select>
    </label>
  );
}

// ── Send ────────────────────────────────────────────────────────────────────────────────────────────────────────

function PreviewDialog({ campId, disciplineId, student, onClose }: { campId: string; disciplineId: string; student: CampCandidate; onClose: () => void }) {
  const [preview, setPreview] = useState<Awaited<ReturnType<typeof campInvitationsApi.preview>> | null>(null);
  const [pdf, setPdf] = useState<DownloadedFile | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    Promise.all([campInvitationsApi.preview(campId, disciplineId, student.studentId), campInvitationsApi.previewPdf(campId, disciplineId, student.studentId)])
      .then(([p, f]) => { if (live) { setPreview(p); setPdf(f); } })
      .catch((e) => live && setError(errorMessage(e)));
    return () => { live = false; };
  }, [campId, disciplineId, student.studentId]);
  return (
    <Modal title={`Preview: ${student.name}`} onClose={onClose} wide>
      {error ? <Alert tone="error">{error}</Alert> : !preview ? <LoadingBlock /> : (
        <div className="space-y-4 text-sm">
          {preview.warnings.map((w) => <Alert key={w} tone="info">{w}</Alert>)}
          <dl className="grid grid-cols-[max-content_1fr] gap-x-4 gap-y-1">
            <dt className="font-semibold text-gray-600">To</dt><dd>{preview.to.join(", ") || "—"}</dd>
            <dt className="font-semibold text-gray-600">Copies</dt><dd>{preview.teacherCopies.map((c) => `${c.name} <${c.email}>`).join(", ") || "None"}</dd>
            <dt className="font-semibold text-gray-600">Subject</dt><dd>{preview.subject}</dd>
          </dl>
          <details className="rounded-lg border border-gray-200 p-3">
            <summary className="cursor-pointer font-semibold">The e-mail text</summary>
            <pre className="mt-2 whitespace-pre-wrap font-sans text-gray-700">{preview.emailText}</pre>
          </details>
          <p className="font-semibold text-gray-900">The official letter (the personal link appears in the sent letter)</p>
          <PdfBox file={pdf} label={`Letter for ${student.name}`} />
        </div>
      )}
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
      <label className="mt-3 block text-sm font-semibold text-gray-700">Reason
        <textarea className={field} rows={3} value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} />
      </label>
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

function NoCamp({ manage }: { manage: boolean }) {
  return <Alert tone="info">No camp yet. {manage ? "Create one under Camp details first." : "Someone who manages the template creates it under Camp details."}</Alert>;
}

function SendTab({ manage }: { manage: boolean }) {
  const { options, camps, subjects, camp, subject, setCampId, setDisciplineId } = useCampChoice(true);
  if (options.isPending) return <LoadingBlock />;
  if (options.isError) return <ErrorState error={options.error} onRetry={() => options.refetch()} />;
  if (!camp) return <NoCamp manage={manage} />;
  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <CampSelect camps={camps} value={camp.id} onChange={setCampId} />
        <label className="block text-sm font-semibold text-gray-700">Subject of the campers you tick
          <select className={field} value={subject?.id ?? ""} onChange={(e) => setDisciplineId(e.target.value)}>
            {subjects.map((s) => <option key={s.id} value={s.id}>{s.subject}</option>)}
          </select>
        </label>
      </div>
      {/* Keyed by camp and subject: the ticks and messages start afresh. */}
      {subject && <SendList key={`${camp.id}:${subject.id}`} camp={camp} subject={subject} />}
    </div>
  );
}

const GRADES = ["S1", "S2", "S3", "S4", "S5", "S6"] as const;

function SendList({ camp, subject }: { camp: CampListItem; subject: CampSubjectOption }) {
  const locations = useSchoolLocations();
  const [f, setF] = useState<Omit<CandidateFilters, "campId" | "disciplineId">>({ page: 1, limit: 50, invited: "no" });
  const [search, setSearch] = useState("");
  // The search box filters after a short pause, not on every key.
  useEffect(() => { const t = setTimeout(() => setF((p) => ({ ...p, search: search.trim() || undefined, page: 1 })), 350); return () => clearTimeout(t); }, [search]);
  const candidates = useCampCandidates({ campId: camp.id, disciplineId: subject.id, ...f });
  const send = useSendCampInvitations();
  const retry = useRetryCampInvitation();
  const resend = useResendCampInvitation();
  // Ticks are kept across pages and filters (by student), until sent.
  const [ticked, setTicked] = useState<Map<string, CampCandidate>>(() => new Map());
  const [previewOf, setPreviewOf] = useState<CampCandidate | null>(null);
  const [resendOf, setResendOf] = useState<CampCandidate | null>(null);
  const [confirm, setConfirm] = useState(false);
  const [msg, setMsg] = useState<Msg>(null);

  const data = candidates.data;
  const open = camp.open;
  const sendable = (c: CampCandidate) => !c.invitation && c.hasEmail && open;
  const students = data?.students ?? [];
  const chosen = [...ticked.values()];
  const noCopy = chosen.filter((s) => !s.coordinators.some((c) => c.hasEmail) && !s.schoolHasEmail).length;
  const toggle = (c: CampCandidate) => setTicked((p) => { const n = new Map(p); if (n.has(c.studentId)) n.delete(c.studentId); else n.set(c.studentId, c); return n; });
  const pageSendable = students.filter(sendable);
  const allOnPage = pageSendable.length > 0 && pageSendable.every((s) => ticked.has(s.studentId));
  const setFilter = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((p) => ({ ...p, [k]: e.target.value || undefined, page: 1 }));
  const districts = useMemo(() => (locations.data ?? []).flatMap((p) => p.districts.map((d) => d.district)).sort(), [locations.data]);
  const pages = data ? Math.max(1, Math.ceil(data.total / data.limit)) : 1;

  return (
    <div className="space-y-4">
      {msg && <Alert tone={msg.tone}>{msg.text}</Alert>}
      {!open ? (
        <Alert tone="info">The confirmation deadline of the {camp.campName} has passed. Update the camp details before sending.</Alert>
      ) : (
        <Card className="p-4 text-sm text-gray-700">
          <span className="font-semibold text-gray-900">{camp.campName}</span> · {camp.campDates} · {camp.venue} · reporting {camp.reportingDate} at {camp.reportingTime} · confirm by {formatDateTime(camp.confirmationDeadline)}
        </Card>
      )}
      <Card className="p-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className="text-sm font-semibold text-gray-700 sm:col-span-2">Search
            <input className={field} placeholder="Name, username or school" value={search} onChange={(e) => setSearch(e.target.value)} />
          </label>
          <label className="text-sm font-semibold text-gray-700">District
            <select className={field} value={f.district ?? ""} onChange={setFilter("district")}>
              <option value="">All districts</option>
              {districts.map((d) => <option key={d} value={d}>{d}</option>)}
            </select>
          </label>
          <label className="text-sm font-semibold text-gray-700">Grade
            <select className={field} value={f.gradeLevel ?? ""} onChange={setFilter("gradeLevel")}>
              <option value="">All grades</option>
              {GRADES.map((g) => <option key={g} value={g}>{g}</option>)}
            </select>
          </label>
          <label className="text-sm font-semibold text-gray-700">Gender
            <select className={field} value={f.gender ?? ""} onChange={setFilter("gender")}>
              <option value="">All</option><option value="FEMALE">Female</option><option value="MALE">Male</option>
            </select>
          </label>
          <label className="text-sm font-semibold text-gray-700">Selected on a {subject.subject} paper
            <select className={field} value={f.selected ?? ""} onChange={setFilter("selected")}>
              <option value="">Any</option><option value="yes">Yes (Selected or Confirmed)</option><option value="no">No</option>
            </select>
          </label>
          <label className="text-sm font-semibold text-gray-700">Invited to this camp
            <select className={field} value={f.invited ?? ""} onChange={setFilter("invited")}>
              <option value="">Everyone</option><option value="no">Not yet invited</option><option value="yes">Already invited</option>
            </select>
          </label>
        </div>
      </Card>
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" className={btnPrimary} disabled={!chosen.length || send.isPending || !open} onClick={() => setConfirm(true)}>
          <Send className="h-3.5 w-3.5" aria-hidden="true" /> Invite {chosen.length} ticked to {subject.subject}
        </button>
        {chosen.length > 0 && <button type="button" className={btnSecondary} onClick={() => setTicked(new Map())}>Clear ticks</button>}
        <span className="text-xs text-gray-600">{data ? `${data.total} student${data.total === 1 ? "" : "s"} match` : ""}</span>
      </div>
      {candidates.isPending ? <LoadingBlock /> : candidates.isError ? <ErrorState error={candidates.error} onRetry={() => candidates.refetch()} /> : (
        <>
          <TableCard>
            <thead>
              <tr className="border-b border-gray-100 bg-gray-50/60 text-left">
                <th className={th}>
                  <input type="checkbox" aria-label="Tick everyone on this page" disabled={!pageSendable.length} checked={allOnPage}
                    onChange={() => setTicked((p) => { const n = new Map(p); for (const s of pageSendable) { if (allOnPage) n.delete(s.studentId); else n.set(s.studentId, s); } return n; })} />
                </th>
                <th className={th}>Student</th><th className={th}>School</th><th className={th}>Copies to</th><th className={th}>Invitation</th><th className={th}><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {students.length === 0 ? <TableMessage colSpan={6}>No student matches these filters.</TableMessage> : students.map((s) => {
                const state = invitationState(s.invitation);
                return (
                  <tr key={s.studentId} className="align-top">
                    <td className={td}>
                      <input type="checkbox" aria-label={`Tick ${s.name}`} disabled={!sendable(s)} checked={ticked.has(s.studentId)} onChange={() => toggle(s)} />
                    </td>
                    <td className={td}>
                      <div className="font-semibold text-gray-900">{s.name}</div>
                      <div className="text-xs text-gray-500">{[s.username, s.gradeLevel, s.level, s.gender === "FEMALE" ? "Female" : s.gender === "MALE" ? "Male" : null].filter(Boolean).join(" · ")}</div>
                      {s.selectedPapers.map((p) => <div key={p.test} className="text-xs text-emerald-700">{p.test}: {p.status === "CONFIRMED" ? "Confirmed" : "Selected"}</div>)}
                      {!s.hasEmail && <div className="text-xs text-red-700">No usable e-mail address</div>}
                    </td>
                    <td className={td}>{s.schoolName ?? "—"}{s.district && <div className="text-xs text-gray-500">{s.district}</div>}</td>
                    <td className={td}>
                      {s.coordinators.map((c) => <div key={c.name}>{c.name}{!c.hasEmail && <span className="text-xs text-amber-700"> (no e-mail)</span>}</div>)}
                      {s.schoolHasEmail && <div className="text-xs text-gray-600">The school&apos;s e-mail</div>}
                      {!s.coordinators.some((c) => c.hasEmail) && !s.schoolHasEmail && <span className="text-xs text-amber-700">No copy: student only</span>}
                    </td>
                    <td className={td}>
                      <Badge className={TONE[state.tone]}>{state.label}</Badge>
                      {s.invitation && <div className="mt-1 text-xs text-gray-500">{s.invitation.subject} · {s.invitation.referenceNumber} · {formatDateTime(s.invitation.sentAt)}{s.invitation.resendCount ? ` · resent ${s.invitation.resendCount}×` : ""}</div>}
                    </td>
                    <td className={`${td} whitespace-nowrap`}>
                      <div className="flex flex-wrap justify-end gap-2">
                        {!s.invitation && s.hasEmail && <button type="button" className={btnSecondary} onClick={() => setPreviewOf(s)}><Eye className="h-3.5 w-3.5" aria-hidden="true" /> Preview</button>}
                        {s.invitation?.failed && (
                          <button type="button" className={btnSecondary} disabled={retry.isPending} onClick={async () => {
                            try { const r = await retry.mutateAsync(s.invitation!.id); setMsg({ tone: "success", text: `${r.retried} failed e-mail${r.retried === 1 ? "" : "s"} queued again for ${s.name}.` }); } catch (e) { setMsg({ tone: "error", text: errorMessage(e) }); }
                          }}><RefreshCw className="h-3.5 w-3.5" aria-hidden="true" /> Retry</button>
                        )}
                        {s.invitation && <button type="button" className={btnSecondary} onClick={() => setResendOf(s)}><RotateCcw className="h-3.5 w-3.5" aria-hidden="true" /> Resend</button>}
                        {s.invitation && <button type="button" className={btnSecondary} onClick={async () => {
                          try { saveFile(await campInvitationsApi.invitationPdf(s.invitation!.id)); } catch (e) { setMsg({ tone: "error", text: errorMessage(e) }); }
                        }}><FileText className="h-3.5 w-3.5" aria-hidden="true" /> Letter</button>}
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
      {previewOf && <PreviewDialog campId={camp.id} disciplineId={subject.id} student={previewOf} onClose={() => setPreviewOf(null)} />}
      {resendOf?.invitation && (
        <ReasonDialog
          title={`Resend to ${resendOf.name}?`}
          body="The invitation is sent again with a NEW personal link (the old link stops working), the current camp details and copies. The reference number, the subject and any answer are kept."
          confirmLabel="Resend"
          onClose={() => setResendOf(null)}
          onConfirm={async (reason) => { await resend.mutateAsync({ id: resendOf.invitation!.id, reason }); setMsg({ tone: "success", text: `Invitation resent to ${resendOf.name}.` }); }}
        />
      )}
      {confirm && (
        <ConfirmDialog
          title={`Invite ${chosen.length} student${chosen.length === 1 ? "" : "s"} to the ${camp.campName}?`}
          body={`Subject: ${subject.subject}. Each student receives the invitation by e-mail and finds it in their LMS account, with a copy to their school's Olympiad coordinator and the school's e-mail address when known.${noCopy ? ` ${noCopy} student${noCopy === 1 ? "'s school has" : "s' schools have"} neither: only the student will receive it.` : ""} A student is never invited twice to the same camp.`}
          confirmLabel="Send"
          onClose={() => setConfirm(false)}
          onConfirm={async () => {
            const r = await send.mutateAsync({ campId: camp.id, disciplineId: subject.id, studentIds: chosen.map((c) => c.studentId) });
            setTicked(new Map());
            const skipped = r.skipped.length ? ` ${r.skipped.length} skipped (${[...new Set(r.skipped.map((x) => SKIP_REASON[x.reason] ?? x.reason))].join(", ")}).` : "";
            setMsg({ tone: r.sent.length ? "success" : "info", text: `${r.sent.length} invitation${r.sent.length === 1 ? "" : "s"} queued for sending.${skipped}` });
          }}
        />
      )}
    </div>
  );
}

// ── Responses ───────────────────────────────────────────────────────────────────────────────────────────────────

function StreamCell({ id, stream }: { id: string; stream: string | null }) {
  const save = useSetCampStream();
  const [v, setV] = useState(stream ?? "");
  const [error, setError] = useState<string | null>(null);
  const changed = v.trim() !== (stream ?? "");
  return (
    <form className="flex items-center gap-1" onSubmit={async (e) => {
      e.preventDefault();
      setError(null);
      try { await save.mutateAsync({ id, stream: v.trim() }); } catch (err) { setError(errorMessage(err)); }
    }}>
      <input aria-label="Stream" className="w-24 rounded-md border border-gray-300 px-2 py-1 text-sm" value={v} maxLength={60} onChange={(e) => setV(e.target.value)} />
      {changed && <button type="submit" className={btnSecondary} disabled={save.isPending}>Save</button>}
      {error && <span className="text-xs text-red-700">{error}</span>}
    </form>
  );
}

function ResponsesTab({ manage }: { manage: boolean }) {
  const { options, camps, camp, setCampId } = useCampChoice(true);
  const invitations = useCampInvitations(camp?.id ?? null);
  const [error, setError] = useState<string | null>(null);
  if (options.isPending) return <LoadingBlock />;
  if (options.isError) return <ErrorState error={options.error} onRetry={() => options.refetch()} />;
  if (!camp) return <NoCamp manage={manage} />;
  const rows = invitations.data?.invitations ?? [];
  const count = (r: string) => rows.filter((i) => i.response === r).length;
  return (
    <div className="space-y-4">
      <div className="max-w-md"><CampSelect camps={camps} value={camp.id} onChange={setCampId} /></div>
      {error && <Alert tone="error">{error}</Alert>}
      <div className="flex flex-wrap items-center gap-3 text-sm text-gray-700">
        <span>{rows.length} invited · {count("ATTENDING")} will attend · {count("DECLINED")} declined · {count("PENDING")} no answer yet</span>
        <span className="flex-1" />
        <button type="button" className={btnSecondary} disabled={!rows.length} onClick={async () => {
          try { saveFile(await campInvitationsApi.invitationsCsv(camp.id)); } catch (e) { setError(errorMessage(e)); }
        }}><Download className="h-3.5 w-3.5" aria-hidden="true" /> Download CSV</button>
      </div>
      {invitations.isPending ? <LoadingBlock /> : invitations.isError ? <ErrorState error={invitations.error} onRetry={() => invitations.refetch()} /> : (
        <TableCard>
          <thead>
            <tr className="border-b border-gray-100 bg-gray-50/60 text-left">
              <th className={th}>Reference</th><th className={th}>Student</th><th className={th}>Subject</th><th className={th}>Stream</th><th className={th}>Answer</th><th className={th}>Arrival</th><th className={th}>Parent or guardian</th><th className={th}>E-mails</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {rows.length === 0 ? <TableMessage colSpan={8}>Nobody has been invited to this camp yet.</TableMessage> : rows.map((i) => (
              <tr key={i.id} className="align-top">
                <td className={`${td} whitespace-nowrap`}>{i.referenceNumber}<div className="text-xs text-gray-500">{formatDateTime(i.sentAt)}{i.sentBy ? ` · ${i.sentBy}` : ""}</div></td>
                <td className={td}><div className="font-semibold text-gray-900">{i.studentName}</div><div className="text-xs text-gray-500">{[i.schoolName, i.district].filter(Boolean).join(", ") || "—"}</div></td>
                <td className={td}>{i.subject}</td>
                <td className={td}><StreamCell key={`${i.id}:${i.stream ?? ""}`} id={i.id} stream={i.stream} /></td>
                <td className={td}>
                  <Badge className={TONE[i.response === "ATTENDING" ? "green" : i.response === "DECLINED" ? "amber" : "gray"]}>{RESPONSE_LABEL[i.response]}</Badge>
                  {i.respondedAt && <div className="mt-1 text-xs text-gray-500">{formatDateTime(i.respondedAt)}{i.responseCount > 1 ? ` · changed ${i.responseCount - 1}×` : ""}</div>}
                  {i.notes && <div className="mt-1 text-xs text-gray-600">“{i.notes}”</div>}
                </td>
                <td className={td}>{i.arrivalDate ? `${i.arrivalDate} at ${i.arrivalTime}` : "—"}</td>
                <td className={td}>
                  {(i.guardianName || i.guardianPhone) ? <div>{[i.guardianName, i.guardianPhone].filter(Boolean).join(", ")}</div> : "—"}
                  {i.contactPhone && <div className="text-xs text-gray-600">Student: {i.contactPhone}</div>}
                </td>
                <td className={td}>
                  <div className="text-xs">Student: {DELIVERY_LABEL[i.studentDelivery]}</div>
                  {i.teacherDeliveries.map((d, n) => <div key={n} className="text-xs text-gray-600">Copy: {DELIVERY_LABEL[d]}</div>)}
                </td>
              </tr>
            ))}
          </tbody>
        </TableCard>
      )}
    </div>
  );
}

// ── Template (manage) ───────────────────────────────────────────────────────────────────────────────────────────

function LetterheadCard({ t }: { t: CampTemplate }) {
  const upload = useUploadLetterhead();
  const restore = useRestoreLetterhead();
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<DownloadedFile | null>(null);
  const [msg, setMsg] = useState<Msg>(null);
  const [confirmRestore, setConfirmRestore] = useState(false);
  return (
    <Card className="p-4 sm:p-6">
      <h2 className="text-base font-bold text-gray-900">Letterhead</h2>
      <p className="mt-1 text-sm text-gray-600">
        The letter is printed on this page exactly as it is: the heading is never redrawn. {t.letterhead.isDefault ? "In use: the official ROF letterhead." : `In use: ${t.letterhead.name} (replaced${t.letterhead.updatedBy ? ` by ${t.letterhead.updatedBy}` : ""}${t.letterhead.updatedAt ? `, ${formatDateTime(t.letterhead.updatedAt)}` : ""}).`}
      </p>
      {msg && <div className="mt-3"><Alert tone={msg.tone}>{msg.text}</Alert></div>}
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" className={btnSecondary} onClick={async () => { try { setFile(await campInvitationsApi.letterhead()); } catch (e) { setMsg({ tone: "error", text: errorMessage(e) }); } }}>
          <Eye className="h-3.5 w-3.5" aria-hidden="true" /> Show letterhead
        </button>
        <button type="button" className={btnSecondary} disabled={upload.isPending} onClick={() => input.current?.click()}>
          <Upload className="h-3.5 w-3.5" aria-hidden="true" /> Replace (one-page PDF)
        </button>
        <input ref={input} type="file" accept="application/pdf,.pdf" className="hidden" aria-label="Replacement letterhead (PDF)" onChange={async (e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (!f) return;
          try { await upload.mutateAsync(f); setFile(null); setMsg({ tone: "success", text: `Letterhead replaced by ${f.name}.` }); } catch (err) { setMsg({ tone: "error", text: errorMessage(err) }); }
        }} />
        {!t.letterhead.isDefault && (
          <button type="button" className={btnSecondary} onClick={() => setConfirmRestore(true)}>
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" /> Restore the official letterhead
          </button>
        )}
      </div>
      <PdfBox file={file} label="Letterhead" />
      {confirmRestore && (
        <ConfirmDialog title="Restore the official ROF letterhead?" body="Letters will be printed on the official ROF letterhead again." confirmLabel="Restore"
          onClose={() => setConfirmRestore(false)} onConfirm={async () => { await restore.mutateAsync(); setFile(null); setMsg({ tone: "success", text: "The official letterhead is in use again." }); }} />
      )}
    </Card>
  );
}

function TemplateTab() {
  const template = useCampTemplate(true);
  const [msg, setMsg] = useState<Msg>(null);
  const t = template.data;
  if (template.isPending) return <LoadingBlock />;
  if (template.isError || !t) return <ErrorState error={template.error} onRetry={() => template.refetch()} />;
  // Keyed by the saved version: after a save or a restore the fields show what is now saved.
  return <TemplateEditor key={`${t.updatedAt ?? "default"}:${t.isDefault}`} t={t} msg={msg} setMsg={setMsg} />;
}

function TemplateEditor({ t, msg, setMsg }: { t: CampTemplate; msg: Msg; setMsg: (m: Msg) => void }) {
  const options = useCampOptions(true);
  const save = useSaveCampTemplate();
  const restore = useRestoreCampTemplate();
  const [subject, setSubject] = useState(t.subject);
  const [body, setBody] = useState(t.body);
  const [sample, setSample] = useState<DownloadedFile | null>(null);
  const [sampleSubject, setSampleSubject] = useState<string>("");
  const [sampleCamp, setSampleCamp] = useState<string>("");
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
  const subjects = options.data?.subjects ?? [];
  const campList = options.data?.camps ?? [];
  return (
    <div className="space-y-4">
      {msg && <Alert tone={msg.tone}>{msg.text}</Alert>}
      <Card className="p-4 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-gray-900">Official template</h2>
            <p className="mt-1 text-xs text-gray-600">
              {t.isDefault ? "The default ROF template." : `Last edited${t.updatedBy ? ` by ${t.updatedBy}` : ""}${t.updatedAt ? `, ${formatDateTime(t.updatedAt)}` : ""}${t.createdBy ? ` · first saved by ${t.createdBy}` : ""}.`}
              {" "}Formatting: a blank line between paragraphs, “- ” for a bullet, **bold**. The subject must contain {"{{subject}}"} and the letter {"{{confirmation_link}}"}.
            </p>
          </div>
          <button type="button" className={btnSecondary} disabled={t.isDefault || restore.isPending} onClick={() => setConfirmRestore(true)}>
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" /> Restore default
          </button>
        </div>
        <label className="mt-4 block text-sm font-semibold text-gray-700">E-mail subject
          <input className={field} value={subject} maxLength={200} onChange={(e) => setSubject(e.target.value)} />
        </label>
        <label className="mt-4 block text-sm font-semibold text-gray-700">Letter
          <textarea ref={bodyRef} className={`${field} font-mono text-[13px] leading-relaxed`} rows={24} value={body} maxLength={20000} onChange={(e) => setBody(e.target.value)} />
        </label>
        <div className="mt-3">
          <p className="text-xs font-semibold uppercase tracking-wider text-gray-500">Placeholders (click to insert)</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {t.placeholders.map((p) => (
              <button key={p.key} type="button" title={p.description} onClick={() => insert(p.key)} className="rounded-full border border-gray-200 bg-white px-2.5 py-1 font-mono text-[11px] text-gray-700 hover:bg-gray-50">
                {`{{${p.key}}}`}
              </button>
            ))}
          </div>
        </div>
        <div className="mt-4 flex flex-wrap items-center justify-end gap-2">
          {campList.length > 0 && (
            <select aria-label="Sample camp" className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm" value={sampleCamp} onChange={(e) => setSampleCamp(e.target.value)}>
              {campList.map((c) => <option key={c.id} value={c.id}>{c.campName}</option>)}
            </select>
          )}
          {subjects.length > 0 && (
            <select aria-label="Sample subject" className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm" value={sampleSubject} onChange={(e) => setSampleSubject(e.target.value)}>
              {subjects.map((s) => <option key={s.id} value={s.id}>{s.subject}</option>)}
            </select>
          )}
          <button type="button" className={btnSecondary} onClick={async () => {
            try { setSample(await campInvitationsApi.templatePreview({ campId: sampleCamp || campList[0]?.id, disciplineId: sampleSubject || subjects[0]?.id, subject, body })); } catch (e) { setMsg({ tone: "error", text: errorMessage(e) }); }
          }}><Eye className="h-3.5 w-3.5" aria-hidden="true" /> Preview with the letterhead</button>
          <button type="button" className={btnSecondary} disabled={!changed} onClick={() => { setSubject(t.subject); setBody(t.body); }}>Discard</button>
          <button type="button" className={btnPrimary} disabled={!changed || save.isPending} onClick={async () => {
            setMsg(null);
            try { await save.mutateAsync({ subject, body }); setMsg({ tone: "success", text: "Template saved. Invitations sent from now on use it; letters already sent keep their text." }); } catch (e) { setMsg({ tone: "error", text: errorMessage(e) }); }
          }}>{save.isPending && <Spinner className="h-3.5 w-3.5 !text-white" />}Save template</button>
        </div>
        <PdfBox file={sample} label="Sample letter" />
      </Card>
      <LetterheadCard t={t} />
      {confirmRestore && (
        <ConfirmDialog title="Restore the default template?" body="The subject and the letter go back to the default ROF text. The letterhead is kept." confirmLabel="Restore default"
          onClose={() => setConfirmRestore(false)} onConfirm={async () => { await restore.mutateAsync(); setMsg({ tone: "success", text: "The default template is in use again." }); }} />
      )}
    </div>
  );
}

// ── Camp details (manage) ───────────────────────────────────────────────────────────────────────────────────────

function CampForm({ c, onDone }: { c: CampListItem | null; onDone: (text: string) => void }) {
  const save = useSaveCamp();
  const remove = useDeleteCamp();
  const year = new Date().getFullYear();
  const [v, setV] = useState({
    year: String(c?.year ?? year), campName: c?.campName ?? `Olympiad December Camp ${year}`,
    campDates: c?.campDates ?? "", venue: c?.venue ?? "", reportingDate: c?.reportingDate ?? "", reportingTime: c?.reportingTime ?? "",
    confirmationDeadline: toKigaliInput(c?.confirmationDeadline), referencePrefix: c?.referencePrefix ?? "ROF/CAMP",
  });
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const set = (k: keyof typeof v) => (e: { target: { value: string } }) => setV((p) => ({ ...p, [k]: e.target.value }));
  const deadline = fromKigaliInput(v.confirmationDeadline);
  const complete = Object.values(v).every((x) => x.trim()) && !!deadline;
  return (
    <Card className="p-4 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="text-base font-bold text-gray-900">{c ? c.campName : "New camp"}</h2>
          <p className="mt-1 text-xs text-gray-600">
            {c ? `${c.invited} invited · ${c.attending} will attend · ${c.declined} declined · ${c.open ? "open" : "closed"} · last changed ${formatDateTime(c.updatedAt)}` : "One camp for every subject: each invited camper has their own subject."}
          </p>
        </div>
        {c && c.invited === 0 && <button type="button" className={btnSecondary} onClick={() => setConfirmDelete(true)}><X className="h-3.5 w-3.5" aria-hidden="true" /> Delete</button>}
      </div>
      {error && <div className="mt-3"><Alert tone="error">{error}</Alert></div>}
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <label className="text-sm font-semibold text-gray-700">Camp name<input className={field} value={v.campName} onChange={set("campName")} maxLength={200} /></label>
        <label className="text-sm font-semibold text-gray-700">Year<input className={field} inputMode="numeric" value={v.year} onChange={set("year")} maxLength={4} /></label>
        <label className="text-sm font-semibold text-gray-700">Camp dates (the letter&apos;s {"{{camp_dates}}"})<input className={field} placeholder="20/12/2026 to 27/12/2026" value={v.campDates} onChange={set("campDates")} maxLength={200} /></label>
        <label className="text-sm font-semibold text-gray-700">Venue<input className={field} placeholder="EXCELLA SCHOOL, Kigali" value={v.venue} onChange={set("venue")} maxLength={300} /></label>
        <label className="text-sm font-semibold text-gray-700">Arrival (reporting) date<input className={field} placeholder="20/12/2026" value={v.reportingDate} onChange={set("reportingDate")} maxLength={100} /></label>
        <label className="text-sm font-semibold text-gray-700">Arrival (reporting) time<input className={field} placeholder="11:00 AM" value={v.reportingTime} onChange={set("reportingTime")} maxLength={50} /></label>
        <label className="text-sm font-semibold text-gray-700">Confirmation deadline (Kigali time)<input className={field} type="datetime-local" value={v.confirmationDeadline} onChange={set("confirmationDeadline")} /></label>
        <label className="text-sm font-semibold text-gray-700">Reference prefix<input className={field} value={v.referencePrefix} onChange={set("referencePrefix")} maxLength={40} /></label>
      </div>
      <div className="mt-4 flex justify-end gap-2">
        <button type="button" className={btnPrimary} disabled={!complete || save.isPending} onClick={async () => {
          setError(null);
          const input: CampInput = { ...v, year: Number(v.year), confirmationDeadline: deadline! };
          try { await save.mutateAsync({ campId: c?.id, input }); onDone(c ? "Camp details saved." : `${input.campName} created.`); } catch (e) { setError(errorMessage(e)); }
        }}>{save.isPending && <Spinner className="h-3.5 w-3.5 !text-white" />}{c ? "Save" : "Create camp"}</button>
      </div>
      {confirmDelete && c && (
        <ConfirmDialog title={`Delete the ${c.campName}?`} body="Nobody was invited to this camp. It is removed from the list." confirmLabel="Delete" tone="danger"
          onClose={() => setConfirmDelete(false)} onConfirm={async () => { await remove.mutateAsync(c.id); onDone(`${c.campName} deleted.`); }} />
      )}
    </Card>
  );
}

function CampsTab() {
  const camps = useCampCamps(true);
  const [adding, setAdding] = useState(false);
  const [msg, setMsg] = useState<Msg>(null);
  if (camps.isPending) return <LoadingBlock />;
  if (camps.isError) return <ErrorState error={camps.error} onRetry={() => camps.refetch()} />;
  const done = (text: string) => { setAdding(false); setMsg({ tone: "success", text }); };
  return (
    <div className="space-y-4">
      <Alert tone="info">What the letters say about each camp. Answers close at the confirmation deadline. Changes apply to invitations sent (or resent) afterwards; letters already sent keep their text.</Alert>
      {msg && <Alert tone={msg.tone}>{msg.text}</Alert>}
      {adding ? <CampForm c={null} onDone={done} /> : (
        <button type="button" className={btnPrimary} onClick={() => { setAdding(true); setMsg(null); }}><UserPlus className="h-3.5 w-3.5" aria-hidden="true" /> New camp</button>
      )}
      {camps.data.map((c) => <CampForm key={`${c.id}:${c.updatedAt}`} c={c} onDone={done} />)}
    </div>
  );
}

// ── Access (manage) ─────────────────────────────────────────────────────────────────────────────────────────────

const GRANTABLE_ROLES = ["ADMIN", "ROF_STAFF", "HEAD_COACH"] as const;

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
  const users = useAdminUsers({ search: search.trim() || undefined, limit: 20, isActive: true });
  const candidates = useMemo(() => (users.data?.data ?? []).filter((u) => (GRANTABLE_ROLES as readonly string[]).includes(u.role)), [users.data]);
  const already = new Set((senders.data ?? []).map((s) => s.user.id));
  return (
    <div className="space-y-4">
      <Alert tone="info">People who may preview and send invitations and see the answers, without editing the template. Administrators, ROF Staff and Head Coaches can be given this access, one person at a time; it can expire and be revoked at any time.</Alert>
      {msg && <Alert tone={msg.tone}>{msg.text}</Alert>}
      <Card className="p-4 sm:p-6">
        <h2 className="text-base font-bold text-gray-900">Give sending access</h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <label className="text-sm font-semibold text-gray-700">Find a person
            <input className={field} placeholder="Name, username or e-mail" value={search} onChange={(e) => setSearch(e.target.value)} />
          </label>
          <label className="text-sm font-semibold text-gray-700">Person
            <select className={field} value={userId} onChange={(e) => setUserId(e.target.value)}>
              <option value="">Choose…</option>
              {candidates.map((u) => <option key={u.id} value={u.id} disabled={already.has(u.id)}>{u.firstName} {u.lastName} ({roleLabel(u.role)}){already.has(u.id) ? " — has access" : ""}</option>)}
            </select>
          </label>
          <label className="text-sm font-semibold text-gray-700 sm:col-span-2">Reason
            <input className={field} placeholder="e.g. Sends the December camp invitations" value={reason} maxLength={500} onChange={(e) => setReason(e.target.value)} />
          </label>
          <label className="text-sm font-semibold text-gray-700">Expires (optional, Kigali time)
            <input className={field} type="datetime-local" value={expires} onChange={(e) => setExpires(e.target.value)} />
          </label>
        </div>
        <div className="mt-4 flex justify-end">
          <button type="button" className={btnPrimary} disabled={!userId || reason.trim().length < 3 || grant.isPending} onClick={async () => {
            setMsg(null);
            try {
              await grant.mutateAsync({ userId, reason: reason.trim(), expiresAt: expires ? fromKigaliInput(expires) ?? undefined : undefined });
              setUserId(""); setReason(""); setExpires("");
              setMsg({ tone: "success", text: "Sending access given." });
            } catch (e) { setMsg({ tone: "error", text: errorMessage(e) }); }
          }}><UserPlus className="h-3.5 w-3.5" aria-hidden="true" /> Give access</button>
        </div>
      </Card>
      {senders.isPending ? <LoadingBlock /> : senders.isError ? <ErrorState error={senders.error} onRetry={() => senders.refetch()} /> : (
        <TableCard>
          <thead><tr className="border-b border-gray-100 bg-gray-50/60 text-left"><th className={th}>Person</th><th className={th}>Reason</th><th className={th}>Given</th><th className={th}>Expires</th><th className={th}><span className="sr-only">Actions</span></th></tr></thead>
          <tbody className="divide-y divide-gray-100">
            {senders.data.length === 0 ? <TableMessage colSpan={5}>Nobody has sending access yet (besides the Super Administrator).</TableMessage> : senders.data.map((s) => (
              <tr key={s.overrideId}>
                <td className={td}><div className="font-semibold text-gray-900">{s.user.firstName} {s.user.lastName}</div><div className="text-xs text-gray-500">{roleLabel(s.user.role)} · {s.user.username}</div></td>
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
        <ConfirmDialog title="Revoke sending access?" body="This person can no longer send camp invitations or see the answers." confirmLabel="Revoke" tone="danger"
          onClose={() => setRevoking(null)} onConfirm={async () => { await revoke.mutateAsync(revoking); setMsg({ tone: "success", text: "Sending access revoked." }); }} />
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
  return (
    <AdminPage title="Camp Invitations" description="Official invitations to the Olympiad camps: choose a camp, tick the students and their subject, and send. Each student is notified by e-mail and in their account; their school receives a copy.">
      {permissionsStatus === "loading" || !detection ? <LoadingBlock /> : !current ? (
        <Alert tone="info">You don&apos;t have access to camp invitations. Ask a Super Administrator if you need it.</Alert>
      ) : (
        <>
          {tabs.length > 1 && <div className="mb-4"><FilterPills label="Section" options={tabs.map((t) => ({ value: t, label: TAB_LABEL[t] }))} value={current} onChange={setTab} /></div>}
          {current === "send" && <SendTab manage={tabs.includes("camps")} />}
          {current === "responses" && <ResponsesTab manage={tabs.includes("camps")} />}
          {current === "template" && <TemplateTab />}
          {current === "camps" && <CampsTab />}
          {current === "access" && <AccessTab />}
        </>
      )}
    </AdminPage>
  );
}
