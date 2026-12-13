"use client";

/**
 * A group's settings (the group's administrators: name, description, who starts discussions, picture; LMS
 * administrators also: whether the group's administrators may e-mail it, archive and restore) and its reports
 * (moderators: resolve, hiding the message or not).
 */
import { useRef, useState } from "react";
import { Archive, ImageUp, RotateCcw, Trash2 } from "lucide-react";
import { errorMessage, isApiError } from "@/lib/api/errors";
import type { GroupOverview, PostingPolicy } from "@/lib/api/communication-groups";
import { MAX_PICTURE_BYTES, PICTURE_ACCEPT, draftChanged, fileProblem, nextSettingsState, settingsState, type SettingsDraft } from "@/lib/communication-groups/rules";
import { formatDateTime } from "@/lib/format";
import { useArchiveGroup, useGroupPicture, useGroupReports, useResolveReport, useUpdateGroup } from "@/lib/queries/communication-groups";
import { ConfirmDialog, btnPrimary, btnSecondary } from "@/app/admin/components/adminUi";
import { FilterPills } from "@/app/components/ui/PageFrame";
import Pagination from "@/app/components/ui/Pagination";
import { Alert, EmptyState, ErrorState, LoadingBlock } from "@/app/components/ui/feedback";
import { GroupPicture, Person, card, dim, field, label, type Msg } from "./shared";

export function GroupSettings({ group }: { group: GroupOverview; portal: string }) {
  const update = useUpdateGroup(group.id);
  const picture = useGroupPicture(group.id);
  const archive = useArchiveGroup(group.id);
  // The form and the version it was filled from (review 2026-12-13): a newer group replaces an untouched form; edits in
  // progress keep their version, so saving them over someone else's change is refused, never silent.
  const [state, setState] = useState(() => settingsState(group));
  const next = nextSettingsState(state, group);
  if (next) setState(next);
  const { name, description, postingPolicy, adminsCanEmail } = state.form;
  const set = (patch: Partial<SettingsDraft>) => setState((s) => ({ ...s, form: { ...s.form, ...patch } }));
  const [conflict, setConflict] = useState(false);
  const [msg, setMsg] = useState<Msg>(null);
  const [confirmArchive, setConfirmArchive] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  async function save() {
    setMsg(null);
    setConflict(false);
    try {
      const saved = await update.mutateAsync({
        name: name.trim(), description: description.trim() || null, postingPolicy, expectedVersion: state.base.version,
        ...(group.isManager && { adminsCanEmail }),
      });
      setState(settingsState(saved));
      setMsg({ tone: "success", text: "The group's settings are saved." });
    } catch (e) {
      setConflict(isApiError(e) && e.code === "GROUP_CHANGED");
      setMsg({ tone: "error", text: errorMessage(e) });
    }
  }

  return (
    <div className="space-y-4">
      {msg && <Alert tone={msg.tone}>{msg.text}</Alert>}
      {conflict && (
        <button type="button" className={btnSecondary} onClick={() => { setState(settingsState(group)); setConflict(false); setMsg(null); }}>
          <RotateCcw className="h-4 w-4" aria-hidden="true" /> Discard my changes and show the latest
        </button>
      )}
      {group.can.manage && (
        <section className={`${card} space-y-3`} aria-label="Group information">
          <h2 className="text-base font-bold text-slate-900">Group information</h2>
          <label className={label}>Name<input className={field} value={name} maxLength={120} onChange={(e) => set({ name: e.target.value })} /></label>
          <label className={label}>Description<textarea className={`${field} min-h-[70px]`} value={description} maxLength={1000} onChange={(e) => set({ description: e.target.value })} /></label>
          <fieldset className="space-y-1">
            <legend className={label}>Who may start a discussion</legend>
            <label className="flex items-center gap-2 text-sm"><input type="radio" className="accent-brand" checked={postingPolicy === "ALL_MEMBERS"} onChange={() => set({ postingPolicy: "ALL_MEMBERS" as PostingPolicy })} /> Every member</label>
            <label className="flex items-center gap-2 text-sm"><input type="radio" className="accent-brand" checked={postingPolicy === "ADMINS_ONLY"} onChange={() => set({ postingPolicy: "ADMINS_ONLY" as PostingPolicy })} /> Only administrators and moderators (members still reply)</label>
          </fieldset>
          {group.isManager && (
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="accent-brand" checked={adminsCanEmail} onChange={(e) => set({ adminsCanEmail: e.target.checked })} /> The group&apos;s administrators may e-mail all its members</label>
          )}
          <button type="button" className={btnPrimary} disabled={update.isPending || name.trim().length < 2 || !draftChanged(state.form, state.base)} onClick={save}>{update.isPending ? "Saving…" : "Save"}</button>
        </section>
      )}
      {group.can.manage && (
        <section className={`${card} space-y-3`} aria-label="Group picture">
          <h2 className="text-base font-bold text-slate-900">Picture</h2>
          <div className="flex flex-wrap items-center gap-3">
            <GroupPicture url={group.pictureUrl} name={group.name} size="lg" />
            <input ref={input} type="file" accept={PICTURE_ACCEPT} className="hidden" onChange={async (e) => {
              const f = e.target.files?.[0];
              if (input.current) input.current.value = "";
              if (!f) return;
              const problem = fileProblem(f, MAX_PICTURE_BYTES);
              if (problem) { setMsg({ tone: "error", text: problem }); return; }
              setMsg(null);
              try { await picture.mutateAsync(f); setMsg({ tone: "success", text: "The picture is changed." }); } catch (err) { setMsg({ tone: "error", text: errorMessage(err) }); }
            }} />
            <button type="button" className={btnSecondary} disabled={picture.isPending} onClick={() => input.current?.click()}><ImageUp className="h-4 w-4" aria-hidden="true" /> {group.pictureUrl ? "Change the picture" : "Add a picture"}</button>
            {group.pictureUrl && <button type="button" className={btnSecondary} disabled={picture.isPending} onClick={async () => { try { await picture.mutateAsync(null); } catch (err) { setMsg({ tone: "error", text: errorMessage(err) }); } }}><Trash2 className="h-4 w-4" aria-hidden="true" /> Remove</button>}
          </div>
          <p className="text-xs text-slate-500">JPEG, PNG or WebP, at most 2 MB.</p>
        </section>
      )}
      {group.can.archive && (
        <section className={`${card} space-y-3`} aria-label="Archive">
          <h2 className="text-base font-bold text-slate-900">{group.archived ? "Restore the group" : "Archive the group"}</h2>
          <p className="text-sm text-slate-600">{group.archived ? "The group is read only. Restore it to let its members write again." : "An archived group stays readable for its members, but nobody can write in it, change it or e-mail it. You can restore it later."}</p>
          <button type="button" className={btnSecondary} onClick={() => setConfirmArchive(true)}>{group.archived ? <><RotateCcw className="h-4 w-4" aria-hidden="true" /> Restore</> : <><Archive className="h-4 w-4" aria-hidden="true" /> Archive</>}</button>
        </section>
      )}
      {confirmArchive && (
        <ConfirmDialog title={group.archived ? `Restore ${group.name}?` : `Archive ${group.name}?`} body={group.archived ? "Members can write in the group again." : "Members can still read it; nobody can write in it until it is restored."}
          confirmLabel={group.archived ? "Restore" : "Archive"} onConfirm={() => archive.mutateAsync(!group.archived)} onClose={() => setConfirmArchive(false)} />
      )}
    </div>
  );
}

export function GroupReports({ group }: { group: GroupOverview }) {
  const [status, setStatus] = useState<"OPEN" | "RESOLVED">("OPEN");
  const [page, setPage] = useState(1);
  const reports = useGroupReports(group.id, status, page, true);
  const resolve = useResolveReport(group.id);
  const [msg, setMsg] = useState<Msg>(null);
  return (
    <div className="space-y-4">
      <FilterPills label="Reports" value={status} onChange={(v) => { setStatus(v); setPage(1); }} options={[{ value: "OPEN", label: "Open" }, { value: "RESOLVED", label: "Resolved" }]} />
      {msg && <Alert tone={msg.tone}>{msg.text}</Alert>}
      {reports.isPending ? <LoadingBlock /> : reports.isError ? <ErrorState error={reports.error} onRetry={() => reports.refetch()} /> : !reports.data.data.length ? <EmptyState title={status === "OPEN" ? "No open report" : "No resolved report"} /> : (
        <>
        <ul className={`space-y-3 ${dim(reports.isPlaceholderData)}`} aria-busy={reports.isPlaceholderData} data-testid="group-reports">
          {reports.data.data.map((r) => (
            <li key={r.id} className={`${card} space-y-3`}>
              <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                <Person person={r.reporter} size="xs" />
                <span className="text-xs text-slate-500">Reported {formatDateTime(r.createdAt)}</span>
              </div>
              <p className="text-sm"><strong>Reason:</strong> {r.reason}</p>
              <blockquote className="rounded-lg bg-slate-50 p-3 text-sm text-slate-800">
                <Person person={r.message.author} size="xs" />
                <p className="mt-2 whitespace-pre-wrap">{r.message.body ?? (r.message.deleted ? "(deleted)" : "(hidden)")}</p>
              </blockquote>
              {r.status === "OPEN" && group.can.moderate ? (
                <div className="flex flex-wrap gap-2">
                  <button type="button" className={btnPrimary} disabled={resolve.isPending} onClick={async () => { setMsg(null); try { await resolve.mutateAsync({ reportId: r.id, hideMessage: true }); setMsg({ tone: "success", text: "The message is hidden from the members." }); } catch (e) { setMsg({ tone: "error", text: errorMessage(e) }); } }}>Hide the message</button>
                  <button type="button" className={btnSecondary} disabled={resolve.isPending} onClick={async () => { setMsg(null); try { await resolve.mutateAsync({ reportId: r.id, hideMessage: false, note: "No action needed" }); setMsg({ tone: "success", text: "The report is closed; the message stays." }); } catch (e) { setMsg({ tone: "error", text: errorMessage(e) }); } }}>Keep the message</button>
                </div>
              ) : r.resolution && <p className="text-xs text-slate-500">Resolved: {r.resolution}{r.resolvedAt ? ` (${formatDateTime(r.resolvedAt)})` : ""}</p>}
            </li>
          ))}
        </ul>
        <Pagination page={page} totalPages={reports.data.meta.totalPages} total={reports.data.meta.total} pageSize={reports.data.meta.limit} onPage={setPage} />
        </>
      )}
    </div>
  );
}
