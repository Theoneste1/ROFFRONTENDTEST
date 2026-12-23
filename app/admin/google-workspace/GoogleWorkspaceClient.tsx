'use client';

/**
 * Google Workspace (2027-01; Super Administrators): the ROF Shared Drive connection, spreadsheets per examination / year /
 * round, their editable columns, collaborators, paper copies, synchronisation, changes and conflicts. Everything here
 * goes through the backend; no Google credential reaches the browser. Lists are stacked cards (no horizontal scrolling
 * on a phone).
 */
import Pagination from "@/app/components/ui/Pagination";
import { usePagedRows } from "@/app/components/ui/usePagedRows";
import { LIST_PAGE_SIZE } from "@/lib/list-page-size";
import { useId, useMemo, useState, type FormEvent, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ExternalLink, FolderOpen, RefreshCw } from "lucide-react";
import { useSession } from "@/lib/auth/session";
import { errorMessage } from "@/lib/api/errors";
import { formatDateTime } from "@/lib/format";
import {
  googleWorkspaceApi as gw, type CollaboratorRole, type ColumnGroup, type GwsOverview, type GwsSheet, type SyncOutcome,
} from "@/lib/api/google-workspace";
import {
  GROUPS, GROUP_LABEL, OUTCOME_LABEL, PAPER_STATUS, SHEET_STATUS, changeSubject, collaboratorProblems, columnName, connectProblems, newSheetProblems, sentence,
} from "@/lib/admin/google-workspace";
import { PageFrame, FilterPills } from "@/app/components/ui/PageFrame";
import { Alert, ErrorState, LoadingBlock } from "@/app/components/ui/feedback";
import { Card, ConfirmDialog, MetricCard, Notice, btnDanger, btnPrimary, btnSecondary } from "@/app/admin/components/adminUi";

const field = "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand-200";
const label = "block text-xs font-semibold text-gray-700";
const toneClass = { green: "bg-emerald-50 text-emerald-700", amber: "bg-amber-50 text-amber-700", red: "bg-red-50 text-red-700", gray: "bg-gray-100 text-gray-700" } as const;
const OV = ["admin", "google-workspace", "overview"] as const;
const SHEETS = ["admin", "google-workspace", "sheets"] as const;

type Tab = "sheets" | "changes" | "connection";

export default function GoogleWorkspaceClient() {
  const { role } = useSession();
  const [tab, setTab] = useState<Tab>("sheets");
  const [notice, setNotice] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const ov = useQuery({ queryKey: OV, queryFn: gw.overview, enabled: role === "SUPER_ADMIN", refetchInterval: 30_000 });
  if (role && role !== "SUPER_ADMIN") {
    return <PageFrame title="Google Workspace"><Alert tone="info">Only a Super Administrator manages the Google Workspace integration.</Alert></PageFrame>;
  }
  if (ov.isPending) return <PageFrame title="Google Workspace"><LoadingBlock label="Loading Google Workspace…" /></PageFrame>;
  if (ov.isError) return <PageFrame title="Google Workspace"><ErrorState error={ov.error} title="Couldn't load Google Workspace" onRetry={() => ov.refetch()} /></PageFrame>;
  const o = ov.data;
  const connected = o.connection?.status === "CONNECTED";
  return (
    <PageFrame
      title="Google Workspace"
      description="Spreadsheets and paper copies in the ROF Shared Drive. The LMS stays the source of truth: changes made in a spreadsheet are checked and synchronised by the LMS."
    >
      {notice && <Notice tone={notice.tone} onClose={() => setNotice(null)}>{notice.text}</Notice>}
      <div className="space-y-4">
        <StatusAlerts o={o} />
        <Metrics o={o} />
        <FilterPills<Tab>
          label="Section"
          value={tab}
          onChange={setTab}
          options={[
            { label: "Spreadsheets", value: "sheets", count: o.totals.spreadsheets },
            { label: "Changes & conflicts", value: "changes", count: o.totals.openConflicts ?? 0 },
            { label: "Connection", value: "connection" },
          ]}
        />
        {tab === "connection" && <ConnectionPanel o={o} setNotice={setNotice} />}
        {tab === "sheets" && (connected ? <SheetsPanel setNotice={setNotice} /> : <Alert tone="info">Connect the ROF Shared Drive first (Connection).</Alert>)}
        {tab === "changes" && <ChangesPanel setNotice={setNotice} />}
      </div>
    </PageFrame>
  );
}

function StatusAlerts({ o }: { o: GwsOverview }) {
  return (
    <>
      {!o.enabled && <Alert tone="info">The integration is switched off on this server (GOOGLE_WORKSPACE_ENABLED).</Alert>}
      {!o.credentialsConfigured && <Alert tone="error">The service account key is not configured on the server (GOOGLE_SERVICE_ACCOUNT_KEY_BASE64). See docs/google-workspace/SETUP.md.</Alert>}
      {!o.realDataApproved && <Alert tone="error">Real student data is blocked on this production server until ROF&apos;s data-protection review is recorded (GOOGLE_WORKSPACE_DATA_PROTECTION_APPROVED). Use a test server with dummy data.</Alert>}
      {o.totals.lastFailedSync && (
        <Alert tone="error">Last failed synchronisation ({formatDateTime(o.totals.lastFailedSync.startedAt)}): {sentence(o.totals.lastFailedSync.error) || "unknown error"}. It is retried automatically.</Alert>
      )}
    </>
  );
}

function Metrics({ o }: { o: GwsOverview }) {
  const t = o.totals;
  const approvals = (t.pendingMarkRequests ?? 0) + (t.pendingStudentRequests ?? 0);
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <MetricCard label="Spreadsheets" value={t.spreadsheets} subtext={`${t.rowsSynchronised} rows synchronised · ${t.collaborators} collaborators`} />
      <MetricCard label="Synchronisation" value={t.spreadsheetsAwaitingSync ?? 0} subtext={`awaiting sync · last success ${t.lastSuccessfulSync ? formatDateTime(t.lastSuccessfulSync) : "never"} · last reconciliation ${t.lastReconciliation ? formatDateTime(t.lastReconciliation) : "never"}`} />
      <MetricCard label="Needs attention" value={(t.openConflicts ?? 0) + (t.failedChanges ?? 0)} subtext={`${t.openConflicts ?? 0} conflicts · ${t.failedChanges ?? 0} failed · ${t.refusedChanges ?? 0} refused or undone`} />
      <MetricCard label="Papers in Drive" value={t.papersCopied ?? 0} subtext={`${t.papersAwaitingCopy ?? 0} waiting · ${t.papersFailed ?? 0} failed · ${t.papersSkipped ?? 0} not copied`} />
      <MetricCard label="Awaiting approval" value={approvals} subtext={`${t.pendingMarkRequests ?? 0} mark changes (Head Coach / Administrator) · ${t.pendingStudentRequests ?? 0} student requests (Administrator)`} />
      <MetricCard label="Changes saved" value={t.appliedChanges ?? 0} subtext={`${t.proposedChanges ?? 0} sent for approval · ${t.campSelectionsRecorded} camp selections recorded`} />
    </div>
  );
}

// ── Connection ─────────────────────────────────────────────────────────────────────────────────────────────────────

function ConnectionPanel({ o, setNotice }: { o: GwsOverview; setNotice: (n: { tone: "success" | "error"; text: string } | null) => void }) {
  const id = useId();
  const qc = useQueryClient();
  const c = o.connection;
  const [drive, setDrive] = useState(c?.sharedDriveId ?? "");
  const [root, setRoot] = useState(c?.rootFolderName ?? "ROF LMS");
  const [template, setTemplate] = useState(c?.folderTemplate ?? "{year} Olympiad/{programme}/{round}");
  const [papers, setPapers] = useState(c?.papersFolderName ?? "Student Papers");
  const [problem, setProblem] = useState<string | null>(null);
  const [disconnecting, setDisconnecting] = useState(false);
  const [revoke, setRevoke] = useState(false);
  const done = (v: GwsOverview, text: string) => { qc.setQueryData(OV, v); qc.invalidateQueries({ queryKey: SHEETS }); setNotice({ tone: "success", text }); };
  const connect = useMutation({
    mutationFn: () => gw.connect({ sharedDriveId: drive.trim(), rootFolderName: root.trim() || undefined, folderTemplate: template.trim() || undefined, papersFolderName: papers.trim() || undefined }),
    onSuccess: (v) => done(v, `Connected to the Shared Drive "${v.connection?.sharedDriveName}".`),
    onError: (e) => setProblem(errorMessage(e)),
  });
  const reconcile = useMutation({ mutationFn: gw.reconcileAll, onSuccess: () => setNotice({ tone: "success", text: "Reconciliation of every spreadsheet started. The totals update as it runs." }), onError: (e) => setNotice({ tone: "error", text: errorMessage(e) }) });
  function submit(e: FormEvent) {
    e.preventDefault();
    const p = connectProblems({ sharedDriveId: drive, folderTemplate: template });
    setProblem(p);
    if (!p) connect.mutate();
  }
  return (
    <Card className="p-4 sm:p-6">
      {c && (
        <dl className="mb-4 grid grid-cols-1 gap-2 text-sm sm:grid-cols-2">
          <Info k="Status" v={c.status === "CONNECTED" ? "Connected" : `Disconnected ${c.disconnectedAt ? formatDateTime(c.disconnectedAt) : ""}`} />
          <Info k="Shared Drive" v={c.sharedDriveName} />
          <Info k="Root folder" v={<a className="inline-flex items-center gap-1 text-indigo-700 underline" href={c.rootFolderUrl} target="_blank" rel="noreferrer">{c.rootFolderName} <ExternalLink className="h-3 w-3" /></a>} />
          <Info k="The LMS acts as" v={<span className="break-all">{c.serviceAccountEmail}</span>} />
          <Info k="Last change check" v={c.lastChangesCheckAt ? formatDateTime(c.lastChangesCheckAt) : "—"} />
          <Info k="Last reconciliation" v={c.lastReconciledAt ? formatDateTime(c.lastReconciledAt) : "—"} />
        </dl>
      )}
      <form onSubmit={submit} noValidate className="space-y-3" data-testid="gws-connect-form">
        {problem && <Alert tone="error">{problem}</Alert>}
        <p className="text-sm text-gray-700">The service account must be a <strong>Content manager</strong> of the Shared Drive before you connect it.</p>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div><label htmlFor={`${id}-d`} className={label}>Shared Drive id</label><input id={`${id}-d`} className={field} value={drive} onChange={(e) => setDrive(e.target.value)} data-testid="gws-drive-id" /></div>
          <div><label htmlFor={`${id}-r`} className={label}>Root folder</label><input id={`${id}-r`} className={field} value={root} onChange={(e) => setRoot(e.target.value)} /></div>
          <div><label htmlFor={`${id}-t`} className={label}>Folder template ({"{year}"}, {"{programme}"}, {"{round}"}, {"{test}"})</label><input id={`${id}-t`} className={field} value={template} onChange={(e) => setTemplate(e.target.value)} /></div>
          <div><label htmlFor={`${id}-p`} className={label}>Papers folder</label><input id={`${id}-p`} className={field} value={papers} onChange={(e) => setPapers(e.target.value)} /></div>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="submit" className={btnPrimary} disabled={connect.isPending} data-testid="gws-connect">{connect.isPending ? "Connecting…" : c?.status === "CONNECTED" ? "Save and reconnect" : "Connect"}</button>
          {c?.status === "CONNECTED" && <button type="button" className={btnSecondary} disabled={reconcile.isPending} onClick={() => reconcile.mutate()}><RefreshCw className="mr-1 inline h-4 w-4" />Reconcile all now</button>}
          {c?.status === "CONNECTED" && <button type="button" className={btnDanger} onClick={() => setDisconnecting(true)} data-testid="gws-disconnect">Disconnect</button>}
        </div>
      </form>
      {disconnecting && (
        <ConfirmDialog
          title="Disconnect Google Workspace?"
          confirmLabel="Disconnect"
          tone="danger"
          body="Synchronisation and paper copying stop. Nothing in Google Drive is deleted; connecting the same Shared Drive again resumes."
          onClose={() => setDisconnecting(false)}
          onConfirm={async () => { const v = await gw.disconnect(revoke); done(v, revoke ? "Disconnected; every collaborator's access was removed." : "Disconnected. Nothing in Drive was deleted."); setDisconnecting(false); }}
        >
          <label className="mt-2 flex items-center gap-2 text-sm"><input type="checkbox" checked={revoke} onChange={(e) => setRevoke(e.target.checked)} /> Also remove every collaborator&apos;s access</label>
        </ConfirmDialog>
      )}
    </Card>
  );
}

function Info({ k, v }: { k: string; v: ReactNode }) {
  return <div><dt className="text-xs font-semibold uppercase tracking-wide text-gray-500">{k}</dt><dd className="text-gray-900">{v}</dd></div>;
}

// ── Spreadsheets ───────────────────────────────────────────────────────────────────────────────────────────────────

function SheetsPanel({ setNotice }: { setNotice: (n: { tone: "success" | "error"; text: string } | null) => void }) {
  const [open, setOpen] = useState<string | null>(null);
  const sheets = useQuery({
    queryKey: SHEETS, queryFn: () => gw.sheets(),
    refetchInterval: (q) => ((q.state.data ?? []).some((s) => s.status === "GENERATING") ? 3_000 : 30_000),
  });
  const { pageRows, pager } = usePagedRows(sheets.data ?? []);
  return (
    <div className="space-y-4">
      <NewSheet setNotice={setNotice} onCreated={(id) => setOpen(id)} />
      {sheets.isPending ? <LoadingBlock /> : sheets.isError ? <ErrorState error={sheets.error} title="Couldn't load the spreadsheets" onRetry={() => sheets.refetch()} /> : sheets.data.length === 0 ? (
        <Alert tone="info">No spreadsheet yet. Create one above.</Alert>
      ) : (
        <ul className="space-y-3" data-testid="gws-sheets">
          {pageRows.map((s) => (
            <li key={s.id}>
              <Card className="p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-semibold text-gray-900 break-words">{s.title}</p>
                    <p className="text-xs text-gray-600">{s.programme.name} · {s.round} · {s.year} · {s.test.title} · {s.questions} questions · {s.rows} rows · {s.collaborators} collaborators</p>
                    <p className="text-xs text-gray-600">Last synchronised {s.lastSyncedAt ? formatDateTime(s.lastSyncedAt) : "never"}</p>
                    {s.lastError && <p className="mt-1 text-xs text-red-700 break-words">{s.lastError}</p>}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${toneClass[SHEET_STATUS[s.status].tone]}`}>{SHEET_STATUS[s.status].label}</span>
                    {s.spreadsheetUrl && <a href={s.spreadsheetUrl} target="_blank" rel="noreferrer" className={btnSecondary}><ExternalLink className="mr-1 inline h-4 w-4" />Open</a>}
                    <button type="button" className={btnSecondary} onClick={() => setOpen(open === s.id ? null : s.id)} aria-expanded={open === s.id} data-testid={`gws-sheet-${s.id}`}>{open === s.id ? "Close" : "Manage"}</button>
                  </div>
                </div>
                {open === s.id && <SheetDetail sheet={s} setNotice={setNotice} />}
              </Card>
            </li>
          ))}
        </ul>
      )}
      {sheets.data && <Pagination {...pager} />}
    </div>
  );
}

function NewSheet({ setNotice, onCreated }: { setNotice: (n: { tone: "success" | "error"; text: string } | null) => void; onCreated: (id: string) => void }) {
  const id = useId();
  const qc = useQueryClient();
  const [show, setShow] = useState(false);
  const tests = useQuery({ queryKey: ["admin", "google-workspace", "tests"], queryFn: () => gw.tests(), enabled: show });
  const [testId, setTestId] = useState("");
  const [year, setYear] = useState(String(new Date().getFullYear()));
  const [round, setRound] = useState("");
  const [title, setTitle] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const create = useMutation({
    mutationFn: () => gw.createSheet({ testId, year: Number(year), roundLabel: round.trim(), ...(title.trim() && { title: title.trim() }) }),
    onSuccess: (s) => { qc.invalidateQueries({ queryKey: SHEETS }); qc.invalidateQueries({ queryKey: OV }); setShow(false); setRound(""); setTitle(""); onCreated(s.id); setNotice({ tone: "success", text: `"${s.title}" is being generated. It becomes Active when ready.` }); },
    onError: (e) => setProblem(errorMessage(e)),
  });
  if (!show) return <button type="button" className={btnPrimary} onClick={() => setShow(true)} data-testid="gws-new-sheet">New spreadsheet</button>;
  return (
    <Card className="p-4">
      <form noValidate className="space-y-3" onSubmit={(e) => { e.preventDefault(); const p = newSheetProblems({ testId, year, round }); setProblem(p); if (!p) create.mutate(); }} data-testid="gws-new-sheet-form">
        {problem && <Alert tone="error">{problem}</Alert>}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label htmlFor={`${id}-t`} className={label}>Examination (published, with its questions)</label>
            <select id={`${id}-t`} className={field} value={testId} onChange={(e) => setTestId(e.target.value)} data-testid="gws-test">
              <option value="">{tests.isPending ? "Loading…" : "Choose an examination"}</option>
              {(tests.data ?? []).map((t) => <option key={t.id} value={t.id}>{t.programme.name} — {t.title} ({t.questions} questions, {t.submissions} submitted)</option>)}
            </select>
          </div>
          <div><label htmlFor={`${id}-y`} className={label}>Year</label><input id={`${id}-y`} inputMode="numeric" className={field} value={year} onChange={(e) => setYear(e.target.value)} /></div>
          <div><label htmlFor={`${id}-r`} className={label}>Examination round</label><input id={`${id}-r`} className={field} placeholder="Round 3" value={round} onChange={(e) => setRound(e.target.value)} data-testid="gws-round" /></div>
          <div className="sm:col-span-2"><label htmlFor={`${id}-n`} className={label}>Title (optional)</label><input id={`${id}-n`} className={field} value={title} onChange={(e) => setTitle(e.target.value)} /></div>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="submit" className={btnPrimary} disabled={create.isPending} data-testid="gws-create">{create.isPending ? "Creating…" : "Create and generate"}</button>
          <button type="button" className={btnSecondary} onClick={() => setShow(false)}>Cancel</button>
        </div>
      </form>
    </Card>
  );
}

function SheetDetail({ sheet, setNotice }: { sheet: GwsSheet; setNotice: (n: { tone: "success" | "error"; text: string } | null) => void }) {
  const qc = useQueryClient();
  const refresh = () => { qc.invalidateQueries({ queryKey: SHEETS }); qc.invalidateQueries({ queryKey: OV }); qc.invalidateQueries({ queryKey: ["admin", "google-workspace", "sheet", sheet.id] }); };
  const act = <T,>(fn: () => Promise<T>, text: (v: T) => string) => ({
    mutationFn: fn, onSuccess: (v: T) => { refresh(); setNotice({ tone: "success", text: text(v) }); }, onError: (e: unknown) => setNotice({ tone: "error", text: errorMessage(e) }),
  });
  const sync = useMutation(act(() => gw.syncNow(sheet.id), (r) => `Synchronised: ${r.applied} saved, ${r.proposed} sent for approval, ${r.rejected} refused, ${r.conflicts} conflicts, ${r.lmsUpdates} LMS updates written.`));
  const regen = useMutation(act(() => gw.regenerate(sheet.id), () => "Regenerating: edits not yet synchronised are read first."));
  const pause = useMutation(act(() => gw.setStatus(sheet.id, sheet.status === "PAUSED" ? "ACTIVE" : "PAUSED"), (s) => (s.status === "PAUSED" ? "Synchronisation paused." : "Synchronisation resumed.")));
  const active = sheet.status === "ACTIVE";
  return (
    <div className="mt-4 space-y-5 border-t border-gray-100 pt-4">
      <div className="flex flex-wrap gap-2">
        <button type="button" className={btnPrimary} disabled={!active || sync.isPending} onClick={() => sync.mutate()} data-testid="gws-sync-now">{sync.isPending ? "Synchronising…" : "Sync now"}</button>
        <button type="button" className={btnSecondary} disabled={regen.isPending || sheet.status === "GENERATING" || sheet.status === "DISCONNECTED"} onClick={() => regen.mutate()}>Regenerate</button>
        {(sheet.status === "ACTIVE" || sheet.status === "PAUSED") && <button type="button" className={btnSecondary} disabled={pause.isPending} onClick={() => pause.mutate()}>{sheet.status === "PAUSED" ? "Resume" : "Pause"}</button>}
        {sheet.roundFolderUrl && <a className={btnSecondary} href={sheet.roundFolderUrl} target="_blank" rel="noreferrer"><FolderOpen className="mr-1 inline h-4 w-4" />Round folder</a>}
        {sheet.papersFolderUrl && <a className={btnSecondary} href={sheet.papersFolderUrl} target="_blank" rel="noreferrer"><FolderOpen className="mr-1 inline h-4 w-4" />Papers folder</a>}
      </div>
      <Columns sheet={sheet} onSaved={refresh} setNotice={setNotice} />
      <Collaborators sheet={sheet} setNotice={setNotice} onChanged={refresh} />
      <Papers sheet={sheet} setNotice={setNotice} />
      <Runs sheetId={sheet.id} />
    </div>
  );
}

function Section({ title, children, hint }: { title: string; children: ReactNode; hint?: string }) {
  return (
    <section>
      <h3 className="text-sm font-semibold text-gray-900">{title}</h3>
      {hint && <p className="mb-2 text-xs text-gray-600">{hint}</p>}
      {children}
    </section>
  );
}

function Columns({ sheet, onSaved, setNotice }: { sheet: GwsSheet; onSaved: () => void; setNotice: (n: { tone: "success" | "error"; text: string } | null) => void }) {
  const m = useMutation({
    mutationFn: (g: Partial<Record<ColumnGroup, boolean>>) => gw.setColumns(sheet.id, g),
    onSuccess: () => { onSaved(); setNotice({ tone: "success", text: "Editable columns saved; the spreadsheet's protection was updated." }); },
    onError: (e) => setNotice({ tone: "error", text: errorMessage(e) }),
  });
  return (
    <Section title="Editable columns" hint="Switched-off groups are protected in the spreadsheet and any edit to them is undone. Protected columns (ids, totals, paper link, dates) are never editable.">
      <ul className="space-y-2">
        {GROUPS.map((g) => (
          <li key={g}>
            <label className="flex items-start gap-2 text-sm">
              <input type="checkbox" className="mt-1" checked={sheet.editableGroups[g]} disabled={m.isPending} onChange={(e) => m.mutate({ [g]: e.target.checked })} data-testid={`gws-group-${g}`} />
              <span><span className="font-semibold text-gray-900">{GROUP_LABEL[g].label}</span> <span className="text-gray-600">— {GROUP_LABEL[g].effect}</span></span>
            </label>
          </li>
        ))}
      </ul>
    </Section>
  );
}

function Collaborators({ sheet, setNotice, onChanged }: { sheet: GwsSheet; setNotice: (n: { tone: "success" | "error"; text: string } | null) => void; onChanged: () => void }) {
  const id = useId();
  const qc = useQueryClient();
  const key = ["admin", "google-workspace", "collaborators", sheet.id];
  const list = useQuery({ queryKey: key, queryFn: () => gw.collaborators(sheet.id), enabled: sheet.status === "ACTIVE" || sheet.status === "PAUSED" });
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<CollaboratorRole>("EDITOR");
  const [groups, setGroups] = useState<ColumnGroup[]>(["CAMP", "REMARKS"]);
  const [problem, setProblem] = useState<string | null>(null);
  const [removing, setRemoving] = useState<{ id: string; email: string } | null>(null);
  const done = (text: string) => { qc.invalidateQueries({ queryKey: key }); onChanged(); setNotice({ tone: "success", text }); };
  const add = useMutation({
    mutationFn: () => gw.addCollaborator(sheet.id, { email: email.trim(), role, groups: role === "EDITOR" ? groups : [] }),
    onSuccess: (c) => { setEmail(""); done(`${c.email} can now ${c.role === "EDITOR" ? "edit" : c.role === "COMMENTER" ? "comment on" : "view"} this spreadsheet and view its papers folder.`); },
    onError: (e) => setProblem(errorMessage(e)),
  });
  const change = useMutation({
    mutationFn: (v: { cid: string; groups: ColumnGroup[] }) => gw.updateCollaborator(sheet.id, v.cid, { groups: v.groups }),
    onSuccess: () => done("Column groups saved."), onError: (e) => setNotice({ tone: "error", text: errorMessage(e) }),
  });
  if (!(sheet.status === "ACTIVE" || sheet.status === "PAUSED")) return <Section title="Collaborators"><p className="text-sm text-gray-600">Collaborators can be added once the spreadsheet is active.</p></Section>;
  const toggle = (arr: ColumnGroup[], g: ColumnGroup) => (arr.includes(g) ? arr.filter((x) => x !== g) : [...arr, g]);
  return (
    <Section title="Collaborators" hint="Each person gets restricted access to this spreadsheet (never “anyone with the link”) and Viewer on its papers folder. They need a Google account, not an LMS account.">
      {list.isPending ? <LoadingBlock /> : list.isError ? <ErrorState error={list.error} title="Couldn't load the collaborators" onRetry={() => list.refetch()} /> : (
        <ul className="mb-3 divide-y divide-gray-100">
          {list.data.filter((c) => c.status === "ACTIVE").map((c) => (
            <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
              <span className="min-w-0 break-all"><span className="font-semibold text-gray-900">{c.email}</span> <span className="text-gray-600">· {c.role.toLowerCase()}</span>
                {c.lastError && <span className="block text-xs text-red-700">{c.lastError}</span>}</span>
              <span className="flex flex-wrap items-center gap-2">
                {c.role === "EDITOR" && GROUPS.map((g) => (
                  <label key={g} className="flex items-center gap-1 text-xs"><input type="checkbox" checked={c.groups.includes(g)} disabled={change.isPending} onChange={() => change.mutate({ cid: c.id, groups: toggle(c.groups, g) })} />{GROUP_LABEL[g].label}</label>
                ))}
                <button type="button" className="text-xs font-semibold text-red-700 hover:underline" onClick={() => setRemoving({ id: c.id, email: c.email })}>Remove</button>
              </span>
            </li>
          ))}
          {list.data.filter((c) => c.status === "ACTIVE").length === 0 && <li className="py-2 text-sm text-gray-600">Nobody yet.</li>}
        </ul>
      )}
      <form noValidate className="space-y-2" onSubmit={(e) => { e.preventDefault(); const p = collaboratorProblems({ email, role, groups }); setProblem(p); if (!p) add.mutate(); }} data-testid="gws-add-collaborator">
        {problem && <Alert tone="error">{problem}</Alert>}
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          <div className="sm:col-span-2"><label htmlFor={`${id}-e`} className={label}>Google account e-mail</label><input id={`${id}-e`} type="email" className={field} value={email} onChange={(e) => setEmail(e.target.value)} data-testid="gws-collab-email" /></div>
          <div><label htmlFor={`${id}-r`} className={label}>Access</label>
            <select id={`${id}-r`} className={field} value={role} onChange={(e) => setRole(e.target.value as CollaboratorRole)}><option value="VIEWER">Viewer</option><option value="COMMENTER">Commenter</option><option value="EDITOR">Editor</option></select>
          </div>
        </div>
        {role === "EDITOR" && (
          <fieldset className="flex flex-wrap gap-3 text-sm"><legend className={label}>May edit</legend>
            {GROUPS.map((g) => <label key={g} className="flex items-center gap-1"><input type="checkbox" checked={groups.includes(g)} onChange={() => setGroups(toggle(groups, g))} />{GROUP_LABEL[g].label}</label>)}
          </fieldset>
        )}
        <button type="submit" className={btnPrimary} disabled={add.isPending}>{add.isPending ? "Sharing…" : "Add collaborator"}</button>
      </form>
      {removing && (
        <ConfirmDialog
          title={`Remove ${removing.email}?`} confirmLabel="Remove access" tone="danger"
          body="Their access to this spreadsheet and its papers folder is removed in Google Drive."
          onClose={() => setRemoving(null)}
          onConfirm={async () => { await gw.removeCollaborator(sheet.id, removing.id); setRemoving(null); done(`${removing.email} no longer has access.`); }}
        />
      )}
    </Section>
  );
}

function Papers({ sheet, setNotice }: { sheet: GwsSheet; setNotice: (n: { tone: "success" | "error"; text: string } | null) => void }) {
  const qc = useQueryClient();
  const key = ["admin", "google-workspace", "papers", sheet.id];
  const list = useQuery({ queryKey: key, queryFn: () => gw.papers(sheet.id), enabled: sheet.status !== "GENERATING", refetchInterval: 15_000 });
  const after = (text: string) => { qc.invalidateQueries({ queryKey: key }); qc.invalidateQueries({ queryKey: OV }); setNotice({ tone: "success", text }); };
  const fail = (e: unknown) => setNotice({ tone: "error", text: errorMessage(e) });
  const backfill = useMutation({ mutationFn: () => gw.backfillPapers(sheet.id), onSuccess: (r) => after(`${r.added} paper(s) found; copying runs in the background.`), onError: fail });
  const reconcile = useMutation({ mutationFn: () => gw.reconcilePapers(sheet.id), onSuccess: (r) => after(`Checked ${r.checked} copies: ${r.missing} missing were copied again; ${r.linksUpdated} links updated.`), onError: fail });
  const retry = useMutation({ mutationFn: (id: string) => gw.retryPaper(id), onSuccess: () => after("Retrying that paper."), onError: fail });
  const counts = list.data?.counts ?? {};
  const problems = useMemo(() => (list.data?.copies ?? []).filter((c) => c.status === "FAILED" || c.status === "SKIPPED"), [list.data]);
  return (
    <Section title="Papers in Drive" hint="Working copies (one PDF per paper version, named by its public code). The originals stay in the LMS, untouched.">
      <p className="mb-2 text-sm text-gray-700">
        {(["COPIED", "PENDING", "COPYING", "FAILED", "SKIPPED", "SUPERSEDED"] as const).map((s) => `${PAPER_STATUS[s]}: ${counts[s] ?? 0}`).join(" · ")}
      </p>
      <div className="mb-2 flex flex-wrap gap-2">
        <button type="button" className={btnSecondary} disabled={sheet.status !== "ACTIVE" || backfill.isPending} onClick={() => backfill.mutate()} data-testid="gws-backfill">Copy papers</button>
        <button type="button" className={btnSecondary} disabled={sheet.status !== "ACTIVE" || reconcile.isPending} onClick={() => reconcile.mutate()}>Check links</button>
      </div>
      {problems.length > 0 && (
        <ul className="divide-y divide-gray-100 text-sm">
          {problems.map((c) => (
            <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <span className="min-w-0 break-words"><span className="font-semibold">{c.paperCode} v{c.version}</span> — {PAPER_STATUS[c.status]}: {c.lastError}</span>
              <button type="button" className={btnSecondary} disabled={retry.isPending} onClick={() => retry.mutate(c.id)}>Retry</button>
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}

function Runs({ sheetId }: { sheetId: string }) {
  const runs = useQuery({ queryKey: ["admin", "google-workspace", "runs", sheetId], queryFn: () => gw.runs({ sheetId, limit: 10 }), refetchInterval: 30_000 });
  return (
    <Section title="Recent synchronisations">
      {runs.isPending ? <LoadingBlock /> : runs.isError ? <ErrorState error={runs.error} title="Couldn't load the runs" onRetry={() => runs.refetch()} /> : runs.data.length === 0 ? <p className="text-sm text-gray-600">None yet.</p> : (
        <ul className="divide-y divide-gray-100 text-sm">
          {runs.data.map((r) => (
            <li key={r.id} className="py-2">
              <span className="font-semibold">{formatDateTime(r.startedAt)}</span> · {r.trigger.toLowerCase()} · <span className={r.status === "FAILED" ? "text-red-700" : r.status === "PARTIAL" ? "text-amber-700" : "text-emerald-700"}>{r.status.toLowerCase()}</span>
              <span className="block text-xs text-gray-600">{r.rowsRead} rows read · {r.applied} saved · {r.proposed} for approval · {r.rejected} refused · {r.conflicts} conflicts · {r.failed} failed · {r.lmsUpdates} LMS updates{r.error ? ` — ${r.error}` : ""}</span>
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}

// ── Changes and conflicts ──────────────────────────────────────────────────────────────────────────────────────────

function ChangesPanel({ setNotice }: { setNotice: (n: { tone: "success" | "error"; text: string } | null) => void }) {
  const qc = useQueryClient();
  const [outcome, setOutcome] = useState<SyncOutcome | "ALL">("CONFLICT");
  const [page, setPage] = useState(1);
  const key = ["admin", "google-workspace", "changes", outcome, page];
  const q = useQuery({ queryKey: key, queryFn: () => gw.changes({ outcome: outcome === "ALL" ? undefined : outcome, page, limit: LIST_PAGE_SIZE }) });
  const resolve = useMutation({
    mutationFn: (v: { id: string; action: "KEEP_LMS" | "APPLY_SHEET" }) => gw.resolve(v.id, v.action),
    onSuccess: (_r, v) => { qc.invalidateQueries({ queryKey: ["admin", "google-workspace", "changes"] }); qc.invalidateQueries({ queryKey: OV }); setNotice({ tone: "success", text: v.action === "KEEP_LMS" ? "Closed: the LMS value stays." : "The spreadsheet value was saved in the LMS; the spreadsheet shows it at its next synchronisation." }); },
    onError: (e) => setNotice({ tone: "error", text: errorMessage(e) }),
  });
  const options: Array<{ label: string; value: SyncOutcome | "ALL" }> = [
    { label: "Conflicts", value: "CONFLICT" }, { label: "Failed", value: "FAILED" }, { label: "Awaiting approval", value: "PROPOSED" },
    { label: "Refused", value: "REJECTED" }, { label: "Undone", value: "REVERTED" }, { label: "Saved", value: "APPLIED" }, { label: "All", value: "ALL" },
  ];
  return (
    <div className="space-y-3">
      <FilterPills label="Outcome" value={outcome} onChange={(v) => { setOutcome(v); setPage(1); }} options={options} />
      {q.isPending ? <LoadingBlock /> : q.isError ? <ErrorState error={q.error} title="Couldn't load the changes" onRetry={() => q.refetch()} /> : q.data.data.length === 0 ? (
        <Alert tone="info">Nothing here.</Alert>
      ) : (
        <ul className="space-y-2" data-testid="gws-changes">
          {q.data.data.map((c) => (
            <li key={c.id}>
              <Card className="p-3 text-sm">
                <p className="font-semibold text-gray-900 break-words">{changeSubject(c)}{c.paperCode ? ` · ${c.paperCode}` : ""} · {columnName(c.column)} · <span className={c.outcome === "CONFLICT" || c.outcome === "FAILED" ? "text-red-700" : "text-gray-700"}>{OUTCOME_LABEL[c.outcome]}</span></p>
                <p className="text-xs text-gray-700 break-words">Spreadsheet: “{c.sheetValue || "—"}” · LMS: “{c.lmsValue || "—"}” · before: “{c.baselineValue || "—"}”</p>
                {c.message && <p className="text-xs text-gray-700 break-words">{c.message}</p>}
                <p className="text-xs text-gray-500">{formatDateTime(c.createdAt)} · {c.editor}{c.resolution ? ` · ${c.resolution}` : ""}</p>
                {(c.outcome === "CONFLICT" || c.outcome === "FAILED") && (
                  <div className="mt-2 flex flex-wrap gap-2">
                    <button type="button" className={btnSecondary} disabled={resolve.isPending} onClick={() => resolve.mutate({ id: c.id, action: "KEEP_LMS" })}>Keep the LMS value</button>
                    {(c.group === "CAMP" || c.group === "REMARKS") && <button type="button" className={btnPrimary} disabled={resolve.isPending} onClick={() => resolve.mutate({ id: c.id, action: "APPLY_SHEET" })}>Apply the spreadsheet value</button>}
                  </div>
                )}
              </Card>
            </li>
          ))}
        </ul>
      )}
      {q.data && q.data.meta.totalPages > 1 && (
        <div className="flex items-center gap-2 text-sm">
          <button type="button" className={btnSecondary} disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button>
          <span>Page {page} of {q.data.meta.totalPages}</span>
          <button type="button" className={btnSecondary} disabled={page >= q.data.meta.totalPages} onClick={() => setPage(page + 1)}>Next</button>
        </div>
      )}
    </div>
  );
}
