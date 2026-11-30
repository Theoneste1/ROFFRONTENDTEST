"use client";

/**
 * Suspected to Cheat / Coming to Camp of one paper (owner 2026-11-30, §13): record or change them, see who decided and
 * when, and the whole history. Used by the marks report (Administrators, Head Coaches) and by the marking screens
 * (Coaches and Head Coaches who mark the subject). Neither decision changes any mark, total or result; the server checks
 * who may record them and keeps every change in the audit log.
 */
import { useId, useState, type FormEvent } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { CAMP_OPTIONS, CHEATING_OPTIONS, type PaperFlags, type PaperFlagsChange } from "@/lib/api/marks-reports";
import { errorMessage } from "@/lib/api/errors";
import { formatDateTime } from "@/lib/format";
import { flagChange, flagHistoryText, type FlagDraft } from "@/lib/reports/marks-report";
import { Alert, ErrorState, LoadingBlock } from "@/app/components/ui/feedback";
import { Modal, btnPrimary, btnSecondary } from "@/app/admin/components/adminUi";

const field = "mt-1 block w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 focus:border-[#00428C] focus:outline-none focus:ring-2 focus:ring-[#00428C]/30";

export default function PaperFlagsDialog({ paperCode, queryKey, load, save, onClose, onSaved }: {
  paperCode: string;
  queryKey: readonly unknown[];
  load: () => Promise<PaperFlags>;
  save: (change: PaperFlagsChange) => Promise<PaperFlags>;
  onClose: () => void;
  onSaved?: (f: PaperFlags) => void;
}) {
  const q = useQuery({ queryKey: [...queryKey], queryFn: load });
  return (
    <Modal title={`Paper ${paperCode}: Suspected to Cheat and Coming to Camp`} onClose={onClose}>
      {q.isPending ? <LoadingBlock /> : q.isError ? <ErrorState error={q.error} title="Couldn't load this paper's decisions" onRetry={() => q.refetch()} />
        : <FlagsForm current={q.data} save={save} onClose={onClose} onSaved={async (f) => { await q.refetch(); onSaved?.(f); }} />}
    </Modal>
  );
}

const draftOf = (f: PaperFlags): FlagDraft => ({ suspectedCheating: f.suspectedCheating, cheatingNote: f.cheatingNote ?? "", comingToCamp: f.comingToCamp });

function FlagsForm({ current, save, onClose, onSaved }: {
  current: PaperFlags; save: (change: PaperFlagsChange) => Promise<PaperFlags>; onClose: () => void; onSaved: (f: PaperFlags) => Promise<void>;
}) {
  const id = useId();
  const [draft, setDraft] = useState<FlagDraft>(() => draftOf(current));
  const [problem, setProblem] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const change = flagChange(current, draft);
  const m = useMutation({
    mutationFn: (c: PaperFlagsChange) => save(c),
    onSuccess: async (f) => {
      setDraft(draftOf(f));
      setSaved(true);
      await onSaved(f);
    },
    onError: (e) => setProblem(errorMessage(e)),
  });
  function submit(e: FormEvent) {
    e.preventDefault();
    if (!change) return;
    setProblem(null);
    m.mutate(change);
  }
  const by = (who: string | null, at: string | null) => (who && at ? `${who}, ${formatDateTime(at)}` : "Not recorded yet");

  return (
        <form onSubmit={submit} noValidate className="space-y-4" data-testid="flags-form">
          {problem && <Alert tone="error">{problem}</Alert>}
          {saved && !change && <Alert tone="success">Saved. The marks are unchanged.</Alert>}
          <p className="text-xs text-gray-600">These decisions never change a mark, a total or a result. Every change is recorded with your name.</p>
          <fieldset>
            <legend className="text-sm font-semibold text-gray-900">Suspected to Cheat</legend>
            <div className="mt-1 flex flex-wrap gap-4">
              {CHEATING_OPTIONS.map((o) => (
                <label key={o.value} className="flex items-center gap-2 text-sm">
                  <input type="radio" name={`${id}-cheat`} checked={draft.suspectedCheating === o.value} onChange={() => { setDraft({ ...draft, suspectedCheating: o.value }); setSaved(false); }} data-testid={`flags-cheat-${o.value}`} />{o.label}
                </label>
              ))}
            </div>
            <p className="mt-1 text-xs text-gray-600">Last decided: {by(current.cheatingBy, current.cheatingAt)}</p>
            {draft.suspectedCheating === "YES" && (
              <div className="mt-2">
                <label htmlFor={`${id}-note`} className="block text-xs font-semibold text-gray-700">Short explanation (optional; seen only by authorised staff)</label>
                <textarea id={`${id}-note`} rows={2} maxLength={500} className={field} value={draft.cheatingNote}
                  onChange={(e) => { setDraft({ ...draft, cheatingNote: e.target.value }); setSaved(false); }} placeholder="e.g. Same unusual working as paper ABCD-1234" data-testid="flags-note" />
              </div>
            )}
          </fieldset>
          <fieldset>
            <legend className="text-sm font-semibold text-gray-900">Coming to Camp</legend>
            <div className="mt-1 flex flex-wrap gap-4">
              {CAMP_OPTIONS.map((o) => (
                <label key={o.value} className="flex items-center gap-2 text-sm">
                  <input type="radio" name={`${id}-camp`} checked={draft.comingToCamp === o.value} onChange={() => { setDraft({ ...draft, comingToCamp: o.value }); setSaved(false); }} data-testid={`flags-camp-${o.value}`} />{o.label}
                </label>
              ))}
            </div>
            <p className="mt-1 text-xs text-gray-600">Last updated: {by(current.campBy, current.campAt)}</p>
          </fieldset>
          <div className="flex justify-end gap-3">
            <button type="button" className={btnSecondary} onClick={onClose}>Close</button>
            <button type="submit" className={btnPrimary} disabled={!change || m.isPending} data-testid="flags-save">{m.isPending ? "Saving…" : "Save"}</button>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-gray-600">History</p>
            {current.history.length === 0 ? <p className="mt-1 text-xs text-gray-600">No changes yet.</p> : (
              <ul className="mt-1 max-h-40 space-y-1 overflow-y-auto text-xs text-gray-800" data-testid="flags-history">
                {current.history.map((h) => (
                  <li key={h.id}>
                    {formatDateTime(h.at)} · {h.by ?? "—"} · {flagHistoryText(h)}
                    {h.note && <span className="block text-gray-600">Note: “{h.note}”</span>}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </form>
  );
}
