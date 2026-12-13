"use client";

/**
 * E-mail a group (owner 2026-12-13): to every member or to chosen members, with documents; one e-mail per person through
 * the LMS outbox (nobody sees the others' addresses); never twice (a one-time key per sending). The history shows each
 * e-mail's delivery, and failed deliveries can be sent again.
 */
import { useMemo, useRef, useState } from "react";
import { Mail, Paperclip, RefreshCw, Send, X } from "lucide-react";
import { errorMessage } from "@/lib/api/errors";
import { communicationGroupsApi, type GroupAttachment, type GroupOverview } from "@/lib/api/communication-groups";
import { EMAIL_FILE_ACCEPT, MAX_EMAIL_FILES, deliveryLabel, emailFileProblem, emailProblem, fileSize, newSendKey } from "@/lib/communication-groups/rules";
import { formatDateTime } from "@/lib/format";
import { useGroupEmail, useGroupEmails, useGroupMembers, useRetryGroupEmail, useSendGroupEmail } from "@/lib/queries/communication-groups";
import { ConfirmDialog, Modal, btnPrimary, btnSecondary } from "@/app/admin/components/adminUi";
import { FilterPills } from "@/app/components/ui/PageFrame";
import Pagination from "@/app/components/ui/Pagination";
import { Alert, EmptyState, ErrorState, LoadingBlock } from "@/app/components/ui/feedback";
import { Person, card, dim, field, label, type Msg } from "./shared";

const STATUS: Record<string, { text: string; cls: string }> = {
  PENDING: { text: "Waiting", cls: "bg-slate-100 text-slate-700" }, IN_PROGRESS: { text: "Sending", cls: "bg-blue-50 text-blue-800" },
  COMPLETED: { text: "Sent", cls: "bg-emerald-50 text-emerald-800" }, PARTIAL_FAILURE: { text: "Some failed", cls: "bg-amber-50 text-amber-800" },
  FAILED: { text: "Failed", cls: "bg-rose-50 text-rose-800" }, SENT: { text: "Sent", cls: "bg-emerald-50 text-emerald-800" },
};

export function GroupEmails({ group }: { group: GroupOverview }) {
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState<string | null>(null);
  const [msg, setMsg] = useState<Msg>(null);
  const history = useGroupEmails(group.id, page, group.can.emailHistory);
  return (
    <div className="space-y-4">
      {msg && <Alert tone={msg.tone}>{msg.text}</Alert>}
      {group.can.email ? <Composer group={group} onSent={(text) => { setMsg({ tone: "success", text }); setPage(1); }} /> : (
        <Alert tone="info">{group.archived ? "This group is archived: no e-mail can be sent to it." : "E-mailing this group is reserved for LMS administrators."}</Alert>
      )}
      <section className={`${card} space-y-3`} aria-label="E-mails sent to the group">
        <h2 className="text-base font-bold text-slate-900">E-mails sent to the group</h2>
        {history.isPending ? <LoadingBlock /> : history.isError ? <ErrorState error={history.error} onRetry={() => history.refetch()} /> : !history.data.data.length ? <EmptyState title="No e-mail sent yet" /> : (
          <>
            <ul className={`divide-y divide-slate-100 ${dim(history.isPlaceholderData)}`} aria-busy={history.isPlaceholderData}>
              {history.data.data.map((e) => (
                <li key={e.id} className="flex flex-wrap items-start justify-between gap-3 py-3">
                  <div className="min-w-0 flex-1">
                    <button type="button" className="text-left font-semibold text-brand hover:underline" onClick={() => setOpen(e.id)}>{e.subject}</button>
                    <p className="truncate text-sm text-slate-600">{e.preview}</p>
                    <p className="text-xs text-slate-500">{formatDateTime(e.createdAt)} · by {e.sentBy.displayName} · {e.toAll ? "every member" : "chosen members"} ({e.recipientCount}){e.attachments ? ` · ${e.attachments} document${e.attachments === 1 ? "" : "s"}` : ""}</p>
                  </div>
                  <div className="text-right text-xs">
                    <span className={`inline-flex rounded-full px-2 py-0.5 font-semibold ${STATUS[e.status]?.cls}`}>{STATUS[e.status]?.text ?? e.status}</span>
                    <p className="mt-1 text-slate-500">{e.sent} sent{e.failed ? ` · ${e.failed} failed` : ""}{e.waiting ? ` · ${e.waiting} waiting` : ""}</p>
                  </div>
                </li>
              ))}
            </ul>
            <Pagination page={page} totalPages={history.data.meta.totalPages} total={history.data.meta.total} pageSize={history.data.meta.limit} onPage={setPage} />
          </>
        )}
      </section>
      {open && <EmailDetail group={group} emailId={open} onClose={() => setOpen(null)} />}
    </div>
  );
}

function Composer({ group, onSent }: { group: GroupOverview; onSent: (text: string) => void }) {
  const send = useSendGroupEmail(group.id);
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [toAll, setToAll] = useState(true);
  const [chosen, setChosen] = useState<Map<string, string>>(new Map());
  const [files, setFiles] = useState<GroupAttachment[]>([]);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [search, setSearch] = useState("");
  const [memberPage, setMemberPage] = useState(1);
  // One key per e-mail written: a second click or a retry after a lost answer never sends twice.
  const key = useRef(newSendKey());
  const members = useGroupMembers(group.id, { search: search.trim() || undefined, page: memberPage });
  const input = useRef<HTMLInputElement>(null);
  const recipients = toAll ? group.memberCount : chosen.size;
  const problem = useMemo(() => emailProblem(subject, body, recipients), [subject, body, recipients]);

  async function addFiles(list: FileList | null) {
    setError(null);
    for (const f of Array.from(list ?? [])) {
      if (files.length >= MAX_EMAIL_FILES) { setError(`Attach at most ${MAX_EMAIL_FILES} documents.`); break; }
      const p = emailFileProblem(f);
      if (p) { setError(p); continue; }
      setUploading(true);
      try { const up = await communicationGroupsApi.uploadEmailFile(group.id, f); setFiles((x) => [...x, up]); } catch (e) { setError(errorMessage(e)); }
      finally { setUploading(false); }
    }
    if (input.current) input.current.value = "";
  }

  return (
    <section className={`${card} space-y-3`} aria-label="Send an e-mail">
      <h2 className="flex items-center gap-2 text-base font-bold text-slate-900"><Mail className="h-4 w-4" aria-hidden="true" /> Send an e-mail</h2>
      <FilterPills label="Recipients" value={toAll ? "all" : "chosen"} onChange={(v) => setToAll(v === "all")} options={[
        { value: "all", label: `Every member (${group.memberCount})` }, { value: "chosen", label: chosen.size ? `Chosen members (${chosen.size})` : "Chosen members" },
      ]} />
      {!toAll && (
        <div className="space-y-2">
          <input className={`${field} mt-0`} value={search} onChange={(e) => { setSearch(e.target.value); setMemberPage(1); }} placeholder="Find members by name or username" aria-label="Find members" />
          <ul className={`max-h-48 divide-y divide-slate-100 overflow-auto rounded-lg border border-slate-200 ${dim(members.isPlaceholderData)}`} aria-busy={members.isPlaceholderData} data-testid="email-recipients">
            {members.data?.data.map((m) => (
              <li key={m.id ?? m.displayName} className="px-3 py-2">
                <label className="flex items-center gap-3">
                  <input type="checkbox" className="accent-brand" checked={chosen.has(m.id!)} onChange={(e) => setChosen((c) => { const n = new Map(c); if (e.target.checked) n.set(m.id!, m.displayName); else n.delete(m.id!); return n; })} />
                  <Person person={m} size="xs" />
                </label>
              </li>
            ))}
          </ul>
          {members.data && <Pagination page={memberPage} totalPages={members.data.meta.totalPages} total={members.data.meta.total} pageSize={members.data.meta.limit} onPage={setMemberPage} />}
        </div>
      )}
      <label className={label}>Subject<input className={field} value={subject} maxLength={200} onChange={(e) => setSubject(e.target.value)} /></label>
      <label className={label}>Message<textarea className={`${field} min-h-[140px]`} value={body} maxLength={10_000} onChange={(e) => setBody(e.target.value)} /></label>
      <p className="text-xs text-slate-500">Each member receives their own e-mail in the ROF design, starting with &quot;Hello &lt;first name&gt;&quot;. Nobody sees the other addresses.</p>
      {files.length > 0 && (
        <ul className="flex flex-wrap gap-2">
          {files.map((f) => (
            <li key={f.id} className="inline-flex items-center gap-1 rounded-lg bg-slate-100 py-1 pl-2 pr-1 text-xs">
              <Paperclip className="h-3 w-3" aria-hidden="true" /> {f.name} <span className="text-slate-500">{fileSize(f.size)}</span>
              <button type="button" aria-label={`Remove ${f.name}`} className="rounded p-0.5 hover:bg-slate-200" onClick={() => setFiles((x) => x.filter((y) => y.id !== f.id))}><X className="h-3 w-3" /></button>
            </li>
          ))}
        </ul>
      )}
      {error && <Alert tone="error">{error}</Alert>}
      <div className="flex flex-wrap items-center gap-2">
        <input ref={input} type="file" multiple accept={EMAIL_FILE_ACCEPT} className="hidden" onChange={(e) => addFiles(e.target.files)} />
        <button type="button" className={btnSecondary} disabled={uploading || files.length >= MAX_EMAIL_FILES} onClick={() => input.current?.click()}><Paperclip className="h-4 w-4" aria-hidden="true" /> {uploading ? "Uploading…" : "Attach a document"}</button>
        <span className="flex-1 text-xs text-slate-500">{problem ?? ""}</span>
        <button type="button" className={btnPrimary} disabled={!!problem || uploading || send.isPending} onClick={() => setConfirming(true)}><Send className="h-4 w-4" aria-hidden="true" /> Send</button>
      </div>
      {confirming && (
        <ConfirmDialog
          title={`Send "${subject.trim()}"?`}
          body={`It goes to ${toAll ? `every member of ${group.name}` : `${chosen.size} chosen member${chosen.size === 1 ? "" : "s"}`} with an e-mail address${files.length ? `, with ${files.length} document${files.length === 1 ? "" : "s"}` : ""}. This cannot be undone.`}
          confirmLabel="Send now"
          onConfirm={async () => {
            const r = await send.mutateAsync({ idempotencyKey: key.current, subject, body, recipientUserIds: toAll ? undefined : [...chosen.keys()], attachmentIds: files.map((f) => f.id) });
            key.current = newSendKey();
            setSubject(""); setBody(""); setFiles([]); setChosen(new Map()); setToAll(true);
            onSent(r.alreadyExisted ? "This e-mail was already sent; nothing was sent twice." : `The e-mail is on its way to ${r.recipientCount} member${r.recipientCount === 1 ? "" : "s"}.`);
          }}
          onClose={() => setConfirming(false)}
        />
      )}
    </section>
  );
}

function EmailDetail({ group, emailId, onClose }: { group: GroupOverview; emailId: string; onClose: () => void }) {
  const [status, setStatus] = useState<"" | "SENT" | "FAILED" | "PENDING">("");
  const [page, setPage] = useState(1);
  const detail = useGroupEmail(group.id, emailId, status || undefined, page);
  const retry = useRetryGroupEmail(group.id);
  const [msg, setMsg] = useState<Msg>(null);
  const d = detail.data;
  return (
    <Modal title={d?.subject ?? "E-mail"} onClose={onClose} wide>
      {detail.isPending ? <LoadingBlock /> : detail.isError ? <ErrorState error={detail.error} onRetry={() => detail.refetch()} /> : d && (
        <div className="space-y-4">
          <p className="text-xs text-slate-500">{formatDateTime(d.createdAt)} · by {d.sentBy.displayName} · {d.recipientCount} recipient{d.recipientCount === 1 ? "" : "s"} · {d.sent} sent{d.failed ? ` · ${d.failed} failed` : ""}{d.waiting ? ` · ${d.waiting} waiting` : ""}</p>
          <p className="whitespace-pre-wrap rounded-lg bg-slate-50 p-3 text-sm text-slate-800">{d.body}</p>
          {d.attachments.length > 0 && <p className="text-xs text-slate-600">Documents: {d.attachments.map((a) => `${a.name} (${fileSize(a.size)})`).join(", ")}</p>}
          {msg && <Alert tone={msg.tone}>{msg.text}</Alert>}
          <div className="flex flex-wrap items-center gap-2">
            <FilterPills label="Delivery" value={status} onChange={(v) => { setStatus(v); setPage(1); }} options={[{ value: "", label: "All" }, { value: "SENT", label: "Sent" }, { value: "FAILED", label: "Failed" }, { value: "PENDING", label: "Waiting" }]} />
            <span className="flex-1" />
            {d.failed > 0 && group.can.email && (
              <button type="button" className={btnSecondary} disabled={retry.isPending} onClick={async () => {
                setMsg(null);
                try { const r = await retry.mutateAsync(emailId); setMsg({ tone: "success", text: `${r.retried} failed e-mail${r.retried === 1 ? "" : "s"} queued again.` }); } catch (e) { setMsg({ tone: "error", text: errorMessage(e) }); }
              }}><RefreshCw className="h-4 w-4" aria-hidden="true" /> Send the failed ones again</button>
            )}
          </div>
          <ul className={`max-h-80 divide-y divide-slate-100 overflow-auto rounded-lg border border-slate-200 ${dim(detail.isPlaceholderData)}`} aria-busy={detail.isPlaceholderData} data-testid="email-deliveries">
            {d.deliveries.data.map((x) => {
              const who = deliveryLabel(x);
              return (
                <li key={x.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-sm">
                  <span className="min-w-0"><span className="font-medium">{who.primary}</span>{who.secondary && <span className="text-slate-500"> · {who.secondary}</span>}{x.error && <span className="block text-xs text-rose-700">{x.error}</span>}</span>
                  <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-semibold ${STATUS[x.status]?.cls}`}>{STATUS[x.status]?.text}</span>
                </li>
              );
            })}
          </ul>
          <Pagination page={page} totalPages={d.deliveries.meta.totalPages} total={d.deliveries.meta.total} pageSize={d.deliveries.meta.limit} onPage={setPage} />
        </div>
      )}
    </Modal>
  );
}
