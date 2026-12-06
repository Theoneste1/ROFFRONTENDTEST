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
import { useState, type FormEvent } from "react";
import { CheckCircle2, Download } from "lucide-react";
import { errorMessage, isApiError } from "@/lib/api/errors";
import { saveFile } from "@/lib/api/client";
import type { CampAnswer, PublicInvitation } from "@/lib/api/camp-invitations";
import { answerProblems, takeLinkToken } from "@/lib/camp-invitations/rules";
import { useHydrated } from "@/lib/hooks/useHydrated";
import { usePublicCampInvitation, usePublicCampLetter, useRespondCampInvitation } from "@/lib/queries/camp-invitations";
import { AuthHeading } from "@/app/components/auth/AuthUi";
import PdfPages from "@/app/components/ui/PdfPages";
import { Alert, LoadingBlock } from "@/app/components/ui/feedback";
import { Button, TextField } from "@/app/components/ui/form";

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

function AnswerSummary({ inv }: { inv: PublicInvitation }) {
  const a = inv.answer!;
  return (
    <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900" data-testid="camp-answer">
      <p className="flex items-center gap-2 font-semibold"><CheckCircle2 className="h-4 w-4" aria-hidden="true" />
        {a.response === "ATTENDING" ? "You confirmed that you will attend." : "You told us that you will not attend."}
      </p>
      {a.response === "ATTENDING" && <p className="mt-1">Expected arrival: {a.arrivalDate} at {a.arrivalTime}.</p>}
    </div>
  );
}

function AnswerForm({ inv, token, onDone }: { inv: PublicInvitation; token: string; onDone: () => void }) {
  const respond = useRespondCampInvitation(token);
  const prev = inv.answer;
  const [attending, setAttending] = useState<boolean | null>(prev ? prev.response === "ATTENDING" : null);
  // Phone numbers and the guardian are never sent back on the private link: an update asks for them again.
  const [v, setV] = useState({
    arrivalDate: prev?.arrivalDate ?? "", arrivalTime: prev?.arrivalTime ?? "", contactPhone: "", guardianName: "", guardianPhone: "", notes: "",
  });
  const [problems, setProblems] = useState<string[]>([]);
  const set = (k: keyof typeof v) => (e: { target: { value: string } }) => setV((p) => ({ ...p, [k]: e.target.value }));

  async function onSubmit(ev: FormEvent) {
    ev.preventDefault();
    if (attending === null || respond.isPending) return;
    const answer: CampAnswer = attending
      ? { attending, arrivalDate: v.arrivalDate, arrivalTime: v.arrivalTime, contactPhone: v.contactPhone.trim() || undefined, guardianName: v.guardianName.trim() || undefined, guardianPhone: v.guardianPhone.trim() || undefined, notes: v.notes.trim() || undefined }
      : { attending, notes: v.notes.trim() || undefined, contactPhone: v.contactPhone.trim() || undefined };
    const p = answerProblems(answer);
    setProblems(p);
    if (p.length) return;
    try { await respond.mutateAsync(answer); onDone(); } catch { /* shown below */ }
  }

  const err = respond.error;
  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <fieldset>
        <legend className="text-sm font-semibold text-slate-900">Will you attend the camp?</legend>
        <div className="mt-2 grid gap-2 sm:grid-cols-2">
          {[{ v: true, label: "Yes, I will attend" }, { v: false, label: "No, I cannot attend" }].map((o) => (
            <label key={String(o.v)} className={`flex cursor-pointer items-center gap-2 rounded-xl border px-4 py-3 text-sm font-medium ${attending === o.v ? "border-brand bg-brand/5 text-brand" : "border-slate-300 text-slate-700"}`}>
              <input type="radio" name="attending" checked={attending === o.v} onChange={() => setAttending(o.v)} className="accent-[#00428C]" />
              {o.label}
            </label>
          ))}
        </div>
      </fieldset>
      {attending && (
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField label="Expected arrival date" type="date" required value={v.arrivalDate} onChange={set("arrivalDate")} error={problems.includes("arrivalDate") ? "Choose your expected arrival date." : undefined} />
          <TextField label="Expected arrival time" type="time" required value={v.arrivalTime} onChange={set("arrivalTime")} error={problems.includes("arrivalTime") ? "Choose your expected arrival time." : undefined} />
          <TextField label="Your phone number" type="tel" autoComplete="tel" value={v.contactPhone} onChange={set("contactPhone")} maxLength={30}
            hint={prev ? "For your privacy we don't show the numbers you gave before: please give them again." : undefined}
            error={problems.includes("contactPhone") ? "Give your phone number or a parent's or guardian's phone number." : undefined} />
          <TextField label="Parent or guardian name (optional)" value={v.guardianName} onChange={set("guardianName")} maxLength={120} />
          <TextField label="Parent or guardian phone (optional)" type="tel" value={v.guardianPhone} onChange={set("guardianPhone")} maxLength={30} />
        </div>
      )}
      {attending !== null && (
        <label className="block text-sm font-semibold text-slate-900">
          {attending ? "Anything we should know? (optional)" : "Reason (optional)"}
          <textarea value={v.notes} onChange={set("notes")} maxLength={1000} rows={3} className="mt-1.5 block w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-normal focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20" />
        </label>
      )}
      {err && <Alert tone="error">{isApiError(err) && err.code === "RESPONSES_CLOSED" ? "The confirmation deadline has passed. Please contact the organisers." : errorMessage(err)}</Alert>}
      <Button type="submit" variant="brand" loading={respond.isPending} disabled={attending === null} className="h-12 w-full rounded-xl sm:w-auto sm:px-10">
        {prev ? "Update my answer" : "Send my answer"}
      </Button>
    </form>
  );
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
        {d.answer && !editing && <AnswerSummary inv={d} />}
        {!d.open && <Alert tone="info">The confirmation deadline has passed{d.answer ? "" : " and no answer was received"}. Please contact the organisers if anything changes.</Alert>}
        {showForm ? (
          <AnswerForm inv={d} token={token} onDone={() => { setEditing(false); setThanks(true); }} />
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
