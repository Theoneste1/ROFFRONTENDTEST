"use client";

/**
 * "Wrong test? Move this paper" (owner 2026-11-29): a marking coach finds a paper that was sent to the wrong test (for
 * example a Computing answer in the Physics test) and moves it to the right test and level with a reason. Marks already
 * given there belong to the wrong test's questions: they are listed and discarded (owner 2026-11-29: "Any coach discards
 * + moves"; the confirmation tick covers them; kept in the history). The server checks everything again (only coaches
 * marking this test). The coach sees whose paper it is: the student's name and school (owner 2026-11-29).
 */
import { useId, useMemo, useState, type FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { coachQmApi } from "@/lib/api/question-marking";
import { errorMessage } from "@/lib/api/errors";
import { Alert, LoadingBlock } from "@/app/components/ui/feedback";
import { Modal, btnPrimary, btnSecondary } from "@/app/admin/components/adminUi";
import { inputCls, labelCls } from "./shared";

const PROBLEM: Record<string, string> = {
  DUPLICATE_SUBMISSION: "this student already has an answer there",
  FORMAT_MISMATCH: "it does not accept this kind of answer",
  TEST_NOT_PUBLISHED: "not published",
};

export default function MovePaperDialog({ code, refName, onClose, onMoved }: {
  code: string; refName: string; onClose: () => void; onMoved: (message: string) => void;
}) {
  const id = useId();
  const opts = useQuery({ queryKey: ["qm-move-options", code, refName], queryFn: () => coachQmApi.moveOptions(code, refName), retry: false });
  const [testId, setTestId] = useState("");
  const [level, setLevel] = useState("");
  const [reason, setReason] = useState("");
  const [ok, setOk] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const dest = useMemo(() => opts.data?.destinations.find((d) => d.id === testId) ?? null, [opts.data, testId]);
  const discards = opts.data?.marksToDiscard ?? [];
  const levels = useMemo(() => {
    const all = opts.data?.levels ?? [];
    return dest && dest.testLevel !== "ALL" ? all.filter((l) => l.code === dest.testLevel) : all;
  }, [opts.data, dest]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!testId) return setProblem("Choose the test this paper belongs to.");
    const lv = level || (dest && dest.testLevel !== "ALL" ? dest.testLevel : opts.data?.current.level ?? "");
    if (!lv) return setProblem("Choose the level.");
    if (reason.trim().length < 5) return setProblem("Say why it belongs there (at least 5 characters). It is kept in the history.");
    if (!ok) return setProblem("Tick the box to confirm the move.");
    setBusy(true);
    setProblem(null);
    try {
      const r = await coachQmApi.move(code, refName, { testId, level: lv, reason: reason.trim(), ...(discards.length > 0 && { discardMarks: true }) });
      onMoved(r.message);
    } catch (err) {
      setProblem(errorMessage(err));
      setBusy(false);
    }
  }

  return (
    <Modal title={opts.data?.candidateName ? `Move ${opts.data.candidateName}${opts.data.candidateSchool ? ` (${opts.data.candidateSchool})` : ""} — paper ${code}` : `Move paper ${code} to the right test`} onClose={busy ? () => undefined : onClose} wide>
      {opts.isPending ? <LoadingBlock /> : opts.isError ? <Alert tone="error">{errorMessage(opts.error)}</Alert> : (
        <form onSubmit={submit} noValidate className="space-y-4" data-testid="qm-move-form">
          {problem && <Alert tone="error">{problem}</Alert>}
          {opts.data.candidateName && (
            <p className="text-sm text-gray-900" data-testid="qm-move-candidate">
              Paper <span className="font-mono font-bold text-[#00428C]">{code}</span> of <span className="font-semibold">{opts.data.candidateName}</span>
              {opts.data.candidateSchool && <> ({opts.data.candidateSchool})</>}.
            </p>
          )}
          <p className="text-sm text-gray-800">
            Now in <span className="font-semibold">{opts.data.current.test.title}</span> ({opts.data.current.subject.name}).
            Use this only when the paper was sent to the wrong test.
          </p>
          {!opts.data.blocked && discards.length > 0 && (
            <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950" data-testid="qm-move-discards">
              <p className="font-semibold">These marks were given under the wrong test and will be discarded:</p>
              <ul className="mt-1 list-disc space-y-0.5 pl-5">{discards.map((m, i) => <li key={i}>{m.label}</li>)}</ul>
              <p className="mt-1">They stay in the history. The paper is marked again in the right test.</p>
            </div>
          )}
          {opts.data.blocked ? <Alert tone="info">{opts.data.blocked}</Alert> : (
            <>
              <div>
                <label htmlFor={`${id}-t`} className={labelCls}>The test it belongs to</label>
                <select id={`${id}-t`} className={inputCls} value={testId} onChange={(e) => { setTestId(e.target.value); setLevel(""); setProblem(null); }} data-testid="qm-move-test">
                  <option value="">Choose a test…</option>
                  {opts.data.destinations.map((d) => (
                    <option key={d.id} value={d.id} disabled={!d.available}>
                      {d.subject.name} · {d.title}{d.testLevel !== "ALL" ? ` (${d.testLevel})` : ""}{!d.available && d.problem ? ` — ${PROBLEM[d.problem] ?? "not possible"}` : ""}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor={`${id}-l`} className={labelCls}>Level</label>
                <select id={`${id}-l`} className={inputCls} value={level || (dest && dest.testLevel !== "ALL" ? dest.testLevel : opts.data.current.level ?? "")} onChange={(e) => setLevel(e.target.value)} data-testid="qm-move-level">
                  <option value="">Choose a level…</option>
                  {levels.map((l) => <option key={l.code} value={l.code}>{l.name}</option>)}
                </select>
              </div>
              <div>
                <label htmlFor={`${id}-r`} className={labelCls}>Why it belongs there (kept in the history)</label>
                <textarea id={`${id}-r`} rows={2} maxLength={500} className={inputCls} value={reason} onChange={(e) => { setReason(e.target.value); setProblem(null); }} data-testid="qm-move-reason" />
              </div>
              <label className="flex items-start gap-2 text-sm text-gray-800">
                <input type="checkbox" className="mt-1" checked={ok} onChange={(e) => { setOk(e.target.checked); setProblem(null); }} data-testid="qm-move-confirm" />
                {discards.length > 0
                  ? `I am sure. The ${discards.length} mark(s) above are discarded; the paper leaves my list and is marked in the right test instead.`
                  : "I am sure. The paper leaves my list and is marked in the right test instead."}
              </label>
            </>
          )}
          <div className="flex flex-wrap justify-end gap-3">
            <button type="button" className={btnSecondary} onClick={onClose} disabled={busy}>Cancel</button>
            {!opts.data.blocked && (
              <button type="submit" className={btnPrimary} disabled={busy} data-testid="qm-move-submit">{busy ? "Moving…" : "Move the paper"}</button>
            )}
          </div>
        </form>
      )}
    </Modal>
  );
}
