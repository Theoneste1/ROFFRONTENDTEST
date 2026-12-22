"use client";

/**
 * The signed-in student's December Camp invitations (owner 2026-12-10/11):
 *  - the list (/student/camp-invitations): each invitation, its camp and whether it is answered;
 *  - one invitation (/student/camp-confirmation/<id>, the link of the e-mail and of the notification): the official
 *    letter (shown and downloadable), the camp details and the answer, changeable until the deadline; the Parental
 *    Release Form (owner 2026-12-12): downloaded, signed by the parent, uploaded (also after confirming), until the deadline.
 * Only the student's own invitations: another one is "not found" (the backend checks it).
 */
import Link from "next/link";
import { useRef, useState } from "react";
import { CheckCircle2, ChevronRight, Download, Eye, EyeOff, FileText, Upload } from "lucide-react";
import { saveFile } from "@/lib/api/client";
import { errorMessage, isApiError } from "@/lib/api/errors";
import { campInvitationsApi, type StudentInvitation } from "@/lib/api/camp-invitations";
import { formatDateTime } from "@/lib/format";
import { hasFeature } from "@/lib/api/capabilities";
import { arrivalOf } from "@/lib/camp-invitations/rules";
import { useBackendCapabilities } from "@/lib/queries/capabilities";
import { useAnswerMyCampInvitation, useMyCampInvitation, useMyCampInvitations, useMyCampLetter, useUploadMyParentalForm } from "@/lib/queries/camp-invitations";
import { CampAnswerForm, CampAnswerSummary } from "@/app/components/camp-invitations/CampAnswer";
import { CampContact } from "@/app/components/camp-invitations/CampContact";
import PdfPages from "@/app/components/ui/PdfPages";
import { PageFrame } from "@/app/components/ui/PageFrame";
import { Alert, EmptyState, ErrorState, LoadingBlock } from "@/app/components/ui/feedback";

const card = "rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200 sm:p-6";

/** What the card says (owner 2026-12-22): what the student still has to do — accept the offer, upload the parental form. */
function status(inv: StudentInvitation): { text: string; cls: string; todo: string[] } {
  const formMissing = !!inv.parentalForm && !inv.parentalForm.uploaded;
  if (inv.answer?.response === "ATTENDING") {
    return formMissing && inv.open
      ? { text: "Offer accepted · parental form missing", cls: "bg-amber-50 text-amber-900", todo: [`Upload the Parental Release Form signed by your parent or guardian by ${inv.deadlineText}.`] }
      : { text: formMissing ? "Offer accepted · parental form missing" : "Offer accepted · parental form received", cls: formMissing ? "bg-amber-50 text-amber-900" : "bg-emerald-50 text-emerald-800", todo: [] };
  }
  if (inv.answer?.response === "DECLINED") return { text: "Offer declined", cls: "bg-slate-100 text-slate-700", todo: [] };
  if (!inv.open) return { text: "Deadline passed", cls: "bg-slate-100 text-slate-700", todo: [] };
  return {
    text: `Action needed by ${inv.deadlineText}`, cls: "bg-red-50 text-red-800",
    todo: ["Read your invitation letter.", "Accept or decline the offer, with your arrival time.", ...(inv.parentalForm ? ["Upload the Parental Release Form signed by your parent or guardian."] : [])],
  };
}

export default function StudentCampInvitations() {
  const { detection } = useBackendCapabilities();
  const supported = hasFeature(detection, "studentCampInvitations");
  const list = useMyCampInvitations(supported);
  return (
    <PageFrame title="Camp invitations" description="Your invitations to the Rwanda Olympiad camps: read your official letter, accept or decline the offer, and upload the Parental Release Form signed by your parent or guardian.">
      {!detection ? <LoadingBlock /> : !supported ? (
        <EmptyState title="Not available yet" description="Your invitations will appear here." />
      ) : list.isPending ? <LoadingBlock /> : list.isError ? (
        <ErrorState error={list.error} title="Couldn't load your invitations" onRetry={() => list.refetch()} />
      ) : list.data.length === 0 ? (
        <EmptyState title="No camp invitation yet" description="When you are selected for an Olympiad camp, your invitation appears here and you receive a notification and an e-mail." />
      ) : (
        <ul className="grid gap-3 md:grid-cols-2" data-testid="my-camp-invitations">
          {list.data.map((inv) => {
            const s = status(inv);
            return (
              <li key={inv.id}>
                <Link href={`/student/camp-confirmation/${inv.id}`} className={`${card} block transition hover:ring-brand focus:outline-none focus-visible:ring-2 focus-visible:ring-brand`}>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-bold text-slate-900">{inv.camp.name}</p>
                      <p className="text-sm text-slate-600">{inv.subject} · {inv.camp.dates}</p>
                    </div>
                    <ChevronRight className="h-5 w-5 text-slate-400" aria-hidden="true" />
                  </div>
                  <span className={`mt-3 inline-block rounded-full px-2.5 py-1 text-xs font-semibold ${s.cls}`}>{s.text}</span>
                  {s.todo.length > 0 && (
                    <>
                      {s.todo.length === 1 ? <p className="mt-3 text-sm text-slate-700">{s.todo[0]}</p> : (
                        <ol className="mt-3 list-decimal space-y-1 pl-5 text-sm text-slate-700">{s.todo.map((t) => <li key={t}>{t}</li>)}</ol>
                      )}
                      <span className="mt-3 inline-flex items-center gap-1 rounded-lg bg-brand px-3 py-2 text-sm font-semibold text-white">Open my invitation <ChevronRight className="h-4 w-4" aria-hidden="true" /></span>
                    </>
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </PageFrame>
  );
}

/** One invitation: the letter, the details and the answer (the link of the e-mail and the notification). */
export function StudentCampConfirmation({ id }: { id: string }) {
  const inv = useMyCampInvitation(id);
  // Owner 2026-12-22: the letter is hidden until the student chooses to view it.
  const [showLetter, setShowLetter] = useState(false);
  const [editing, setEditing] = useState(false);
  const [thanks, setThanks] = useState(false);
  const letter = useMyCampLetter(id, inv.isSuccess && showLetter);
  const download = useMyCampLetter(id, false);
  const answer = useAnswerMyCampInvitation(id);

  if (inv.isPending) return <PageFrame title="Camp invitation"><LoadingBlock /></PageFrame>;
  if (inv.isError) {
    const notFound = isApiError(inv.error) && inv.error.status === 404;
    return (
      <PageFrame title="Camp invitation">
        {notFound ? (
          <EmptyState title="Invitation not found" description="This invitation is not yours or does not exist. Your own invitations are under Camp invitations." />
        ) : <ErrorState error={inv.error} title="Couldn't load your invitation" onRetry={() => inv.refetch()} />}
        <p className="mt-4"><Link href="/student/camp-invitations" className="text-sm font-semibold text-brand hover:underline">All my camp invitations</Link></p>
      </PageFrame>
    );
  }
  const d = inv.data;
  const showForm = d.open && (!d.answer || editing);
  const c = d.camp;
  async function onDownload() {
    const file = letter.data ?? (await download.refetch()).data;
    if (file) saveFile(file);
  }
  return (
    <PageFrame title={d.camp.name} description={`Congratulations, ${d.studentFirstName}! You have been selected for the ${d.camp.name} (${d.subject}).`}>
      <div className="space-y-6" data-testid="camp-confirmation">
        {!d.answer && d.open && (
          <Alert tone="info">
            Before {d.deadlineText}: <a href="#answer" className="font-semibold underline">accept or decline the offer</a> (with your arrival time)
            {d.parentalForm ? <>, then <a href="#parental-form" className="font-semibold underline">upload the Parental Release Form</a> signed by your parent or guardian</> : null}.
          </Alert>
        )}
        {d.answer?.response === "ATTENDING" && d.open && d.parentalForm && !d.parentalForm.uploaded && (
          <Alert tone="info">You accepted the offer. Now <a href="#parental-form" className="font-semibold underline">upload the Parental Release Form</a> signed by your parent or guardian before {d.deadlineText}.</Alert>
        )}
        <section className={`${card} space-y-4`} aria-label="Camp details">
          <h2 className="text-base font-bold text-slate-900">Camp details</h2>
          <dl className="grid grid-cols-[max-content_1fr] gap-x-4 gap-y-1.5 text-sm">
            <dt className="font-semibold text-slate-600">Student</dt><dd>{d.studentName}</dd>
            <dt className="font-semibold text-slate-600">School</dt><dd>{d.schoolName ?? "—"}</dd>
            <dt className="font-semibold text-slate-600">Camp</dt><dd>{c.name}</dd>
            <dt className="font-semibold text-slate-600">Subject</dt><dd>{d.subject}</dd>
            <dt className="font-semibold text-slate-600">Dates</dt><dd>{c.dates}</dd>
            <dt className="font-semibold text-slate-600">Venue</dt><dd>{c.venue}</dd>
            <dt className="font-semibold text-slate-600">Expected arrival</dt><dd>{[c.reportingDate, c.reportingTime].filter(Boolean).join(", ")}{c.arrivalMode === "PERIODS" ? ` (arrival periods: ${c.arrivalPeriods.join("; ")})` : ""}</dd>
            {c.departure && <><dt className="font-semibold text-slate-600">Departure</dt><dd>{c.departure}</dd></>}
            {c.arrivalInstructions && <><dt className="font-semibold text-slate-600">Arrival instructions</dt><dd className="whitespace-pre-line">{c.arrivalInstructions}</dd></>}
            {c.whatToBring.length > 0 && <><dt className="font-semibold text-slate-600">What to bring</dt><dd><ul className="list-disc pl-5">{c.whatToBring.map((x, i) => <li key={i}>{x}</li>)}</ul></dd></>}
            {c.additionalInstructions && <><dt className="font-semibold text-slate-600">Other instructions</dt><dd className="whitespace-pre-line">{c.additionalInstructions}</dd></>}
            <dt className="font-semibold text-slate-600">Confirm by</dt><dd>{d.deadlineText}</dd>
            {d.referenceNumber && <><dt className="font-semibold text-slate-600">Reference</dt><dd>{d.referenceNumber}</dd></>}
          </dl>
        </section>

        <section className={`${card} space-y-4`} aria-label="Your official letter">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand/10 text-brand"><FileText className="h-5 w-5" aria-hidden="true" /></span>
              <div>
                <h2 className="text-base font-bold text-slate-900">Your official letter</h2>
                <p className="text-sm text-slate-600">Your invitation letter from the Rwanda Olympiad Foundation. View it here or download the PDF.</p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2 sm:shrink-0">
              <button type="button" onClick={() => setShowLetter((v) => !v)} aria-expanded={showLetter} data-testid="camp-letter-toggle"
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-brand-dark focus:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 sm:flex-none">
                {showLetter ? <><EyeOff className="h-4 w-4" aria-hidden="true" /> Hide the letter</> : <><Eye className="h-4 w-4" aria-hidden="true" /> View the letter</>}
              </button>
              <button type="button" onClick={onDownload} disabled={download.isFetching} className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60 sm:flex-none">
                <Download className="h-4 w-4" aria-hidden="true" /> Download PDF
              </button>
            </div>
          </div>
          {(letter.isError || download.isError) && <Alert tone="error">The letter cannot be shown right now. Try again later.</Alert>}
          {showLetter && !letter.isError && (
            <div className="max-h-[80vh] overflow-auto rounded-xl border border-slate-200 bg-slate-50 p-2">
              {letter.isPending ? <LoadingBlock label="Loading your letter…" /> : letter.data && <PdfPages blob={letter.data.blob} label="Your official letter" />}
            </div>
          )}
        </section>
        {/* Owner 2026-12-22: the steps in order — the letter (hidden until opened), the answer, the parental form. */}
        <section className={`${card} space-y-4`} aria-label="Your answer" id="answer">
          <h2 className="text-base font-bold text-slate-900">Your answer</h2>
          {thanks && <Alert tone="success">Thank you, your answer has been received. A confirmation e-mail is on its way.{d.open ? " You can change your answer until the deadline." : ""}</Alert>}
          {d.answer && !editing && <CampAnswerSummary inv={d} />}
          {!d.open && <Alert tone="info">The confirmation deadline has passed{d.answer ? "" : " and no answer was received"}. Please contact the organisers if anything changes.</Alert>}
          {showForm ? (
            <CampAnswerForm inv={d} sender={{ send: answer.mutateAsync, pending: answer.isPending, error: answer.error }} onDone={() => { setEditing(false); setThanks(true); }} />
          ) : d.open && d.answer && (
            <button type="button" onClick={() => { setEditing(true); setThanks(false); }} className="text-sm font-semibold text-brand hover:underline">Change my answer</button>
          )}
          {d.answer?.response === "ATTENDING" && <p className="text-xs text-slate-500">Expected arrival on record: {arrivalOf(d.answer)}.</p>}
        </section>
        {d.parentalForm && <ParentalFormSection inv={d} />}
        <CampContact className="rounded-xl bg-white px-4 py-3 ring-1 ring-slate-200" />
        <p><Link href="/student/camp-invitations" className="text-sm font-semibold text-brand hover:underline">All my camp invitations</Link></p>
      </div>
    </PageFrame>
  );
}

const MAX_FORM_BYTES = 10 * 1024 * 1024;
const btnOutline = "inline-flex items-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60";

/**
 * The Parental Release Form (owner 2026-12-12): the student downloads it (it is also attached to the invitation
 * e-mail), the parent fills it in and signs it, the student uploads a PDF or a clear photo. Confirming attendance does
 * not wait for it; a new upload replaces the earlier one, until the deadline.
 */
function ParentalFormSection({ inv }: { inv: StudentInvitation }) {
  const form = inv.parentalForm!;
  const upload = useUploadMyParentalForm(inv.id);
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState<"blank" | "mine" | null>(null);

  async function get(which: "blank" | "mine") {
    setProblem(null);
    setBusy(which);
    try { saveFile(await (which === "blank" ? campInvitationsApi.myParentalFormBlank(inv.id) : campInvitationsApi.myParentalForm(inv.id))); }
    catch (e) { setProblem(errorMessage(e)); }
    finally { setBusy(null); }
  }
  function choose(f: File | null) {
    setDone(false);
    setProblem(null);
    if (f && f.size > MAX_FORM_BYTES) { setFile(null); setProblem("This file is larger than 10 MB. Choose a smaller file, or take the photo again at a lower resolution."); return; }
    setFile(f);
  }
  async function send() {
    if (!file) return;
    setProblem(null);
    try {
      await upload.mutateAsync(file);
      setFile(null);
      setDone(true);
      if (input.current) input.current.value = "";
    } catch (e) { setProblem(errorMessage(e)); }
  }

  return (
    <section className={`${card} space-y-3`} aria-label="Parental Release Form" id="parental-form" data-testid="camp-parental-form">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-bold text-slate-900">Parental Release Form</h2>
        <button type="button" onClick={() => get("blank")} disabled={busy === "blank"} className={btnOutline}>
          <Download className="h-4 w-4" aria-hidden="true" /> Download the form
        </button>
      </div>
      <p className="text-sm text-slate-700">
        Your parent or guardian must fill in and sign this form. Download it (it was also attached to your invitation e-mail), print it and have it
        signed, then upload a PDF or a clear photo of the signed form here before {inv.deadlineText}. You can confirm your attendance first and upload the form later.
      </p>
      {form.uploaded ? (
        <div className="flex flex-wrap items-center gap-2 rounded-xl bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
          <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
          <span>Signed form received{form.uploadedAt ? ` on ${formatDateTime(form.uploadedAt)}` : ""}.</span>
          <button type="button" onClick={() => get("mine")} disabled={busy === "mine"} className="font-semibold text-brand hover:underline">View what I uploaded</button>
        </div>
      ) : (
        <p className="rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900">Not uploaded yet.</p>
      )}
      {done && <Alert tone="success">Thank you, your signed form has been received.</Alert>}
      {problem && <Alert tone="error">{problem}</Alert>}
      {inv.open ? (
        <div className="flex flex-wrap items-center gap-2">
          <label className="text-sm font-semibold text-slate-700">
            {form.uploaded ? "Upload a new copy (replaces the earlier one)" : "The signed form (PDF or photo, at most 10 MB)"}
            <input ref={input} type="file" accept="application/pdf,image/*" onChange={(e) => choose(e.target.files?.[0] ?? null)}
              className="mt-1 block w-full text-sm text-slate-700 file:mr-3 file:rounded-lg file:border-0 file:bg-slate-100 file:px-3 file:py-2 file:text-sm file:font-semibold file:text-slate-700" />
          </label>
          <button type="button" onClick={send} disabled={!file || upload.isPending} className="inline-flex items-center gap-2 rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand/90 disabled:opacity-60">
            <Upload className="h-4 w-4" aria-hidden="true" /> {upload.isPending ? "Uploading…" : "Upload the signed form"}
          </button>
        </div>
      ) : !form.uploaded && <Alert tone="info">The deadline has passed. Please give the signed form to the organisers.</Alert>}
    </section>
  );
}
