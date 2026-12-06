"use client";

/**
 * Olympiad Camp Invitations (owner 2026-12-06), for staff in the administrators' portal and in the coach portal.
 *  - Send / Responses (campInvitations.send): choose a subject, preview each student's e-mail and letter, send to the
 *    ticked students, follow deliveries and answers, retry failed e-mails, resend with a reason, export the answers.
 *  - Template / Camp details / Access (campInvitations.manage): the official template and letterhead, each subject's
 *    camp, and who may send.
 * Nothing is sent without a person pressing Send; the backend checks every permission again.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { Download, Eye, FileText, RefreshCw, RotateCcw, Send, Upload, UserPlus, X } from "lucide-react";
import { errorMessage } from "@/lib/api/errors";
import { saveFile, type DownloadedFile } from "@/lib/api/client";
import type { CampCandidate, CampInput, CampSubject, CampTemplate } from "@/lib/api/camp-invitations";
import { useSession } from "@/lib/auth/session";
import { roleLabel } from "@/lib/auth/role-rules";
import { useBackendCapabilities } from "@/lib/queries/capabilities";
import { useAdminUsers } from "@/lib/queries/admin";
import { campInvitationsApi } from "@/lib/api/camp-invitations";
import {
  useCampCamps, useCampCandidates, useCampInvitations, useCampSenders, useCampSubjects, useCampTemplate, useGrantSender, useResendCampInvitation,
  useRestoreCampTemplate, useRestoreLetterhead, useRetryCampInvitation, useRevokeSender, useSaveCamp, useSaveCampTemplate, useSendCampInvitations,
  useUploadLetterhead,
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

function SubjectPicker({ subjects, value, onChange }: { subjects: CampSubject[]; value: string | null; onChange: (id: string) => void }) {
  return (
    <FilterPills label="Subject" options={subjects.map((s) => ({ value: s.discipline.id, label: s.discipline.subject }))} value={value ?? ""} onChange={onChange} />
  );
}

/** The subjects for senders; the first one is chosen until the person picks another. */
function useSubjectChoice(enabled: boolean) {
  const subjects = useCampSubjects(enabled);
  const [picked, setPicked] = useState<string | null>(null);
  const list = subjects.data ?? [];
  const current = list.find((s) => s.discipline.id === picked) ?? list[0] ?? null;
  return { subjects, list, current, setPicked };
}

// ── Send ────────────────────────────────────────────────────────────────────────────────────────────────────────

function PreviewDialog({ disciplineId, student, onClose }: { disciplineId: string; student: CampCandidate; onClose: () => void }) {
  const [preview, setPreview] = useState<Awaited<ReturnType<typeof campInvitationsApi.preview>> | null>(null);
  const [pdf, setPdf] = useState<DownloadedFile | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    Promise.all([campInvitationsApi.preview(disciplineId, student.studentId), campInvitationsApi.previewPdf(disciplineId, student.studentId)])
      .then(([p, f]) => { if (live) { setPreview(p); setPdf(f); } })
      .catch((e) => live && setError(errorMessage(e)));
    return () => { live = false; };
  }, [disciplineId, student.studentId]);
  return (
    <Modal title={`Preview: ${student.name}`} onClose={onClose} wide>
      {error ? <Alert tone="error">{error}</Alert> : !preview ? <LoadingBlock /> : (
        <div className="space-y-4 text-sm">
          {preview.warnings.map((w) => <Alert key={w} tone="info">{w}</Alert>)}
          <dl className="grid grid-cols-[max-content_1fr] gap-x-4 gap-y-1">
            <dt className="font-semibold text-gray-600">To</dt><dd>{preview.to.join(", ") || "—"}</dd>
            <dt className="font-semibold text-gray-600">Coordinator copy</dt><dd>{preview.teacherCopies.map((c) => `${c.name} <${c.email}>`).join(", ") || "None"}</dd>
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

function SendTab() {
  const { list, current, setPicked, subjects } = useSubjectChoice(true);
  if (subjects.isPending) return <LoadingBlock />;
  if (subjects.isError) return <ErrorState error={subjects.error} onRetry={() => subjects.refetch()} />;
  return (
    <div className="space-y-4">
      <SubjectPicker subjects={list} value={current?.discipline.id ?? null} onChange={setPicked} />
      {/* Keyed by subject: the ticks and messages start afresh for each subject. */}
      {current && <SendForSubject key={current.discipline.id} current={current} />}
    </div>
  );
}

function SendForSubject({ current }: { current: CampSubject }) {
  const candidates = useCampCandidates(current.discipline.id);
  const send = useSendCampInvitations();
  const retry = useRetryCampInvitation();
  const resend = useResendCampInvitation();
  const [ticked, setTicked] = useState<Set<string>>(() => new Set());
  const [previewOf, setPreviewOf] = useState<CampCandidate | null>(null);
  const [resendOf, setResendOf] = useState<CampCandidate | null>(null);
  const [confirm, setConfirm] = useState(false);
  const [msg, setMsg] = useState<Msg>(null);

  const data = candidates.data;
  const sendable = (c: CampCandidate) => !c.invitation && c.hasEmail && !!data?.campReady;
  const students = data?.students ?? [];
  const chosen = students.filter((s) => ticked.has(s.studentId) && sendable(s));
  const noCoordinator = chosen.filter((s) => !s.coordinators.some((c) => c.hasEmail)).length;
  const toggle = (id: string) => setTicked((p) => { const n = new Set(p); if (n.has(id)) n.delete(id); else n.add(id); return n; });

  return (
    <div className="space-y-4">
      {msg && <Alert tone={msg.tone}>{msg.text}</Alert>}
      {candidates.isPending ? <LoadingBlock /> : candidates.isError ? <ErrorState error={candidates.error} onRetry={() => candidates.refetch()} /> : data && (
        <>
          {!data.camp ? (
            <Alert tone="info">The camp details of {data.discipline.subject} are not filled in yet. Someone who manages the template fills them in under Camp details.</Alert>
          ) : !data.campReady ? (
            <Alert tone="info">The confirmation deadline of the {data.camp.campName} has passed. Update the camp details before sending.</Alert>
          ) : (
            <Card className="p-4 text-sm text-gray-700">
              <span className="font-semibold text-gray-900">{data.camp.campName}</span> · {data.camp.campDates} · {data.camp.venue} · reporting {data.camp.reportingDate} at {data.camp.reportingTime} · confirm by {formatDateTime(data.camp.confirmationDeadline)}
            </Card>
          )}
          <div className="flex flex-wrap items-center gap-3">
            <button type="button" className={btnPrimary} disabled={!chosen.length || send.isPending} onClick={() => setConfirm(true)}>
              <Send className="h-3.5 w-3.5" aria-hidden="true" /> Send to {chosen.length} selected
            </button>
            <button type="button" className={btnSecondary} disabled={!students.some(sendable)} onClick={() => setTicked(new Set(students.filter(sendable).map((s) => s.studentId)))}>
              Tick everyone not yet invited
            </button>
            <span className="text-xs text-gray-600">{students.length} selected student{students.length === 1 ? "" : "s"} · {students.filter((s) => s.invitation).length} invited</span>
          </div>
          <TableCard>
            <thead>
              <tr className="border-b border-gray-100 bg-gray-50/60 text-left">
                <th className={th}><span className="sr-only">Choose</span></th>
                <th className={th}>Student</th><th className={th}>School</th><th className={th}>Coordinator</th><th className={th}>Invitation</th><th className={th}><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {students.length === 0 ? <TableMessage colSpan={6}>No student is selected for this camp yet (camp status Selected or Confirmed).</TableMessage> : students.map((s) => {
                const state = invitationState(s.invitation);
                return (
                  <tr key={s.studentId} className="align-top">
                    <td className={td}>
                      <input type="checkbox" aria-label={`Choose ${s.name}`} disabled={!sendable(s)} checked={ticked.has(s.studentId) && sendable(s)} onChange={() => toggle(s.studentId)} />
                    </td>
                    <td className={td}>
                      <div className="font-semibold text-gray-900">{s.name}</div>
                      <div className="text-xs text-gray-500">{s.test} · {s.campStatus === "CONFIRMED" ? "Confirmed" : "Selected"}</div>
                      {!s.hasEmail && <div className="text-xs text-red-700">No usable e-mail address</div>}
                    </td>
                    <td className={td}>{s.schoolName ?? "—"}</td>
                    <td className={td}>
                      {s.coordinators.length ? s.coordinators.map((c) => <div key={c.name}>{c.name}{!c.hasEmail && <span className="text-xs text-amber-700"> (no e-mail)</span>}</div>)
                        : <span className="text-xs text-amber-700">No coordinator: student only</span>}
                    </td>
                    <td className={td}>
                      <Badge className={TONE[state.tone]}>{state.label}</Badge>
                      {s.invitation && <div className="mt-1 text-xs text-gray-500">{s.invitation.referenceNumber} · {formatDateTime(s.invitation.sentAt)}{s.invitation.resendCount ? ` · resent ${s.invitation.resendCount}×` : ""}</div>}
                    </td>
                    <td className={`${td} whitespace-nowrap`}>
                      <div className="flex flex-wrap justify-end gap-2">
                        {!s.invitation && <button type="button" className={btnSecondary} onClick={() => setPreviewOf(s)}><Eye className="h-3.5 w-3.5" aria-hidden="true" /> Preview</button>}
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
        </>
      )}
      {previewOf && <PreviewDialog disciplineId={current.discipline.id} student={previewOf} onClose={() => setPreviewOf(null)} />}
      {resendOf?.invitation && (
        <ReasonDialog
          title={`Resend to ${resendOf.name}?`}
          body="The invitation is sent again with a NEW personal link (the old link stops working), the current camp details and coordinators. The reference number and any answer are kept."
          confirmLabel="Resend"
          onClose={() => setResendOf(null)}
          onConfirm={async (reason) => { await resend.mutateAsync({ id: resendOf.invitation!.id, reason }); setMsg({ tone: "success", text: `Invitation resent to ${resendOf.name}.` }); }}
        />
      )}
      {confirm && (
        <ConfirmDialog
          title={`Send ${chosen.length} invitation${chosen.length === 1 ? "" : "s"}?`}
          body={`Each student receives the ${current.discipline.subject} camp invitation by e-mail${noCoordinator < chosen.length ? ", and their school's Olympiad coordinator a copy" : ""}.${noCoordinator ? ` ${noCoordinator} student${noCoordinator === 1 ? "'s school has" : "s' schools have"} no coordinator with an e-mail address: only the student will receive it.` : ""} A student is never invited twice.`}
          confirmLabel="Send"
          onClose={() => setConfirm(false)}
          onConfirm={async () => {
            const r = await send.mutateAsync({ disciplineId: current.discipline.id, studentIds: chosen.map((c) => c.studentId) });
            setTicked(new Set());
            const skipped = r.skipped.length ? ` ${r.skipped.length} skipped (${[...new Set(r.skipped.map((x) => SKIP_REASON[x.reason] ?? x.reason))].join(", ")}).` : "";
            setMsg({ tone: r.sent.length ? "success" : "info", text: `${r.sent.length} invitation${r.sent.length === 1 ? "" : "s"} queued for sending.${skipped}` });
          }}
        />
      )}
    </div>
  );
}

// ── Responses ───────────────────────────────────────────────────────────────────────────────────────────────────

function ResponsesTab() {
  const { list, current, setPicked, subjects } = useSubjectChoice(true);
  const invitations = useCampInvitations(current?.discipline.id ?? null);
  const [error, setError] = useState<string | null>(null);
  if (subjects.isPending) return <LoadingBlock />;
  if (subjects.isError) return <ErrorState error={subjects.error} onRetry={() => subjects.refetch()} />;
  const rows = invitations.data?.invitations ?? [];
  const count = (r: string) => rows.filter((i) => i.response === r).length;
  return (
    <div className="space-y-4">
      <SubjectPicker subjects={list} value={current?.discipline.id ?? null} onChange={setPicked} />
      {error && <Alert tone="error">{error}</Alert>}
      <div className="flex flex-wrap items-center gap-3 text-sm text-gray-700">
        <span>{rows.length} invited · {count("ATTENDING")} will attend · {count("DECLINED")} declined · {count("PENDING")} no answer yet</span>
        <span className="flex-1" />
        <button type="button" className={btnSecondary} disabled={!rows.length || !current} onClick={async () => {
          try { saveFile(await campInvitationsApi.invitationsCsv(current!.discipline.id)); } catch (e) { setError(errorMessage(e)); }
        }}><Download className="h-3.5 w-3.5" aria-hidden="true" /> Download CSV</button>
      </div>
      {invitations.isPending ? <LoadingBlock /> : invitations.isError ? <ErrorState error={invitations.error} onRetry={() => invitations.refetch()} /> : (
        <TableCard>
          <thead>
            <tr className="border-b border-gray-100 bg-gray-50/60 text-left">
              <th className={th}>Reference</th><th className={th}>Student</th><th className={th}>Answer</th><th className={th}>Arrival</th><th className={th}>Contacts</th><th className={th}>E-mails</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {rows.length === 0 ? <TableMessage colSpan={6}>No invitation has been sent for this subject yet.</TableMessage> : rows.map((i) => (
              <tr key={i.id} className="align-top">
                <td className={`${td} whitespace-nowrap`}>{i.referenceNumber}<div className="text-xs text-gray-500">{formatDateTime(i.sentAt)}{i.sentBy ? ` · ${i.sentBy}` : ""}</div></td>
                <td className={td}><div className="font-semibold text-gray-900">{i.studentName}</div><div className="text-xs text-gray-500">{i.schoolName ?? "—"}</div></td>
                <td className={td}>
                  <Badge className={TONE[i.response === "ATTENDING" ? "green" : i.response === "DECLINED" ? "amber" : "gray"]}>{RESPONSE_LABEL[i.response]}</Badge>
                  {i.respondedAt && <div className="mt-1 text-xs text-gray-500">{formatDateTime(i.respondedAt)}{i.responseCount > 1 ? ` · changed ${i.responseCount - 1}×` : ""}</div>}
                  {i.notes && <div className="mt-1 text-xs text-gray-600">“{i.notes}”</div>}
                </td>
                <td className={td}>{i.arrivalDate ? `${i.arrivalDate} at ${i.arrivalTime}` : "—"}</td>
                <td className={td}>
                  {i.contactPhone && <div>{i.contactPhone}</div>}
                  {(i.guardianName || i.guardianPhone) && <div className="text-xs text-gray-600">Guardian: {[i.guardianName, i.guardianPhone].filter(Boolean).join(", ")}</div>}
                  {!i.contactPhone && !i.guardianName && !i.guardianPhone && "—"}
                </td>
                <td className={td}>
                  <div className="text-xs">Student: {DELIVERY_LABEL[i.studentDelivery]}</div>
                  {i.teacherDeliveries.map((d, n) => <div key={n} className="text-xs text-gray-600">Coordinator copy: {DELIVERY_LABEL[d]}</div>)}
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
  const camps = useCampCamps(true);
  const save = useSaveCampTemplate();
  const restore = useRestoreCampTemplate();
  const [subject, setSubject] = useState(t.subject);
  const [body, setBody] = useState(t.body);
  const [sample, setSample] = useState<DownloadedFile | null>(null);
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
  const subjects = camps.data ?? [];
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
          {subjects.length > 0 && (
            <select aria-label="Sample subject" className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm" value={sampleSubject} onChange={(e) => setSampleSubject(e.target.value)}>
              {subjects.map((s) => <option key={s.discipline.id} value={s.discipline.id}>{s.discipline.subject}</option>)}
            </select>
          )}
          <button type="button" className={btnSecondary} onClick={async () => {
            try { setSample(await campInvitationsApi.templatePreview({ disciplineId: sampleSubject || subjects[0]?.discipline.id, subject, body })); } catch (e) { setMsg({ tone: "error", text: errorMessage(e) }); }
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

function CampForm({ s }: { s: CampSubject }) {
  const save = useSaveCamp();
  const c = s.camp;
  const [v, setV] = useState({
    year: String(c?.year ?? new Date().getFullYear()), campName: c?.campName ?? `${s.discipline.subject} Olympiad Camp ${new Date().getFullYear()}`,
    campDates: c?.campDates ?? "", venue: c?.venue ?? "", reportingDate: c?.reportingDate ?? "", reportingTime: c?.reportingTime ?? "",
    confirmationDeadline: toKigaliInput(c?.confirmationDeadline), referencePrefix: c?.referencePrefix ?? "ROF/CAMP",
  });
  const [msg, setMsg] = useState<Msg>(null);
  const set = (k: keyof typeof v) => (e: { target: { value: string } }) => setV((p) => ({ ...p, [k]: e.target.value }));
  const deadline = fromKigaliInput(v.confirmationDeadline);
  const complete = Object.values(v).every((x) => x.trim()) && !!deadline;
  return (
    <Card className="p-4 sm:p-6">
      <h2 className="text-base font-bold text-gray-900">{s.discipline.subject}</h2>
      <p className="mt-1 text-xs text-gray-600">{c ? `Last changed ${formatDateTime(c.updatedAt)}.` : "Not filled in yet: invitations for this subject cannot be sent."}</p>
      {msg && <div className="mt-3"><Alert tone={msg.tone}>{msg.text}</Alert></div>}
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <label className="text-sm font-semibold text-gray-700">Camp name<input className={field} value={v.campName} onChange={set("campName")} maxLength={200} /></label>
        <label className="text-sm font-semibold text-gray-700">Year<input className={field} inputMode="numeric" value={v.year} onChange={set("year")} maxLength={4} /></label>
        <label className="text-sm font-semibold text-gray-700">Camp dates<input className={field} placeholder="8–20 December 2026" value={v.campDates} onChange={set("campDates")} maxLength={200} /></label>
        <label className="text-sm font-semibold text-gray-700">Venue<input className={field} value={v.venue} onChange={set("venue")} maxLength={300} /></label>
        <label className="text-sm font-semibold text-gray-700">Reporting date<input className={field} placeholder="Monday, 7 December 2026" value={v.reportingDate} onChange={set("reportingDate")} maxLength={100} /></label>
        <label className="text-sm font-semibold text-gray-700">Reporting time<input className={field} placeholder="14:00" value={v.reportingTime} onChange={set("reportingTime")} maxLength={50} /></label>
        <label className="text-sm font-semibold text-gray-700">Confirmation deadline (Kigali time)<input className={field} type="datetime-local" value={v.confirmationDeadline} onChange={set("confirmationDeadline")} /></label>
        <label className="text-sm font-semibold text-gray-700">Reference prefix<input className={field} value={v.referencePrefix} onChange={set("referencePrefix")} maxLength={40} /></label>
      </div>
      <div className="mt-4 flex justify-end">
        <button type="button" className={btnPrimary} disabled={!complete || save.isPending} onClick={async () => {
          setMsg(null);
          const input: CampInput = { ...v, year: Number(v.year), confirmationDeadline: deadline! };
          try { await save.mutateAsync({ disciplineId: s.discipline.id, input }); setMsg({ tone: "success", text: "Camp details saved." }); } catch (e) { setMsg({ tone: "error", text: errorMessage(e) }); }
        }}>{save.isPending && <Spinner className="h-3.5 w-3.5 !text-white" />}Save</button>
      </div>
    </Card>
  );
}

function CampsTab() {
  const camps = useCampCamps(true);
  if (camps.isPending) return <LoadingBlock />;
  if (camps.isError) return <ErrorState error={camps.error} onRetry={() => camps.refetch()} />;
  return (
    <div className="space-y-4">
      <Alert tone="info">What the letters say about each subject&apos;s camp. Answers close at the confirmation deadline. Changes apply to invitations sent (or resent) afterwards.</Alert>
      {camps.data.map((s) => <CampForm key={s.discipline.id} s={s} />)}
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
    <AdminPage title="Camp Invitations" description="Official invitations to the December Olympiad Camp for the selected students of each subject, sent through their school's Olympiad coordinator.">
      {permissionsStatus === "loading" || !detection ? <LoadingBlock /> : !current ? (
        <Alert tone="info">You don&apos;t have access to camp invitations. Ask a Super Administrator if you need it.</Alert>
      ) : (
        <>
          {tabs.length > 1 && <div className="mb-4"><FilterPills label="Section" options={tabs.map((t) => ({ value: t, label: TAB_LABEL[t] }))} value={current} onChange={setTab} /></div>}
          {current === "send" && <SendTab />}
          {current === "responses" && <ResponsesTab />}
          {current === "template" && <TemplateTab />}
          {current === "camps" && <CampsTab />}
          {current === "access" && <AccessTab />}
        </>
      )}
    </AdminPage>
  );
}
