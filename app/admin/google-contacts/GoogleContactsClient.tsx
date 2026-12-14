"use client";

/**
 * Google Contacts sync (owner 2026-12-14), PR 1: connect the owner's Google Workspace account and run a DRY RUN that
 * shows what would be saved in Google Contacts ("<School> HT|T <Full name>"). Nothing is written to Google here.
 * Super Administrators only (googleContacts.manage); the Google authorisation never reaches the website.
 */
import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { Download, Link2, Play, Unlink } from "lucide-react";
import { useSession } from "@/lib/auth/session";
import { errorMessage, isApiError } from "@/lib/api/errors";
import { saveFile } from "@/lib/api/client";
import { googleContactsApi, type ProposalAction } from "@/lib/api/google-contacts";
import { ACTION_LABEL, ACTION_TONE, REASON_TEXT, SOURCE_LABEL, callbackMessage, reportTiles } from "@/lib/google-contacts/rules";
import { formatDateTime } from "@/lib/format";
import { useConnectGoogle, useDisconnectGoogle, useGoogleContactsProposals, useGoogleContactsRun, useGoogleContactsStatus, useStartDryRun } from "@/lib/queries/google-contacts";
import { Card, ConfirmDialog, MetricCard, Notice, btnPrimary, btnSecondary } from "@/app/admin/components/adminUi";
import { FilterPills, PageFrame } from "@/app/components/ui/PageFrame";
import Pagination from "@/app/components/ui/Pagination";
import { Alert, EmptyState, ErrorState, LoadingBlock } from "@/app/components/ui/feedback";

const FILTERS: { value: "" | ProposalAction; label: string }[] = [
  { value: "", label: "All" }, { value: "CREATE", label: ACTION_LABEL.CREATE }, { value: "RENAME", label: ACTION_LABEL.RENAME },
  { value: "REVIEW", label: ACTION_LABEL.REVIEW }, { value: "NONE", label: ACTION_LABEL.NONE }, { value: "SKIP", label: ACTION_LABEL.SKIP },
];

export default function GoogleContactsClient() {
  const { can } = useSession();
  const params = useSearchParams();
  const status = useGoogleContactsStatus();
  const connect = useConnectGoogle();
  const disconnect = useDisconnectGoogle();
  const start = useStartDryRun();
  const [confirmDisconnect, setConfirmDisconnect] = useState(false);
  const [msg, setMsg] = useState(() => callbackMessage(params));
  const [startedRun, setStartedRun] = useState<string | null>(null);

  if (!can("googleContacts.manage")) {
    return <PageFrame title="Google Contacts"><EmptyState title="Super Administrators only" description="Only a Super Administrator can connect the Google account and see the school contacts." /></PageFrame>;
  }
  if (status.isPending) return <PageFrame title="Google Contacts"><LoadingBlock /></PageFrame>;
  if (status.isError) {
    const off = isApiError(status.error) && status.error.code === "FEATURE_DISABLED";
    return (
      <PageFrame title="Google Contacts">
        {off ? <EmptyState title="Switched off" description="The Google Contacts sync is switched off on the server (GOOGLE_CONTACTS_ENABLED)." /> : <ErrorState error={status.error} onRetry={() => status.refetch()} />}
      </PageFrame>
    );
  }
  const s = status.data;
  const connected = s.connection.status === "CONNECTED";
  const runId = startedRun ?? s.running?.id ?? s.latestDryRun?.id ?? null;

  return (
    <PageFrame
      title="Google Contacts"
      description="Every registered school's head teacher and teachers as phone contacts in your Google account, named “School HT Name” or “School T Name”. This step only reads: nothing is changed in your contacts."
    >
      <div className="space-y-4">
        {msg && <Notice tone={msg.tone} onClose={() => setMsg(null)}>{msg.text}</Notice>}
        {!s.configured && (
          <Alert tone="info">The server is not set up yet. Missing settings: {s.missingSettings.join(", ")} (see docs/google-contacts/SETUP.md).</Alert>
        )}

        <Card className="space-y-3">
          <h2 className="text-base font-bold text-slate-900">Google account</h2>
          {connected ? (
            <p className="text-sm text-slate-700">
              Connected: <strong>{s.connection.account}</strong>
              <span className="block text-xs text-slate-500">since {s.connection.connectedAt ? formatDateTime(s.connection.connectedAt) : "—"}{s.connection.connectedBy ? ` · by ${s.connection.connectedBy}` : ""}</span>
            </p>
          ) : (
            <p className="text-sm text-slate-700">
              {s.connection.status === "NEEDS_RECONNECT" ? "Google no longer accepts the connection. Connect the account again." : "Not connected."}
              {s.expectedAccount && <span className="block text-xs text-slate-500">Only <strong>{s.expectedAccount}</strong> can be connected. Google will ask you to allow access to your contacts.</span>}
            </p>
          )}
          {s.connection.lastError && !connected && <Alert tone="error">{s.connection.lastError}</Alert>}
          <div className="flex flex-wrap gap-2">
            {!connected && (
              <button type="button" className={btnPrimary} disabled={!s.configured || connect.isPending} onClick={async () => {
                setMsg(null);
                try { window.location.assign((await connect.mutateAsync()).url); } catch (e) { setMsg({ tone: "error", text: errorMessage(e) }); }
              }}><Link2 className="h-4 w-4" aria-hidden="true" /> {connect.isPending ? "Opening Google…" : "Connect Google account"}</button>
            )}
            {connected && <button type="button" className={btnSecondary} onClick={() => setConfirmDisconnect(true)}><Unlink className="h-4 w-4" aria-hidden="true" /> Disconnect</button>}
          </div>
        </Card>

        <Card className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-bold text-slate-900">Dry run</h2>
            <button type="button" className={btnPrimary} disabled={!connected || start.isPending || !!s.running} onClick={async () => {
              setMsg(null);
              try { setStartedRun((await start.mutateAsync()).id); } catch (e) { setMsg({ tone: "error", text: errorMessage(e) }); }
            }}><Play className="h-4 w-4" aria-hidden="true" /> {s.running ? "Running…" : "Run a dry run"}</button>
          </div>
          <p className="text-sm text-slate-600">Reads each school&apos;s latest registration and your Google contacts, and lists what would be created, renamed or left for you to review. It changes nothing.</p>
          {runId ? <RunReport runId={runId} /> : <EmptyState title="No dry run yet" description={connected ? "Run one to see the proposed contacts." : "Connect the Google account first."} />}
        </Card>
      </div>
      {confirmDisconnect && (
        <ConfirmDialog
          title="Disconnect the Google account?"
          body="The LMS stops reading your contacts: its authorisation is revoked at Google and deleted here. Your contacts are not changed."
          confirmLabel="Disconnect"
          onConfirm={() => disconnect.mutateAsync()}
          onClose={() => setConfirmDisconnect(false)}
        />
      )}
    </PageFrame>
  );
}

function RunReport({ runId }: { runId: string }) {
  const run = useGoogleContactsRun(runId);
  const [action, setAction] = useState<"" | ProposalAction>("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [error, setError] = useState<string | null>(null);
  const done = run.data?.status === "SUCCEEDED";
  const q = { action: action || undefined, search: search.trim() || undefined, page };
  const proposals = useGoogleContactsProposals(runId, q, done);

  if (run.isPending) return <LoadingBlock />;
  if (run.isError) return <ErrorState error={run.error} onRetry={() => run.refetch()} />;
  const r = run.data;
  if (r.status === "RUNNING") return <Alert tone="info">The dry run is reading the registrations and your contacts… (started {formatDateTime(r.startedAt)})</Alert>;
  if (r.status === "FAILED") return <Alert tone="error">The dry run stopped: {r.error ?? "unknown problem"}</Alert>;

  return (
    <div className="space-y-4">
      <p className="text-xs text-slate-500">Dry run of {formatDateTime(r.startedAt)}{r.startedBy ? ` by ${r.startedBy}` : ""} · account {r.googleAccountEmail}</p>
      {r.counts && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4" data-testid="google-contacts-report">
          {reportTiles(r.counts).map((t) => <MetricCard key={t.label} label={t.label} value={t.value} subtext={t.hint} />)}
        </div>
      )}
      <div className="flex flex-wrap items-end gap-3">
        <FilterPills label="Show" value={action} onChange={(v) => { setAction(v); setPage(1); }} options={FILTERS} />
        <span className="flex-1" />
        <input className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm sm:w-64" placeholder="Search a name, a school or a number…" aria-label="Search the proposals"
          value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
        <button type="button" className={btnSecondary} onClick={async () => {
          setError(null);
          try { saveFile(await googleContactsApi.proposalsCsv(runId, { action: action || undefined, search: search.trim() || undefined })); } catch (e) { setError(errorMessage(e)); }
        }}><Download className="h-4 w-4" aria-hidden="true" /> Download (CSV)</button>
      </div>
      {error && <Alert tone="error">{error}</Alert>}
      {proposals.isPending ? <LoadingBlock /> : proposals.isError ? <ErrorState error={proposals.error} onRetry={() => proposals.refetch()} /> : !proposals.data.data.length ? (
        <EmptyState title="Nothing here" description={search ? "No proposal matches this search." : undefined} />
      ) : (
        <>
          <ul className={`divide-y divide-slate-100 rounded-lg border border-slate-200 ${proposals.isPlaceholderData ? "opacity-50" : ""}`} aria-busy={proposals.isPlaceholderData} data-testid="google-contacts-proposals">
            {proposals.data.data.map((p) => (
              <li key={p.id} className="flex flex-wrap items-start justify-between gap-3 px-3 py-3 text-sm">
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-slate-900">{p.targetName}</p>
                  <p className="text-xs text-slate-500">{p.phone || "no number"} · {p.sources.map((x) => SOURCE_LABEL[x] ?? x).join(" + ")}</p>
                  {p.googleCurrentName && p.action !== "NONE" && <p className="text-xs text-slate-600">In your contacts now: “{p.googleCurrentName}”</p>}
                  <p className="text-xs text-slate-600">{p.detail ?? REASON_TEXT[p.reason] ?? p.reason}</p>
                </div>
                <span className={`inline-flex shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold ${ACTION_TONE[p.action]}`}>{ACTION_LABEL[p.action]}</span>
              </li>
            ))}
          </ul>
          <Pagination page={page} totalPages={proposals.data.meta.totalPages} total={proposals.data.meta.total} pageSize={proposals.data.meta.limit} onPage={setPage} />
        </>
      )}
    </div>
  );
}
