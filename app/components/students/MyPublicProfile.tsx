"use client";

/**
 * My public profile (students, owner 2026-11-29): my biography, who sees each part of my profile, whether other students
 * can find me in the search, a preview of exactly what they see, and requests to correct official information (school,
 * programme, level, achievements) — which only ROF staff can change.
 */
import { useId, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Eye, EyeOff, Lock, Save, Send } from "lucide-react";
import {
  CORRECTION_FIELDS, PART_LABEL, PROFILE_PARTS, VISIBILITY_LABEL, settingKey, studentProfilesApi,
  type MyProfile, type ProfilePart, type Visibility,
} from "@/lib/api/student-profiles";
import { errorMessage } from "@/lib/api/errors";
import { formatDateTime } from "@/lib/format";
import { Alert, ErrorState, LoadingBlock } from "@/app/components/ui/feedback";
import { PageFrame } from "@/app/components/ui/PageFrame";
import PublicStudentProfile from "./PublicStudentProfile";

const btn = "inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold disabled:opacity-60";
const primary = `${btn} bg-[#00428C] text-white hover:bg-[#003672]`;
const secondary = `${btn} border border-gray-300 bg-white text-gray-800 hover:bg-gray-50`;
const field = "mt-1 block w-full rounded-xl border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 focus:border-[#00428C] focus:outline-none focus:ring-2 focus:ring-[#00428C]/30";

export default function MyPublicProfile() {
  const qc = useQueryClient();
  const mine = useQuery({ queryKey: ["my-public-profile"], queryFn: studentProfilesApi.mine });
  const [showPreview, setShowPreview] = useState(false);
  // Kept here: the settings form remounts after a save (its key is the saved settings), so its own state would be lost.
  const [notice, setNotice] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  if (mine.isPending) return <PageFrame title="My public profile"><LoadingBlock /></PageFrame>;
  if (mine.isError) return <PageFrame title="My public profile"><ErrorState error={mine.error} title="Couldn't load your profile" onRetry={() => mine.refetch()} /></PageFrame>;
  return (
    <PageFrame
      title="My public profile"
      description="Choose what other students see when they open your profile. Your marks, results, answers, contact details and date of birth are never shown to other students."
      actions={<button type="button" className={secondary} onClick={() => setShowPreview((x) => !x)} data-testid="toggle-preview">
        {showPreview ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
        {showPreview ? "Back to my settings" : "See how other students see me"}
      </button>}
    >
      {showPreview ? <Preview /> : (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
          <Settings key={JSON.stringify(mine.data.settings)} data={mine.data} notice={notice} setNotice={setNotice} onSaved={(d) => qc.setQueryData(["my-public-profile"], d)} />
          <Corrections />
        </div>
      )}
    </PageFrame>
  );
}

function Preview() {
  const q = useQuery({ queryKey: ["my-public-profile-preview"], queryFn: studentProfilesApi.preview });
  if (q.isPending) return <LoadingBlock />;
  if (q.isError) return <ErrorState error={q.error} title="Couldn't load the preview" onRetry={() => q.refetch()} />;
  return <PublicStudentProfile data={q.data} banner={<Alert tone="info">This is exactly what another student sees when they open your profile.</Alert>} />;
}

type Notice = { tone: "success" | "error"; text: string } | null;
function Settings({ data, onSaved, notice, setNotice }: { data: MyProfile; onSaved: (d: MyProfile) => void; notice: Notice; setNotice: (n: Notice) => void }) {
  const id = useId();
  const qc = useQueryClient();
  const [bio, setBio] = useState(data.settings.bio ?? "");
  const [vis, setVis] = useState<Record<ProfilePart, Visibility>>(data.settings.visibility);
  const [discoverable, setDiscoverable] = useState(data.settings.discoverable);
  const locked = data.settings.locked;
  const save = useMutation({
    mutationFn: () => studentProfilesApi.update({
      bio, discoverable, ...Object.fromEntries(PROFILE_PARTS.map((p) => [settingKey(p), vis[p]])),
    }),
    onSuccess: async (d) => { onSaved(d); setNotice({ tone: "success", text: "Your profile settings were saved." }); await qc.invalidateQueries({ queryKey: ["my-public-profile-preview"] }); },
    onError: (e) => setNotice({ tone: "error", text: errorMessage(e) }),
  });
  function submit(e: FormEvent) { e.preventDefault(); setNotice(null); save.mutate(); }
  return (
    <form onSubmit={submit} className="space-y-6 rounded-3xl bg-white p-5 shadow-sm sm:p-6" data-testid="profile-settings">
      {locked && (
        <Alert tone="info"><span className="flex items-start gap-2"><Lock className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          ROF staff have made your profile private for now, so other students cannot see it or find you. Contact ROF if you think this is a mistake.</span></Alert>
      )}
      {notice && <Alert tone={notice.tone}>{notice.text}</Alert>}
      <div>
        <label htmlFor={`${id}-bio`} className="block text-sm font-semibold text-gray-800">Biography</label>
        <p className="text-xs text-gray-600">A short introduction about you and your interests (at most 500 characters).</p>
        <textarea id={`${id}-bio`} rows={4} maxLength={500} className={field} value={bio} onChange={(e) => setBio(e.target.value)} data-testid="bio" />
        <p className="mt-1 text-right text-xs text-gray-500">{bio.length}/500</p>
      </div>
      <fieldset>
        <legend className="text-sm font-semibold text-gray-800">Who can see each part</legend>
        <p className="text-xs text-gray-600">Your username, Olympiad programme and level are always shown. ROF staff who work with you always see your profile.</p>
        <div className="mt-3 divide-y divide-gray-100 rounded-2xl border border-gray-100">
          {PROFILE_PARTS.map((p) => (
            <div key={p} className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
              <label htmlFor={`${id}-${p}`} className="text-sm text-gray-800">{PART_LABEL[p]}</label>
              <select id={`${id}-${p}`} value={vis[p]} disabled={locked} onChange={(e) => setVis((v) => ({ ...v, [p]: e.target.value as Visibility }))}
                className="rounded-xl border border-gray-300 bg-white px-3 py-1.5 text-sm" data-testid={`vis-${p}`}>
                {(["STUDENTS", "STAFF", "HIDDEN"] as const).map((v) => <option key={v} value={v}>{VISIBILITY_LABEL[v]}</option>)}
              </select>
            </div>
          ))}
        </div>
      </fieldset>
      <label className="flex items-start gap-3 rounded-2xl border border-gray-100 p-4 text-sm text-gray-800">
        <input type="checkbox" className="mt-0.5" checked={discoverable} disabled={locked} onChange={(e) => setDiscoverable(e.target.checked)} data-testid="discoverable" />
        <span><span className="font-semibold">Let other students find me in the search</span>
          <span className="block text-xs text-gray-600">They find you by your username, and by your name or school only if you share them.</span></span>
      </label>
      <div className="flex justify-end">
        <button type="submit" className={primary} disabled={save.isPending} data-testid="save-profile"><Save className="h-4 w-4" aria-hidden="true" />{save.isPending ? "Saving…" : "Save"}</button>
      </div>
    </form>
  );
}

function Corrections() {
  const id = useId();
  const qc = useQueryClient();
  const list = useQuery({ queryKey: ["my-profile-corrections"], queryFn: studentProfilesApi.myCorrections });
  const [fieldValue, setField] = useState("SCHOOL");
  const [message, setMessage] = useState("");
  const [notice, setNotice] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const send = useMutation({
    mutationFn: () => studentProfilesApi.requestCorrection(fieldValue, message.trim()),
    onSuccess: async () => { setMessage(""); setNotice({ tone: "success", text: "Your request was sent to ROF." }); await qc.invalidateQueries({ queryKey: ["my-profile-corrections"] }); },
    onError: (e) => setNotice({ tone: "error", text: errorMessage(e) }),
  });
  function submit(e: FormEvent) {
    e.preventDefault();
    if (message.trim().length < 5) return setNotice({ tone: "error", text: "Explain what is wrong in at least 5 characters." });
    setNotice(null); send.mutate();
  }
  return (
    <aside className="space-y-4 rounded-3xl bg-white p-5 shadow-sm" data-testid="corrections">
      <h2 className="text-base font-bold text-gray-900">Something wrong?</h2>
      <p className="text-sm text-gray-600">Your school, programme, level, achievements and history are official records kept by ROF. Ask ROF to correct them.</p>
      {notice && <Alert tone={notice.tone}>{notice.text}</Alert>}
      <form onSubmit={submit} className="space-y-3">
        <div>
          <label htmlFor={`${id}-f`} className="block text-xs font-semibold text-gray-700">What should be corrected</label>
          <select id={`${id}-f`} className={field} value={fieldValue} onChange={(e) => setField(e.target.value)}>
            {CORRECTION_FIELDS.map((f) => <option key={f.value} value={f.value}>{f.label}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor={`${id}-m`} className="block text-xs font-semibold text-gray-700">What is wrong, and what it should be</label>
          <textarea id={`${id}-m`} rows={3} maxLength={1000} className={field} value={message} onChange={(e) => setMessage(e.target.value)} data-testid="correction-message" />
        </div>
        <button type="submit" className={primary} disabled={send.isPending} data-testid="send-correction"><Send className="h-4 w-4" aria-hidden="true" />{send.isPending ? "Sending…" : "Send to ROF"}</button>
      </form>
      {list.data && list.data.length > 0 && (
        <ul className="space-y-2 border-t border-gray-100 pt-3 text-sm">
          {list.data.map((r) => (
            <li key={r.id} className="rounded-xl bg-gray-50 p-3">
              <p className="font-semibold text-gray-800">{CORRECTION_FIELDS.find((f) => f.value === r.field)?.label ?? r.field} · <span className="text-xs">{r.status === "OPEN" ? "Waiting for ROF" : r.status === "RESOLVED" ? "Corrected" : "Not changed"}</span></p>
              <p className="text-gray-700">{r.message}</p>
              {r.response && <p className="mt-1 text-xs text-gray-600">ROF: {r.response}{r.reviewedAt ? ` (${formatDateTime(r.reviewedAt)})` : ""}</p>}
            </li>
          ))}
        </ul>
      )}
    </aside>
  );
}
