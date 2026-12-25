"use client";

/**
 * Google Contacts sync (owner 2026-12-14), PR 2: the owner's choice per entry, saving the approved changes in Google,
 * what was saved (and undoing it), automatic saving, and the people the owner chose not to save.
 */
import { useState } from "react";
import { CloudUpload, RotateCcw, Undo2 } from "lucide-react";
import { errorMessage } from "@/lib/api/errors";
import type { Choice, GoogleContactsProposal, GoogleContactsStatus, SavedRun } from "@/lib/api/google-contacts";
import { CHANGE_LABEL, RESULT_LABEL, RESULT_TONE, applyLine, choiceOptions, progressLine } from "@/lib/google-contacts/rules";
import { formatDateTime } from "@/lib/format";
import {
  useApplyGoogleContacts, useApplySummary, useChooseGoogleContacts, useGoogleContactsChanges, useGoogleContactsSkips, useRemoveGoogleSkip,
  useSetGoogleAutoSync, useUndoGoogleContacts,
} from "@/lib/queries/google-contacts";
import { Card, ConfirmDialog, btnPrimary, btnSecondary } from "@/app/admin/components/adminUi";
import Pagination from "@/app/components/ui/Pagination";
import { Alert, EmptyState, ErrorState, LoadingBlock } from "@/app/components/ui/feedback";

/** The owner's choice for one entry of the latest dry run. */
export function ChoiceSelect({ runId, p, onError }: { runId: string; p: GoogleContactsProposal; onError: (m: string | null) => void }) {
  const choose = useChooseGoogleContacts(runId);
  const options = choiceOptions(p);
  if (!options.length) return null;
  return (
    <select
      className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs font-semibold text-slate-800 sm:w-52"
      aria-label={`What to do for ${p.fullName}`}
      value={p.choice ?? ""}
      disabled={choose.isPending}
      data-testid="google-contacts-choice"
      onChange={async (e) => {
        onError(null);
        try { await choose.mutateAsync({ ids: [p.id], choice: (e.target.value || null) as Choice | null }); } catch (err) { onError(errorMessage(err)); }
      }}
    >
      {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
    </select>
  );
}

export function ResultBadge({ p }: { p: GoogleContactsProposal }) {
  if (!p.result) return null;
  return (
    <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-semibold ${RESULT_TONE[p.result]}`} title={p.resultDetail ?? undefined}>
      {RESULT_LABEL[p.result]}
    </span>
  );
}

/** What saving would do now, and the button (with the backup reminder). */
export function ApplyBar({ runId, disabled }: { runId: string; disabled: boolean }) {
  const summary = useApplySummary(runId, true);
  const apply = useApplyGoogleContacts();
  const [confirm, setConfirm] = useState(false);
  if (summary.isPending) return <LoadingBlock />;
  if (summary.isError) return <ErrorState error={summary.error} onRetry={() => summary.refetch()} />;
  const s = summary.data;
  const total = s.willCreate + s.willRename;
  return (
    <div className="space-y-2 rounded-xl border border-brand/20 bg-brand/5 p-3" data-testid="google-contacts-apply-bar">
      <p className="text-sm text-slate-800">
        Saving now would <strong>create {s.willCreate}</strong> and <strong>rename {s.willRename}</strong> contacts.
        {s.reviewWaiting > 0 && <> <strong>{s.reviewWaiting}</strong> to review are not saved until you choose.</>}
        {s.skippedByYou > 0 && <> {s.skippedByYou} skipped by you.</>}
      </p>
      <button type="button" className={btnPrimary} disabled={disabled || total === 0} onClick={() => setConfirm(true)}>
        <CloudUpload className="h-4 w-4" aria-hidden="true" /> Save {total} to Google Contacts
      </button>
      {confirm && (
        <ConfirmDialog
          title={`Save ${total} contacts in Google?`}
          confirmLabel="Save to Google"
          body={
            <div className="space-y-2 text-sm text-slate-700">
              <p>{s.willCreate} new contacts are created and {s.willRename} of your contacts are renamed. Nothing is deleted.</p>
              <p>Your contacts are read again first: one changed since this dry run is left as it is.</p>
              <p><strong>Backup first:</strong> at contacts.google.com choose Export → Google CSV and keep the file.</p>
              <p>You can undo this saving afterwards.</p>
            </div>
          }
          onConfirm={() => apply.mutateAsync(runId)}
          onClose={() => setConfirm(false)}
        />
      )}
    </div>
  );
}

/** The latest apply and automatic run: what they did, the changes, and Undo. */
export function SavedRuns({ status }: { status: GoogleContactsStatus }) {
  const runs = [status.latestApply, status.latestAuto].filter((r): r is SavedRun => !!r).sort((a, b) => b.startedAt.localeCompare(a.startedAt));
  const running = status.running && status.running.kind && status.running.kind !== "DRY_RUN" ? status.running : null;
  return (
    <Card className="space-y-3 p-4 sm:p-5">
      <h2 className="text-base font-bold text-slate-900">Saved to Google</h2>
      {running && (
        <Alert tone="info">
          {running.undoing ? "Undoing a saving…" : `Saving in your Google contacts… ${progressLine(running.counts as SavedRun["counts"])}`}
          {/* Owner 2026-12-25: a save that stopped half-way is finished by a new dry run and save. */}
          <span className="mt-1 block text-xs">About 50 contacts a minute; you can close this page. If it ever stops, run a new dry run and save again: nothing is saved twice.</span>
        </Alert>
      )}
      {!runs.length ? <EmptyState title="Nothing saved yet" description="Run a dry run, check the entries, then save." /> : runs.map((r) => <SavedRunItem key={r.id} run={r} busy={!!status.running} />)}
    </Card>
  );
}

function SavedRunItem({ run, busy }: { run: SavedRun; busy: boolean }) {
  const [open, setOpen] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const undo = useUndoGoogleContacts();
  const changed = (run.counts?.created ?? 0) + (run.counts?.renamed ?? 0);
  const canUndo = run.status !== "RUNNING" && !run.undoneAt && !run.undoStartedAt && changed > 0;
  return (
    <div className="space-y-2 rounded-lg border border-slate-200 p-3 text-sm" data-testid="google-contacts-saved-run">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="font-semibold text-slate-900">{run.kind === "AUTO" ? "Automatic saving" : "Saved by you"} · {formatDateTime(run.startedAt)}</p>
          <p className="text-xs text-slate-600">{run.status === "RUNNING" ? progressLine(run.counts) : applyLine(run.counts)}</p>
          {run.status === "FAILED" && run.error && <p className="text-xs text-red-700">{run.error}</p>}
          {run.counts?.undo && (
            <p className="text-xs text-slate-600">
              Undo: {run.counts.undo.undone} undone{run.counts.undo.kept ? `, ${run.counts.undo.kept} left as they are (changed in Google since)` : ""}{run.counts.undo.failed ? `, ${run.counts.undo.failed} failed (try again)` : ""}.
              {run.counts.undo.stopped && <span className="block text-red-700">{run.counts.undo.stopped}</span>}
            </p>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          {changed > 0 && <button type="button" className={btnSecondary} onClick={() => setOpen((v) => !v)}>{open ? "Hide changes" : "Show changes"}</button>}
          {canUndo && <button type="button" className={btnSecondary} disabled={busy} onClick={() => setConfirm(true)}><Undo2 className="h-4 w-4" aria-hidden="true" /> Undo</button>}
        </div>
      </div>
      {open && <ChangesList runId={run.id} />}
      {confirm && (
        <ConfirmDialog
          title="Undo this saving?"
          confirmLabel="Undo"
          tone="danger"
          body={
            <div className="space-y-2 text-sm text-slate-700">
              <p>Renamed contacts get their old name back. Contacts the LMS created are deleted.</p>
              <p>A contact you changed in Google since is left as it is.</p>
            </div>
          }
          onConfirm={() => undo.mutateAsync(run.id)}
          onClose={() => setConfirm(false)}
        />
      )}
    </div>
  );
}

function ChangesList({ runId }: { runId: string }) {
  const [page, setPage] = useState(1);
  const changes = useGoogleContactsChanges(runId, { page });
  if (changes.isPending) return <LoadingBlock />;
  if (changes.isError) return <ErrorState error={changes.error} onRetry={() => changes.refetch()} />;
  return (
    <>
      <ul className="divide-y divide-slate-100 rounded-lg border border-slate-100" data-testid="google-contacts-changes">
        {changes.data.data.map((c) => (
          <li key={c.id} className="flex flex-wrap items-start justify-between gap-2 px-3 py-2">
            <div className="min-w-0 flex-1">
              <p className="font-semibold text-slate-900">{c.newName}</p>
              <p className="text-xs text-slate-600">{c.kind === "CREATED" ? "Created" : `Renamed (was “${c.previousName || "no name"}”)`} · {c.phone}</p>
              {c.detail && <p className="text-xs text-slate-600">{c.detail}</p>}
            </div>
            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700">{CHANGE_LABEL[c.status]}</span>
          </li>
        ))}
      </ul>
      <Pagination page={page} totalPages={changes.data.meta.totalPages} total={changes.data.meta.total} pageSize={changes.data.meta.limit} onPage={setPage} />
    </>
  );
}

/** Automatic saving: on only after a first saving; new numbers only, everything else waits. */
export function AutoSyncCard({ status }: { status: GoogleContactsStatus }) {
  const set = useSetGoogleAutoSync();
  const [error, setError] = useState<string | null>(null);
  const a = status.autoSync;
  if (!a) return null;
  return (
    <Card className="space-y-2 p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-bold text-slate-900">Automatic saving</h2>
        <label className="inline-flex items-center gap-2 text-sm font-semibold text-slate-800">
          <input
            type="checkbox"
            className="h-4 w-4 accent-brand"
            checked={a.on}
            disabled={set.isPending || (!a.on && !a.canSwitchOn)}
            data-testid="google-contacts-auto"
            onChange={async (e) => {
              setError(null);
              try { await set.mutateAsync(e.target.checked); } catch (err) { setError(errorMessage(err)); }
            }}
          />
          {a.on ? "On" : "Off"}
        </label>
      </div>
      <p className="text-sm text-slate-600">
        When a school registers or changes its registration, or a new teacher joins the LMS, the LMS creates contacts for new numbers and keeps the contacts it saved named after the registration. Anything else waits for your review here.
      </p>
      {!a.on && !a.canSwitchOn && <p className="text-xs text-slate-500">Save the contacts once yourself first (dry run, then save).</p>}
      {a.lastAt && <p className="text-xs text-slate-500">Last checked {formatDateTime(a.lastAt)}.</p>}
      {error && <Alert tone="error">{error}</Alert>}
    </Card>
  );
}

/** The people the owner chose not to save; "Save again" from the next dry run on. */
export function NotSavedCard() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const skips = useGoogleContactsSkips({ page, search: search.trim() || undefined });
  const remove = useRemoveGoogleSkip();
  const [error, setError] = useState<string | null>(null);
  return (
    <Card className="space-y-3 p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-bold text-slate-900">Not saved</h2>
        <input className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm sm:w-64" placeholder="Search a name, a school or a number…" aria-label="Search the people not saved"
          value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
      </div>
      <p className="text-sm text-slate-600">People you chose to skip. Dry runs and automatic saving leave them out until you choose “Save again”.</p>
      {error && <Alert tone="error">{error}</Alert>}
      {skips.isPending ? <LoadingBlock /> : skips.isError ? <ErrorState error={skips.error} onRetry={() => skips.refetch()} /> : !skips.data.data.length ? (
        <EmptyState title="Nobody skipped" />
      ) : (
        <>
          <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200" data-testid="google-contacts-skips">
            {skips.data.data.map((s) => (
              <li key={s.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-sm">
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-slate-900">{s.schoolName} {s.label} {s.fullName}</p>
                  <p className="text-xs text-slate-600">{s.phone}</p>
                </div>
                <button type="button" className={btnSecondary} disabled={remove.isPending} onClick={async () => {
                  setError(null);
                  try { await remove.mutateAsync(s.id); } catch (e) { setError(errorMessage(e)); }
                }}><RotateCcw className="h-4 w-4" aria-hidden="true" /> Save again</button>
              </li>
            ))}
          </ul>
          <Pagination page={page} totalPages={skips.data.meta.totalPages} total={skips.data.meta.total} pageSize={skips.data.meta.limit} onPage={setPage} />
        </>
      )}
    </Card>
  );
}
