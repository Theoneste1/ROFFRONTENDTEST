"use client";

/**
 * The student's answer to a camp invitation (owner 2026-12-06; shared 2026-12-10): the summary of the answer given, and the
 * form — attend (expected arrival date and time, a phone number) or decline. Used by the private e-mail link
 * (/camp/confirm) and by the student's portal page (/student/camp-invitations); each passes how the answer is sent.
 */
import { useState, type FormEvent } from "react";
import { CheckCircle2 } from "lucide-react";
import { errorMessage, isApiError } from "@/lib/api/errors";
import type { CampAnswer, PublicInvitation } from "@/lib/api/camp-invitations";
import { answerProblems } from "@/lib/camp-invitations/rules";
import { Alert } from "@/app/components/ui/feedback";
import { Button, TextField } from "@/app/components/ui/form";

export function CampAnswerSummary({ inv }: { inv: PublicInvitation }) {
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

export interface CampAnswerSender {
  send: (answer: CampAnswer) => Promise<unknown>;
  pending: boolean;
  error: unknown;
}

export function CampAnswerForm({ inv, sender, onDone }: { inv: PublicInvitation; sender: CampAnswerSender; onDone: () => void }) {
  const prev = inv.answer;
  const [attending, setAttending] = useState<boolean | null>(prev ? prev.response === "ATTENDING" : null);
  // Phone numbers and the guardian are never sent back to the student: an update asks for them again.
  const [v, setV] = useState({
    arrivalDate: prev?.arrivalDate ?? "", arrivalTime: prev?.arrivalTime ?? "", contactPhone: "", guardianName: "", guardianPhone: "", notes: "",
  });
  const [problems, setProblems] = useState<string[]>([]);
  const set = (k: keyof typeof v) => (e: { target: { value: string } }) => setV((p) => ({ ...p, [k]: e.target.value }));

  async function onSubmit(ev: FormEvent) {
    ev.preventDefault();
    if (attending === null || sender.pending) return;
    const answer: CampAnswer = attending
      ? { attending, arrivalDate: v.arrivalDate, arrivalTime: v.arrivalTime, contactPhone: v.contactPhone.trim() || undefined, guardianName: v.guardianName.trim() || undefined, guardianPhone: v.guardianPhone.trim() || undefined, notes: v.notes.trim() || undefined }
      : { attending, notes: v.notes.trim() || undefined, contactPhone: v.contactPhone.trim() || undefined };
    const p = answerProblems(answer);
    setProblems(p);
    if (p.length) return;
    try { await sender.send(answer); onDone(); } catch { /* shown below */ }
  }

  const err = sender.error;
  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <fieldset>
        <legend className="text-sm font-semibold text-slate-900">Will you attend the camp?</legend>
        <div className="mt-2 grid gap-2 sm:grid-cols-2">
          {[{ v: true, label: "Yes, I will attend" }, { v: false, label: "No, I cannot attend" }].map((o) => (
            <label key={String(o.v)} className={`flex cursor-pointer items-center gap-2 rounded-xl border px-4 py-3 text-sm font-medium ${attending === o.v ? "border-brand bg-brand/5 text-brand" : "border-slate-300 text-slate-700"}`}>
              <input type="radio" name={`attending-${inv.referenceNumber}`} checked={attending === o.v} onChange={() => setAttending(o.v)} className="accent-brand" />
              {o.label}
            </label>
          ))}
        </div>
      </fieldset>
      {attending && (
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField label="Expected arrival date" type="date" required value={v.arrivalDate} onChange={set("arrivalDate")} error={problems.includes("arrivalDate") ? "Choose your expected arrival date." : undefined} />
          <TextField label="Expected arrival time" type="time" required value={v.arrivalTime} onChange={set("arrivalTime")} error={problems.includes("arrivalTime") ? "Choose your expected arrival time." : undefined} />
          <TextField label="Parent or guardian name" required value={v.guardianName} onChange={set("guardianName")} maxLength={120}
            hint={prev ? "For your privacy we don't show the details you gave before: please give them again." : undefined}
            error={problems.includes("guardianName") ? "Give your parent's or guardian's name." : undefined} />
          <TextField label="Parent or guardian phone" type="tel" required value={v.guardianPhone} onChange={set("guardianPhone")} maxLength={30}
            error={problems.includes("guardianPhone") ? "Give your parent's or guardian's phone number." : undefined} />
          <TextField label="Your phone number (optional)" type="tel" autoComplete="tel" value={v.contactPhone} onChange={set("contactPhone")} maxLength={30} />
        </div>
      )}
      {attending !== null && (
        <label className="block text-sm font-semibold text-slate-900">
          {attending ? "Anything we should know? (optional)" : "Reason (optional)"}
          <textarea value={v.notes} onChange={set("notes")} maxLength={1000} rows={3} className="mt-1.5 block w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-normal focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20" />
        </label>
      )}
      {!!err && <Alert tone="error">{isApiError(err) && err.code === "RESPONSES_CLOSED" ? "The confirmation deadline has passed. Please contact the organisers." : errorMessage(err)}</Alert>}
      <Button type="submit" variant="brand" loading={sender.pending} disabled={attending === null} className="h-12 w-full rounded-xl sm:w-auto sm:px-10">
        {prev ? "Update my answer" : "Send my answer"}
      </Button>
    </form>
  );
}
