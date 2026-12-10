"use client";

/**
 * The signed-in student's Olympiad camp invitations (owner 2026-12-10: "the kids should find the letter and the link to
 * confirm when they will arrive"). Each invitation: the camp details, the official letter (shown and downloadable as a
 * PDF) and the answer — the same form, rules and deadline as the private link in the e-mail. Reached from the sidebar and
 * from the in-app notification sent with each invitation.
 */
import { useState } from "react";
import { Download } from "lucide-react";
import { saveFile } from "@/lib/api/client";
import type { MyCampInvitation } from "@/lib/api/camp-invitations";
import { hasFeature } from "@/lib/api/capabilities";
import { useBackendCapabilities } from "@/lib/queries/capabilities";
import { useAnswerMyCampInvitation, useMyCampInvitations, useMyCampLetter } from "@/lib/queries/camp-invitations";
import { CampAnswerForm, CampAnswerSummary } from "@/app/components/camp-invitations/CampAnswer";
import PdfPages from "@/app/components/ui/PdfPages";
import { PageFrame } from "@/app/components/ui/PageFrame";
import { Alert, EmptyState, ErrorState, LoadingBlock } from "@/app/components/ui/feedback";

const CONTACT = "Theoneste Nsanzabarinda — theoneste.sanzabarinda@aims.ac.rw — WhatsApp +250 780 850 611";
const card = "rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200 sm:p-6";

export default function StudentCampInvitations() {
  const { detection } = useBackendCapabilities();
  const supported = hasFeature(detection, "studentCampInvitations");
  const list = useMyCampInvitations(supported);
  return (
    <PageFrame title="Camp invitations" description="Your invitations to the Rwanda Olympiad camps: read your official letter and confirm your attendance and arrival.">
      {!detection ? <LoadingBlock /> : !supported ? (
        <EmptyState title="Not available yet" description="Use the link in your invitation e-mail to read your letter and confirm your attendance." />
      ) : list.isPending ? <LoadingBlock /> : list.isError ? (
        <ErrorState error={list.error} title="Couldn't load your invitations" onRetry={() => list.refetch()} />
      ) : list.data.length === 0 ? (
        <EmptyState title="No camp invitation yet" description="When you are selected for an Olympiad camp, your invitation appears here and you receive a notification." />
      ) : (
        <div className="space-y-6" data-testid="my-camp-invitations">
          {list.data.map((inv) => <Invitation key={inv.id} inv={inv} />)}
          <p className="text-sm text-slate-600">Questions? Students, parents or guardians and teachers can contact {CONTACT}.</p>
        </div>
      )}
    </PageFrame>
  );
}

function Invitation({ inv }: { inv: MyCampInvitation }) {
  const [showLetter, setShowLetter] = useState(false);
  const [editing, setEditing] = useState(false);
  const [thanks, setThanks] = useState(false);
  const letter = useMyCampLetter(inv.id, showLetter);
  const answer = useAnswerMyCampInvitation(inv.id);
  const download = useMyCampLetter(inv.id, false);
  const showForm = inv.open && (!inv.answer || editing);

  async function onDownload() {
    const file = letter.data ?? (await download.refetch()).data;
    if (file) saveFile(file);
  }

  return (
    <section className={`${card} space-y-5`} aria-label={inv.camp.name} data-testid={`camp-invitation-${inv.id}`}>
      <div>
        <h2 className="text-lg font-bold text-slate-900">{inv.camp.name}</h2>
        <p className="text-sm text-slate-600">{inv.subject} · Reference {inv.referenceNumber}</p>
      </div>
      {!inv.answer && inv.open && (
        <Alert tone="info">Congratulations, {inv.studentFirstName}! Please confirm your attendance and your expected arrival by {inv.deadlineText}.</Alert>
      )}
      <dl className="grid grid-cols-[max-content_1fr] gap-x-4 gap-y-1.5 rounded-xl bg-slate-50 p-4 text-sm">
        <dt className="font-semibold text-slate-600">Dates</dt><dd>{inv.camp.dates}</dd>
        <dt className="font-semibold text-slate-600">Venue</dt><dd>{inv.camp.venue}</dd>
        <dt className="font-semibold text-slate-600">Reporting</dt><dd>{inv.camp.reportingDate} at {inv.camp.reportingTime}</dd>
        <dt className="font-semibold text-slate-600">Confirm by</dt><dd>{inv.deadlineText}</dd>
      </dl>

      <div>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => setShowLetter((s) => !s)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50" aria-expanded={showLetter}>
            {showLetter ? "Hide the letter" : "Read your official letter"}
          </button>
          <button type="button" onClick={onDownload} disabled={download.isFetching} className="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60">
            <Download className="h-4 w-4" aria-hidden="true" /> Download PDF
          </button>
        </div>
        {(download.isError || (showLetter && letter.isError)) && <div className="mt-2"><Alert tone="error">The letter cannot be shown right now. Try again later.</Alert></div>}
        {showLetter && !letter.isError && (
          <div className="mt-2 max-h-[75vh] overflow-auto rounded-xl border border-slate-200 bg-slate-50 p-2">
            {letter.isPending ? <LoadingBlock label="Loading your letter…" /> : letter.data && <PdfPages blob={letter.data.blob} label="Your official letter" />}
          </div>
        )}
      </div>

      <div className="space-y-4">
        <h3 className="text-base font-bold text-slate-900">Your answer</h3>
        {thanks && <Alert tone="success">Thank you, your answer has been received.{inv.open ? " You can change it until the deadline." : ""}</Alert>}
        {inv.answer && !editing && <CampAnswerSummary inv={inv} />}
        {!inv.open && <Alert tone="info">The confirmation deadline has passed{inv.answer ? "" : " and no answer was received"}. Please contact the organisers if anything changes.</Alert>}
        {showForm ? (
          <CampAnswerForm inv={inv} sender={{ send: answer.mutateAsync, pending: answer.isPending, error: answer.error }}
            onDone={() => { setEditing(false); setThanks(true); }} />
        ) : inv.open && inv.answer && (
          <button type="button" onClick={() => { setEditing(true); setThanks(false); }} className="text-sm font-semibold text-brand hover:underline">Change my answer</button>
        )}
      </div>
    </section>
  );
}
