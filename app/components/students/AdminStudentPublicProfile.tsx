"use client";

/**
 * A student's official public-profile information (Administrators, owner 2026-11-29): achievements and milestones
 * (add as a draft or published, publish, withdraw with a reason), the student's sharing settings (read-only), and
 * moderation: remove an inappropriate biography, or lock the profile for safeguarding (nothing optional is shown to
 * students and they cannot find the student; the student cannot reopen it). Every change is audited.
 * A picture is removed from the student's account page (Remove picture).
 */
import { useId, useState, type FormEvent } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { KIND_LABEL, PART_LABEL, PROFILE_PARTS, VISIBILITY_LABEL, studentProfilesApi, type StaffAchievement } from "@/lib/api/student-profiles";
import { programmesApi } from "@/lib/api/programmes";
import { errorMessage } from "@/lib/api/errors";
import { formatDateTime } from "@/lib/format";
import { Alert, ErrorState, LoadingBlock } from "@/app/components/ui/feedback";
import { PageFrame } from "@/app/components/ui/PageFrame";

const btn = "inline-flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold disabled:opacity-60";
const primary = `${btn} bg-[#00428C] text-white hover:bg-[#003672]`;
const secondary = `${btn} border border-gray-300 bg-white text-gray-800 hover:bg-gray-50`;
const field = "mt-1 block w-full rounded-xl border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900";
const KINDS = Object.keys(KIND_LABEL) as Array<keyof typeof KIND_LABEL>;

export default function AdminStudentPublicProfile({ studentId }: { studentId: string }) {
  const qc = useQueryClient();
  const key = ["staff-public-profile", studentId];
  const view = useQuery({ queryKey: key, queryFn: () => studentProfilesApi.staffView(studentId) });
  const [notice, setNotice] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const refresh = async (text: string) => { setNotice({ tone: "success", text }); await qc.invalidateQueries({ queryKey: key }); };
  const fail = (e: unknown) => setNotice({ tone: "error", text: errorMessage(e) });
  return (
    <PageFrame title="Achievements and public profile" description="Official achievements and milestones, the student's sharing settings, and moderation. Every change is recorded in the audit log."
      actions={<Link href={`/admin/profiles/${studentId}`} className={secondary}>Student profile</Link>}>
      {notice && <div className="mb-4"><Alert tone={notice.tone}>{notice.text}</Alert></div>}
      {view.isPending ? <LoadingBlock /> : view.isError ? <ErrorState error={view.error} title="Couldn't load this student" onRetry={() => view.refetch()} /> : (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
          <div className="space-y-6">
            <NewAchievement studentId={studentId} onDone={refresh} onFail={fail} />
            <section className="rounded-3xl bg-white p-5 shadow-sm" data-testid="staff-achievements">
              <h2 className="mb-3 text-base font-bold text-gray-900">Achievements and milestones</h2>
              {view.data.achievements.length === 0 ? <p className="text-sm text-gray-600">None yet.</p> : (
                <ul className="space-y-2">{view.data.achievements.map((a) => <AchievementRow key={a.id} a={a} onDone={refresh} onFail={fail} />)}</ul>
              )}
            </section>
          </div>
          <aside className="space-y-6">
            <section className="rounded-3xl bg-white p-5 shadow-sm">
              <h2 className="mb-2 text-base font-bold text-gray-900">What the student shares</h2>
              <dl className="space-y-1 text-sm">
                {PROFILE_PARTS.map((p) => <div key={p} className="flex justify-between gap-2"><dt className="text-gray-600">{PART_LABEL[p].replace("My ", "")}</dt><dd className="font-medium text-gray-900">{VISIBILITY_LABEL[view.data.settings.visibility[p]]}</dd></div>)}
                <div className="flex justify-between gap-2"><dt className="text-gray-600">Found in the search</dt><dd className="font-medium text-gray-900">{view.data.settings.discoverable ? "Yes" : "No"}</dd></div>
              </dl>
              {view.data.settings.bio && <p className="mt-3 rounded-xl bg-gray-50 p-3 text-sm text-gray-700">“{view.data.settings.bio}”</p>}
            </section>
            <Moderation studentId={studentId} locked={view.data.settings.locked} lockReason={view.data.settings.lockReason} hasBio={!!view.data.settings.bio} onDone={refresh} onFail={fail} />
          </aside>
        </div>
      )}
    </PageFrame>
  );
}

function NewAchievement({ studentId, onDone, onFail }: { studentId: string; onDone: (t: string) => Promise<void>; onFail: (e: unknown) => void }) {
  const id = useId();
  const programmes = useQuery({ queryKey: ["programmes-list"], queryFn: programmesApi.list });
  const [d, setD] = useState({ kind: "AWARD", title: "", description: "", disciplineId: "", year: String(new Date().getFullYear()), publish: true });
  const [problem, setProblem] = useState<string | null>(null);
  const save = useMutation({
    mutationFn: () => studentProfilesApi.createAchievement(studentId, {
      kind: d.kind, title: d.title.trim(), description: d.description.trim() || undefined, disciplineId: d.disciplineId || undefined, year: Number(d.year), publish: d.publish,
    }),
    onSuccess: async () => { setD((x) => ({ ...x, title: "", description: "" })); await onDone(d.publish ? "The achievement was published." : "The achievement was saved as a draft."); },
    onError: onFail,
  });
  function submit(e: FormEvent) {
    e.preventDefault();
    if (d.title.trim().length < 3) return setProblem("Give a title of at least 3 characters.");
    if (!/^\d{4}$/.test(d.year)) return setProblem("Give the year, for example 2026.");
    setProblem(null); save.mutate();
  }
  return (
    <form onSubmit={submit} className="space-y-3 rounded-3xl bg-white p-5 shadow-sm" data-testid="new-achievement">
      <h2 className="text-base font-bold text-gray-900">Add an achievement or milestone</h2>
      {problem && <Alert tone="error">{problem}</Alert>}
      <div className="grid gap-3 sm:grid-cols-2">
        <div><label htmlFor={`${id}-k`} className="block text-xs font-semibold text-gray-700">Kind</label>
          <select id={`${id}-k`} className={field} value={d.kind} onChange={(e) => setD({ ...d, kind: e.target.value })}>{KINDS.map((k) => <option key={k} value={k}>{KIND_LABEL[k]}</option>)}</select></div>
        <div><label htmlFor={`${id}-y`} className="block text-xs font-semibold text-gray-700">Year</label>
          <input id={`${id}-y`} inputMode="numeric" className={field} value={d.year} onChange={(e) => setD({ ...d, year: e.target.value })} /></div>
        <div className="sm:col-span-2"><label htmlFor={`${id}-t`} className="block text-xs font-semibold text-gray-700">Title</label>
          <input id={`${id}-t`} maxLength={150} className={field} value={d.title} placeholder="e.g. Qualified for Round 2" onChange={(e) => setD({ ...d, title: e.target.value })} data-testid="achievement-title" /></div>
        <div className="sm:col-span-2"><label htmlFor={`${id}-p`} className="block text-xs font-semibold text-gray-700">Programme (optional)</label>
          <select id={`${id}-p`} className={field} value={d.disciplineId} onChange={(e) => setD({ ...d, disciplineId: e.target.value })}>
            <option value="">Not tied to one programme</option>
            {(programmes.data ?? []).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select></div>
        <div className="sm:col-span-2"><label htmlFor={`${id}-d`} className="block text-xs font-semibold text-gray-700">Description (optional)</label>
          <textarea id={`${id}-d`} rows={2} maxLength={1000} className={field} value={d.description} onChange={(e) => setD({ ...d, description: e.target.value })} /></div>
      </div>
      <label className="flex items-center gap-2 text-sm text-gray-800"><input type="checkbox" checked={d.publish} onChange={(e) => setD({ ...d, publish: e.target.checked })} /> Publish now (otherwise a draft only staff see)</label>
      <div className="flex justify-end"><button type="submit" className={primary} disabled={save.isPending} data-testid="save-achievement">{save.isPending ? "Saving…" : "Add"}</button></div>
    </form>
  );
}

function AchievementRow({ a, onDone, onFail }: { a: StaffAchievement; onDone: (t: string) => Promise<void>; onFail: (e: unknown) => void }) {
  const [reason, setReason] = useState("");
  const [withdrawing, setWithdrawing] = useState(false);
  const publish = useMutation({ mutationFn: () => studentProfilesApi.publishAchievement(a.id), onSuccess: () => onDone("The achievement was published."), onError: onFail });
  const withdraw = useMutation({ mutationFn: () => studentProfilesApi.withdrawAchievement(a.id, reason.trim()), onSuccess: () => onDone("The achievement was withdrawn."), onError: onFail });
  const badge = a.status === "PUBLISHED" ? "bg-green-100 text-green-900" : a.status === "DRAFT" ? "bg-gray-100 text-gray-800" : "bg-rose-100 text-rose-900";
  return (
    <li className="rounded-2xl border border-gray-100 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div><p className="font-semibold text-gray-900">{a.title}</p>
          <p className="text-xs text-gray-600">{KIND_LABEL[a.kind]} · {a.year}{a.discipline ? ` · ${a.discipline.name}` : ""}{a.publishedAt ? ` · published ${formatDateTime(a.publishedAt)}` : ""}</p>
          {a.withdrawReason && <p className="text-xs text-rose-800">Withdrawn: {a.withdrawReason}</p>}</div>
        <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${badge}`}>{a.status === "PUBLISHED" ? "Published" : a.status === "DRAFT" ? "Draft" : "Withdrawn"}</span>
      </div>
      <div className="mt-2 flex flex-wrap gap-2">
        {a.status !== "PUBLISHED" && <button type="button" className={secondary} disabled={publish.isPending} onClick={() => publish.mutate()}>Publish</button>}
        {a.status === "PUBLISHED" && !withdrawing && <button type="button" className={secondary} onClick={() => setWithdrawing(true)}>Withdraw…</button>}
        {withdrawing && (
          <span className="flex w-full flex-wrap gap-2">
            <input aria-label="Reason for withdrawing" placeholder="Reason (kept in the audit log)" className="flex-1 rounded-xl border border-gray-300 px-3 py-1.5 text-sm" value={reason} onChange={(e) => setReason(e.target.value)} />
            <button type="button" className={primary} disabled={reason.trim().length < 3 || withdraw.isPending} onClick={() => withdraw.mutate()}>Withdraw</button>
          </span>
        )}
      </div>
    </li>
  );
}

function Moderation({ studentId, locked, lockReason, hasBio, onDone, onFail }: { studentId: string; locked: boolean; lockReason: string | null; hasBio: boolean; onDone: (t: string) => Promise<void>; onFail: (e: unknown) => void }) {
  const id = useId();
  const [reason, setReason] = useState("");
  const act = useMutation({
    mutationFn: (body: { clearBio?: boolean; lock?: boolean }) => studentProfilesApi.moderate(studentId, { ...body, reason: reason.trim() }),
    onSuccess: async () => { setReason(""); await onDone("Done. The change is recorded in the audit log."); },
    onError: onFail,
  });
  const ok = reason.trim().length >= 3 && !act.isPending;
  return (
    <section className="space-y-3 rounded-3xl bg-white p-5 shadow-sm" data-testid="moderation">
      <h2 className="text-base font-bold text-gray-900">Moderation and safeguarding</h2>
      {locked && <Alert tone="info">This profile is locked{lockReason ? `: ${lockReason}` : ""}. Students see nothing optional and cannot find this student.</Alert>}
      <div><label htmlFor={`${id}-r`} className="block text-xs font-semibold text-gray-700">Reason (kept in the audit log)</label>
        <input id={`${id}-r`} className={field} value={reason} onChange={(e) => setReason(e.target.value)} /></div>
      <div className="flex flex-wrap gap-2">
        {hasBio && <button type="button" className={secondary} disabled={!ok} onClick={() => act.mutate({ clearBio: true })}>Remove biography</button>}
        <button type="button" className={secondary} disabled={!ok} onClick={() => act.mutate({ lock: !locked })}>{locked ? "Unlock profile" : "Lock profile"}</button>
      </div>
      <p className="text-xs text-gray-600">To remove an inappropriate picture, use Remove picture on the student&apos;s account page.</p>
    </section>
  );
}
