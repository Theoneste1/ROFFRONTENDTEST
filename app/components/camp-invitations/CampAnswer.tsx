"use client";

/**
 * The student's answer to a camp invitation (owner 2026-12-06/10/11): the summary of the answer given, and the form —
 * attend (the expected arrival date, and the exact time or one of the camp's arrival periods, and the parent's or
 * guardian's name and phone) or not attend (with a reason). Also used by managers to correct an answer.
 */
import { useState, type FormEvent } from "react";
import { CheckCircle2, XCircle } from "lucide-react";
import { errorMessage, isApiError } from "@/lib/api/errors";
import type { CampAnswer, StudentInvitation } from "@/lib/api/camp-invitations";
import { answerProblems, arrivalOf } from "@/lib/camp-invitations/rules";
import { Alert } from "@/app/components/ui/feedback";
import { Button, TextField } from "@/app/components/ui/form";

const area = "mt-1.5 block w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-normal focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20";

export function CampAnswerSummary({ inv }: { inv: StudentInvitation }) {
  const a = inv.answer!;
  const yes = a.response === "ATTENDING";
  return (
    <div className={`rounded-xl border p-4 text-sm ${yes ? "border-emerald-200 bg-emerald-50 text-emerald-900" : "border-amber-200 bg-amber-50 text-amber-900"}`} data-testid="camp-answer">
      <p className="flex items-center gap-2 font-semibold">
        {yes ? <CheckCircle2 className="h-4 w-4" aria-hidden="true" /> : <XCircle className="h-4 w-4" aria-hidden="true" />}
        {yes ? "You confirmed that you will attend." : "You told us that you will not attend."}
      </p>
      {yes && <p className="mt-1">Expected arrival: {arrivalOf(a)}.</p>}
      {yes && a.guardianName && <p className="mt-1">Parent or guardian: {a.guardianName}{a.guardianPhone ? `, ${a.guardianPhone}` : ""}</p>}
      {!yes && a.declineReason && <p className="mt-1">Reason: {a.declineReason}</p>}
    </div>
  );
}

export interface CampAnswerSender {
  send: (answer: CampAnswer) => Promise<unknown>;
  pending: boolean;
  error: unknown;
}

export function CampAnswerForm({ inv, sender, onDone, submitLabel }: { inv: StudentInvitation; sender: CampAnswerSender; onDone: () => void; submitLabel?: string }) {
  const prev = inv.answer;
  const periods = inv.camp.arrivalMode === "PERIODS";
  const [attending, setAttending] = useState<boolean | null>(prev ? prev.response === "ATTENDING" : null);
  const [v, setV] = useState({
    arrivalDate: prev?.arrivalDate ?? "", arrivalTime: prev?.arrivalTime ?? "", arrivalPeriod: prev?.arrivalPeriod ?? "",
    contactPhone: prev?.contactPhone ?? "", guardianName: prev?.guardianName ?? "", guardianPhone: prev?.guardianPhone ?? "",
    declineReason: prev?.declineReason ?? "", notes: prev?.notes ?? "",
  });
  const [problems, setProblems] = useState<string[]>([]);
  const set = (k: keyof typeof v) => (e: { target: { value: string } }) => setV((p) => ({ ...p, [k]: e.target.value }));
  const t = (s: string) => s.trim() || undefined;

  async function onSubmit(ev: FormEvent) {
    ev.preventDefault();
    if (attending === null || sender.pending) return;
    const answer: CampAnswer = attending
      ? {
          attending, arrivalDate: v.arrivalDate, ...(periods ? { arrivalPeriod: v.arrivalPeriod } : { arrivalTime: v.arrivalTime }),
          contactPhone: t(v.contactPhone), guardianName: t(v.guardianName), guardianPhone: t(v.guardianPhone), notes: t(v.notes),
        }
      : { attending, declineReason: t(v.declineReason), notes: t(v.notes) };
    const p = answerProblems(answer, inv.camp);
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
          {[{ v: true, label: "Yes, I confirm my attendance" }, { v: false, label: "No, I will not be able to attend" }].map((o) => (
            <label key={String(o.v)} className={`flex cursor-pointer items-center gap-2 rounded-xl border px-4 py-3 text-sm font-medium ${attending === o.v ? "border-brand bg-brand/5 text-brand" : "border-slate-300 text-slate-700"}`}>
              <input type="radio" name={`attending-${inv.id}`} checked={attending === o.v} onChange={() => setAttending(o.v)} className="accent-brand" />
              {o.label}
            </label>
          ))}
        </div>
      </fieldset>
      {attending && (
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField label="Expected arrival date" type="date" required value={v.arrivalDate} onChange={set("arrivalDate")} error={problems.includes("arrivalDate") ? "Choose your expected arrival date." : undefined} />
          {periods ? (
            <label className="block text-sm font-semibold text-slate-900">Expected arrival time
              <select value={v.arrivalPeriod} onChange={set("arrivalPeriod")} className={area} aria-invalid={problems.includes("arrivalPeriod")}>
                <option value="">Choose…</option>
                {inv.camp.arrivalPeriods.map((p) => <option key={p} value={p}>{p}</option>)}
              </select>
              {problems.includes("arrivalPeriod") && <span className="mt-1 block text-xs font-medium text-red-700">Choose when you expect to arrive.</span>}
            </label>
          ) : (
            <TextField label="Expected arrival time" type="time" required value={v.arrivalTime} onChange={set("arrivalTime")} error={problems.includes("arrivalTime") ? "Choose your expected arrival time." : undefined} />
          )}
          <TextField label="Parent or guardian name" required value={v.guardianName} onChange={set("guardianName")} maxLength={120}
            error={problems.includes("guardianName") ? "Give your parent's or guardian's name." : undefined} />
          <TextField label="Parent or guardian phone" type="tel" required value={v.guardianPhone} onChange={set("guardianPhone")} maxLength={30}
            error={problems.includes("guardianPhone") ? "Give your parent's or guardian's phone number." : undefined} />
          <TextField label="Your phone number (optional)" type="tel" autoComplete="tel" value={v.contactPhone} onChange={set("contactPhone")} maxLength={30} />
        </div>
      )}
      {attending === false && (
        <label className="block text-sm font-semibold text-slate-900">Why can you not attend?
          <textarea value={v.declineReason} onChange={set("declineReason")} maxLength={1000} rows={3} className={area} aria-invalid={problems.includes("declineReason")} />
          {problems.includes("declineReason") && <span className="mt-1 block text-xs font-medium text-red-700">Please tell us why you cannot attend.</span>}
        </label>
      )}
      {attending && (
        <label className="block text-sm font-semibold text-slate-900">Anything we should know? (optional)
          <textarea value={v.notes} onChange={set("notes")} maxLength={1000} rows={2} className={area} />
        </label>
      )}
      {!!err && <Alert tone="error">{isApiError(err) && err.code === "RESPONSES_CLOSED" ? "The confirmation deadline has passed. Please contact the organisers." : errorMessage(err)}</Alert>}
      <Button type="submit" variant="brand" loading={sender.pending} disabled={attending === null} className="h-12 w-full rounded-xl sm:w-auto sm:px-10">
        {submitLabel ?? (prev ? "Update my answer" : "Send my answer")}
      </Button>
    </form>
  );
}
