"use client";

/**
 * The student's private camp invitation link (owner 2026-12-06): the invitation, the official letter with the ROF
 * letterhead (shown here and downloadable as a PDF), and the answer — attend (expected arrival date and time, a phone
 * number) or decline. The answer can be changed until the confirmation deadline. No sign-in: the link is personal.
 *
 * The link's code is in the address FRAGMENT (/camp/confirm#token=…), which browsers never send to a server. The page
 * reads it once, removes it from the address at once (history.replaceState: not in the browser history, not in any later
 * Referer), keeps it in memory only, and sends it to the API in request bodies only (SEC-05). After a refresh the code is
 * gone: the page asks for the link from the e-mail again.
 */
import { useState } from "react";
import { Download } from "lucide-react";
import { errorMessage, isApiError } from "@/lib/api/errors";
import { saveFile } from "@/lib/api/client";
import type { PublicInvitation } from "@/lib/api/camp-invitations";
import { takeLinkToken } from "@/lib/camp-invitations/rules";
import { useHydrated } from "@/lib/hooks/useHydrated";
import { usePublicCampInvitation, usePublicCampLetter, useRespondCampInvitation } from "@/lib/queries/camp-invitations";
import { AuthHeading } from "@/app/components/auth/AuthUi";
import PdfPages from "@/app/components/ui/PdfPages";
import { Alert, LoadingBlock } from "@/app/components/ui/feedback";
import { CampAnswerForm, CampAnswerSummary } from "@/app/components/camp-invitations/CampAnswer";

const CONTACT = "Theoneste Nsanzabarinda — theoneste.sanzabarinda@aims.ac.rw — WhatsApp +250 780 850 611";

/**
 * The code, read from the fragment once per page load and then kept in this tab's memory only (also across React's
 * development double renders: the fragment is already gone the second time).
 */
let linkToken: string | null = null;
function useLinkToken(): string | null {
  const hydrated = useHydrated();
  if (!hydrated) return null;
  linkToken ??= takeLinkToken(window);
  return linkToken;
}

/** The answer form on the private link: the code goes in the request body only (SEC-05). */
function LinkAnswerForm({ inv, token, onDone }: { inv: PublicInvitation; token: string; onDone: () => void }) {
  const respond = useRespondCampInvitation(token);
  return <CampAnswerForm inv={inv} sender={{ send: respond.mutateAsync, pending: respond.isPending, error: respond.error }} onDone={onDone} />;
}

export default function CampConfirmation() {
  const token = useLinkToken();
  // null = not read yet (before hydration).
  if (token === null) return <LoadingBlock />;
  return <Invitation token={token} />;
}

function Invitation({ token }: { token: string }) {
  const inv = usePublicCampInvitation(token);
  const letter = usePublicCampLetter(token, inv.isSuccess);
  const [editing, setEditing] = useState(false);
  const [thanks, setThanks] = useState(false);

  if (!token) {
    return (
      <div className="space-y-6">
        <AuthHeading eyebrow="Olympiad Camp" title="Open the link from your invitation e-mail" />
        <Alert tone="info">
          For your privacy, your personal code is removed from the address as soon as the page opens, so refreshing the page or
          opening it from your history does not show your invitation. Open the link in your invitation e-mail again (or copy the
          whole link into your browser).
        </Alert>
        <p className="text-sm text-slate-600">Questions? Contact {CONTACT}.</p>
      </div>
    );
  }
  if (inv.isPending) return <LoadingBlock />;
  if (inv.isError || !inv.data) {
    const notFound = isApiError(inv.error) && inv.error.status === 404;
    return (
      <div className="space-y-6">
        <AuthHeading eyebrow="Olympiad Camp" title={notFound ? "This link is not valid" : "This invitation cannot be shown right now"} />
        <Alert tone="error">
          {notFound ? "Check that you opened the whole link from your invitation e-mail. If you received a newer invitation e-mail, use the link in that one." : errorMessage(inv.error)}
        </Alert>
        <p className="text-sm text-slate-600">Questions? Contact {CONTACT}.</p>
      </div>
    );
  }
  const d = inv.data;
  const showForm = d.open && (!d.answer || editing);
  return (
    <div className="space-y-6" data-testid="camp-confirmation">
      <AuthHeading eyebrow="Rwanda Olympiad Foundation" title={`Congratulations, ${d.studentFirstName}!`}
        subtitle={`You have been selected for the ${d.camp.name}. Please read your official letter and confirm your attendance by ${d.deadlineText}.`} />
      <dl className="grid grid-cols-[max-content_1fr] gap-x-4 gap-y-1.5 rounded-xl bg-slate-50 p-4 text-sm">
        <dt className="font-semibold text-slate-600">Camp</dt><dd>{d.camp.name}</dd>
        <dt className="font-semibold text-slate-600">Dates</dt><dd>{d.camp.dates}</dd>
        <dt className="font-semibold text-slate-600">Venue</dt><dd>{d.camp.venue}</dd>
        <dt className="font-semibold text-slate-600">Reporting</dt><dd>{d.camp.reportingDate} at {d.camp.reportingTime}</dd>
        <dt className="font-semibold text-slate-600">Reference</dt><dd>{d.referenceNumber}</dd>
      </dl>

      <section aria-label="Your official letter">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-bold text-slate-900">Your official letter</h2>
          {letter.data && (
            <button type="button" onClick={() => saveFile(letter.data!)} className="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50">
              <Download className="h-4 w-4" aria-hidden="true" /> Download PDF
            </button>
          )}
        </div>
        <div className="mt-2 max-h-[75vh] overflow-auto rounded-xl border border-slate-200 bg-slate-50 p-2">
          {letter.isPending ? <LoadingBlock label="Loading your letter…" /> : letter.isError ? <Alert tone="error">The letter cannot be shown right now. Try again later.</Alert>
            : letter.data && <PdfPages blob={letter.data.blob} label="Your official letter" />}
        </div>
      </section>

      <section aria-label="Your answer" className="space-y-4">
        <h2 className="text-base font-bold text-slate-900">Your answer</h2>
        {thanks && <Alert tone="success">Thank you, your answer has been received.{d.open ? " You can change it until the deadline." : ""}</Alert>}
        {d.answer && !editing && <CampAnswerSummary inv={d} />}
        {!d.open && <Alert tone="info">The confirmation deadline has passed{d.answer ? "" : " and no answer was received"}. Please contact the organisers if anything changes.</Alert>}
        {showForm ? (
          <LinkAnswerForm inv={d} token={token} onDone={() => { setEditing(false); setThanks(true); }} />
        ) : d.open && d.answer && (
          <button type="button" onClick={() => { setEditing(true); setThanks(false); }} className="text-sm font-semibold text-brand hover:underline">Change my answer</button>
        )}
      </section>

      <p className="text-sm text-slate-600">
        Questions? Students, parents or guardians and teachers can contact {CONTACT}. Website:{" "}
        <a href="https://www.rwandaolympiadfoundation.org" className="font-semibold text-brand hover:underline">www.rwandaolympiadfoundation.org</a>
      </p>
    </div>
  );
}
