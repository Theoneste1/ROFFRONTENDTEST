"use client";

/**
 * Predefined e-mails (owner 2026-12-09), the Administrators' side (email.bulkSend): write e-mails in advance (name,
 * subject, a body with simple layout marks and a live preview), attach documents, archive or restore them, and choose
 * who may send them, who may e-mail whole groups (emails.sendToGroups), the one signature of every e-mail, and their own
 * groups of people (CustomGroups.tsx).
 * Sending is on /admin/predefined-emails/send (and in the coach and teacher portals).
 */
import Link from "next/link";
import { useRef, useState, type ChangeEvent, type ReactNode } from "react";
import { Archive, ArchiveRestore, Pencil, Plus, Send, Trash2, Upload, UserPlus, X } from "lucide-react";
import { errorMessage, isApiError } from "@/lib/api/errors";
import type { PredefinedEmail, PredefinedSignature, SenderCandidate } from "@/lib/api/predefined-emails";
import { roleLabel } from "@/lib/auth/role-rules";
import { useDebounced } from "@/lib/hooks/useDebounced";
import { useNow } from "@/lib/hooks/useNow";
import { formatDateTime, formatFileSize } from "@/lib/format";
import { fromKigaliInput } from "@/lib/camp-invitations/rules";
import {
  ATTACHMENT_ACCEPT, FORMAT_HELP, MARK_LABEL, MAX_EMAIL_ATTACHMENTS, MAX_FILE_BYTES, MAX_SIGNATURE, applyMark, normalizeSignature,
  signaturePreviewEmail, signatureProblem, type BodyMark,
} from "@/lib/predefined-emails/rules";
import {
  useAddEmailAttachment, useCreateEmail, useEmailPreview, useEmailSignature, useGrantGroupSender, useGrantPredefinedSender, useGroupSenders,
  useManagedEmails, usePredefinedSenders, useRemoveEmailAttachment, useRevokeGroupSender, useRevokePredefinedSender, useSaveEmailSignature, useSenderCandidates,
  useUpdateEmail,
} from "@/lib/queries/predefined-emails";
import { Alert, EmptyState, ErrorState, LoadingBlock, Spinner } from "@/app/components/ui/feedback";
import { Card, ConfirmDialog, FilterPills, btnPrimary, btnSecondary } from "@/app/admin/components/adminUi";
import Pagination from "@/app/components/ui/Pagination";
import { usePagedRows } from "@/app/components/ui/usePagedRows";
import CustomGroups from "./CustomGroups";
import { AttachmentFile, EmailPreviewFrame, ToneBadge, field, labelText, type Msg } from "./shared";

type Section = "emails" | "signature" | "groups" | "senders" | "groupSenders";

const LIMITS = { name: 200, subject: 300, body: 50_000 } as const;

// ── The list ───────────────────────────────────────────────────────────────────────────────────────────────────

function EmailList({ onEdit, onNew }: { onEdit: (id: string) => void; onNew: () => void }) {
  const list = useManagedEmails(true);
  const update = useUpdateEmail();
  const [msg, setMsg] = useState<Msg>(null);
  const [archiving, setArchiving] = useState<PredefinedEmail | null>(null);
  const { pageRows: emailRows, pager: emailPager } = usePagedRows(list.data ?? []);

  async function restore(e: PredefinedEmail) {
    setMsg(null);
    try {
      await update.mutateAsync({ id: e.id, input: { isActive: true } });
      setMsg({ tone: "success", text: `“${e.name}” can be sent again.` });
    } catch (err) {
      setMsg({ tone: "error", text: errorMessage(err) });
    }
  }

  if (list.isPending) return <LoadingBlock />;
  if (list.isError) return <ErrorState error={list.error} onRetry={() => list.refetch()} />;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-gray-700">E-mails written in advance, ready for the people you choose to send.</p>
        <button type="button" className={btnPrimary} onClick={onNew}><Plus className="h-4 w-4" aria-hidden="true" /> New e-mail</button>
      </div>
      {msg && <Alert tone={msg.tone}>{msg.text}</Alert>}
      {list.data.length === 0 ? (
        <Card><EmptyState title="No predefined e-mails yet" description="Write the first one, for example the Rwanda Olympiad Competition 2027 Q&A." /></Card>
      ) : (
        <ul className="space-y-3">
          {emailRows.map((e) => (
            <li key={e.id}>
              <Card className="p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-base font-semibold text-gray-900 break-words">{e.name}</h3>
                      {e.isActive ? <ToneBadge tone="green">Ready to send</ToneBadge> : <ToneBadge tone="gray">Archived</ToneBadge>}
                    </div>
                    <p className="mt-1 text-sm text-gray-700 break-words"><span className="font-medium">Subject:</span> {e.subject}</p>
                    <p className="mt-1 text-xs text-gray-600">
                      {e.attachments.length === 0 ? "No documents" : `${e.attachments.length} document${e.attachments.length === 1 ? "" : "s"}`}
                      {" · "}Last changed {formatDateTime(e.updatedAt)}{e.updatedBy ? ` by ${e.updatedBy}` : ""}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button type="button" className={btnSecondary} onClick={() => onEdit(e.id)} aria-label={`Edit ${e.name}`}><Pencil className="h-3.5 w-3.5" aria-hidden="true" /> Edit</button>
                    {e.isActive ? (
                      <button type="button" className={btnSecondary} onClick={() => setArchiving(e)} aria-label={`Archive ${e.name}`}><Archive className="h-3.5 w-3.5" aria-hidden="true" /> Archive</button>
                    ) : (
                      <button type="button" className={btnSecondary} disabled={update.isPending} onClick={() => restore(e)} aria-label={`Restore ${e.name}`}><ArchiveRestore className="h-3.5 w-3.5" aria-hidden="true" /> Restore</button>
                    )}
                  </div>
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}
      <Pagination {...emailPager} />
      {archiving && (
        <ConfirmDialog
          title="Archive this e-mail?"
          body={<>“{archiving.name}” will no longer be offered to senders. Past sendings are kept, and you can restore it at any time.</>}
          confirmLabel="Archive"
          onClose={() => setArchiving(null)}
          onConfirm={async () => {
            await update.mutateAsync({ id: archiving.id, input: { isActive: false } });
            setMsg({ tone: "success", text: `“${archiving.name}” was archived.` });
          }}
        />
      )}
    </div>
  );
}

// ── The editor ─────────────────────────────────────────────────────────────────────────────────────────────────

const MARKS: readonly BodyMark[] = ["heading", "bold", "bullet", "numbered", "table", "link", "note", "separator"];

function Toolbar({ onMark }: { onMark: (m: BodyMark) => void }) {
  return (
    <div className="flex flex-wrap gap-1.5" role="toolbar" aria-label="Layout of the body">
      {MARKS.map((m) => (
        <button key={m} type="button" onClick={() => onMark(m)} className="rounded-md border border-gray-300 bg-white px-2.5 py-1 text-xs font-medium text-gray-900 hover:bg-gray-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/40">
          {MARK_LABEL[m]}
        </button>
      ))}
    </div>
  );
}

function FormatHelp() {
  return (
    <details className="rounded-lg border border-gray-200 bg-gray-50 px-3 py-2 text-xs text-gray-800">
      <summary className="cursor-pointer font-semibold text-gray-900">How to lay out the body</summary>
      <p className="mt-2">Type plain text. Start a line with a mark to lay it out (the buttons above insert them):</p>
      <dl className="mt-2 grid grid-cols-1 gap-x-4 gap-y-1 sm:grid-cols-[auto_1fr]">
        {FORMAT_HELP.map((h) => (
          <div key={h.mark} className="contents">
            <dt><code className="rounded bg-white px-1 py-0.5 text-[11px] text-gray-900 border border-gray-200 break-all">{h.mark}</code></dt>
            <dd className="mb-1 sm:mb-0">{h.result}</dd>
          </div>
        ))}
      </dl>
    </details>
  );
}

function Attachments({ email }: { email: PredefinedEmail }) {
  const add = useAddEmailAttachment();
  const remove = useRemoveEmailAttachment();
  const input = useRef<HTMLInputElement>(null);
  const [msg, setMsg] = useState<Msg>(null);
  const [removing, setRemoving] = useState<{ id: string; name: string } | null>(null);
  const full = email.attachments.length >= MAX_EMAIL_ATTACHMENTS;

  async function upload(e: ChangeEvent<HTMLInputElement>) {
    const files = [...(e.target.files ?? [])];
    e.target.value = "";
    setMsg(null);
    let count = email.attachments.length;
    for (const file of files) {
      if (count >= MAX_EMAIL_ATTACHMENTS) {
        setMsg({ tone: "error", text: `An e-mail can have at most ${MAX_EMAIL_ATTACHMENTS} documents.` });
        return;
      }
      if (file.size > MAX_FILE_BYTES) {
        setMsg({ tone: "error", text: `“${file.name}” is larger than ${formatFileSize(MAX_FILE_BYTES)}.` });
        continue;
      }
      try {
        await add.mutateAsync({ id: email.id, file });
        count++;
        setMsg({ tone: "success", text: `“${file.name}” was attached.` });
      } catch (err) {
        setMsg({ tone: "error", text: `“${file.name}”: ${errorMessage(err)}` });
      }
    }
  }

  return (
    <Card className="p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-base font-bold text-gray-900">Documents</h3>
        <span className="text-xs text-gray-600">PDF, Word, PowerPoint or pictures; up to {formatFileSize(MAX_FILE_BYTES)} each, {MAX_EMAIL_ATTACHMENTS} at most.</span>
      </div>
      {msg && <div className="mt-3"><Alert tone={msg.tone}>{msg.text}</Alert></div>}
      {email.attachments.length === 0 ? (
        <p className="mt-3 text-sm text-gray-600">No documents attached. Every sending of this e-mail includes the documents attached here.</p>
      ) : (
        <ul className="mt-3 space-y-2">
          {email.attachments.map((a) => (
            <li key={a.id} className="flex items-center gap-2">
              <div className="min-w-0 flex-1"><AttachmentFile emailId={email.id} file={a} /></div>
              <button type="button" className="rounded-lg p-2 text-gray-700 hover:bg-red-50 hover:text-red-700" aria-label={`Remove ${a.name}`} title="Remove" onClick={() => setRemoving({ id: a.id, name: a.name })}>
                <Trash2 className="h-4 w-4" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="mt-3">
        <input ref={input} type="file" multiple accept={ATTACHMENT_ACCEPT} className="sr-only" tabIndex={-1} aria-hidden="true" onChange={upload} disabled={full || add.isPending} />
        <button type="button" className={btnSecondary} disabled={full || add.isPending} onClick={() => input.current?.click()}>
          {add.isPending ? <Spinner className="h-3.5 w-3.5" /> : <Upload className="h-3.5 w-3.5" aria-hidden="true" />} Attach documents
        </button>
      </div>
      {removing && (
        <ConfirmDialog title="Remove this document?" body={<>“{removing.name}” will no longer be sent with this e-mail.</>} confirmLabel="Remove" tone="danger"
          onClose={() => setRemoving(null)}
          onConfirm={async () => { await remove.mutateAsync({ id: email.id, attachmentId: removing.id }); setMsg({ tone: "success", text: `“${removing.name}” was removed.` }); }} />
      )}
    </Card>
  );
}

function Editor({ emailId, onDone, onCreated }: { emailId: string | null; onDone: () => void; onCreated: (id: string) => void }) {
  const list = useManagedEmails(true);
  const email = emailId ? list.data?.find((e) => e.id === emailId) ?? null : null;
  // Just created: the list is being re-read.
  if (emailId && (list.isPending || (!email && list.isFetching))) return <LoadingBlock />;
  if (emailId && list.isError) return <ErrorState error={list.error} onRetry={() => list.refetch()} />;
  if (emailId && !email) return <Alert tone="error">This e-mail could not be found. It may have been removed.</Alert>;
  // Keyed: a freshly opened e-mail starts from its saved text.
  return <EditorForm key={emailId ?? "new"} email={email} onDone={onDone} onCreated={onCreated} />;
}

function EditorForm({ email, onDone, onCreated }: { email: PredefinedEmail | null; onDone: () => void; onCreated: (id: string) => void }) {
  const create = useCreateEmail();
  const update = useUpdateEmail();
  const [name, setName] = useState(email?.name ?? "");
  const [subject, setSubject] = useState(email?.subject ?? "");
  const [body, setBody] = useState(email?.body ?? "");
  const [msg, setMsg] = useState<Msg>(null);
  const bodyRef = useRef<HTMLTextAreaElement>(null);
  const draft = useDebounced({ subject, body }, 600);
  const preview = useEmailPreview(draft.subject, draft.body, true);
  const changed = !email || name !== email.name || subject !== email.subject || body !== email.body;
  const problems = [
    !name.trim() && "a name",
    !subject.trim() && "a subject",
    !body.trim() && "a body",
  ].filter(Boolean) as string[];
  const saving = create.isPending || update.isPending;

  function mark(m: BodyMark) {
    const el = bodyRef.current;
    const r = applyMark(body, el?.selectionStart ?? body.length, el?.selectionEnd ?? body.length, m);
    setBody(r.text);
    requestAnimationFrame(() => {
      if (!el) return;
      el.focus();
      el.setSelectionRange(r.selectionStart, r.selectionEnd);
    });
  }

  async function save() {
    setMsg(null);
    if (problems.length) {
      setMsg({ tone: "error", text: `Please give the e-mail ${problems.join(", ")}.` });
      return;
    }
    const input = { name: name.trim(), subject: subject.trim(), body };
    try {
      if (email) {
        await update.mutateAsync({ id: email.id, input });
        setMsg({ tone: "success", text: "Saved." });
      } else {
        const created = await create.mutateAsync(input);
        onCreated(created.id);
      }
    } catch (err) {
      setMsg({ tone: "error", text: errorMessage(err) });
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-bold text-gray-900">{email ? `Edit “${email.name}”` : "New e-mail"}</h2>
        <button type="button" className={btnSecondary} onClick={onDone}><X className="h-3.5 w-3.5" aria-hidden="true" /> Back to the list</button>
      </div>
      {msg && <Alert tone={msg.tone}>{msg.text}</Alert>}
      {email && !email.isActive && <Alert tone="info">This e-mail is archived: senders don&apos;t see it until you restore it.</Alert>}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="p-4 sm:p-5 space-y-4 min-w-0">
          <label className={labelText}>
            Name (for senders, not sent) <span className="text-red-600">*</span>
            <input className={field} value={name} maxLength={LIMITS.name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Rwanda Olympiad Competition 2027 Q&A" />
          </label>
          <label className={labelText}>
            Subject <span className="text-red-600">*</span>
            <input className={field} value={subject} maxLength={LIMITS.subject} onChange={(e) => setSubject(e.target.value)} placeholder="The subject line recipients see" />
          </label>
          <div>
            <label htmlFor="pe-body" className={labelText}>Body <span className="text-red-600">*</span></label>
            <div className="mt-1 mb-2"><Toolbar onMark={mark} /></div>
            <textarea
              id="pe-body"
              ref={bodyRef}
              value={body}
              maxLength={LIMITS.body}
              onChange={(e) => setBody(e.target.value)}
              rows={18}
              spellCheck
              className={`${field} font-mono leading-relaxed`}
              placeholder={"# Rwanda Olympiad Competition 2027\n\nDear teachers,\n\n## Questions and answers\n- …"}
            />
          </div>
          <FormatHelp />
          <div className="flex flex-wrap justify-end gap-2">
            {email && changed && <span className="self-center text-xs text-amber-800">Unsaved changes</span>}
            <button type="button" className={btnPrimary} disabled={saving || !changed} onClick={save}>
              {saving && <Spinner className="h-3.5 w-3.5 !text-white" />} {email ? "Save changes" : "Save e-mail"}
            </button>
          </div>
        </Card>
        <div className="min-w-0 space-y-2">
          <h3 className="text-sm font-semibold text-gray-900">Live preview</h3>
          <EmailPreviewFrame preview={preview.data} loading={preview.isFetching} error={preview.isError ? preview.error : undefined} />
        </div>
      </div>
      {email ? <Attachments email={email} /> : <Alert tone="info">Save the e-mail first; then you can attach documents.</Alert>}
    </div>
  );
}

// ── The signature ──────────────────────────────────────────────────────────────────────────────────────────────

function Signature() {
  const saved = useEmailSignature(true);
  if (saved.isPending) return <LoadingBlock />;
  if (saved.isError) return <ErrorState error={saved.error} onRetry={() => saved.refetch()} />;
  return <SignatureForm saved={saved.data} />;
}

function SignatureForm({ saved }: { saved: PredefinedSignature }) {
  const save = useSaveEmailSignature();
  const emails = useManagedEmails(true);
  const [text, setText] = useState(saved.signature);
  const [msg, setMsg] = useState<Msg>(null);
  const [removing, setRemoving] = useState(false);
  const value = normalizeSignature(text);
  const changed = value !== saved.signature;
  const problem = signatureProblem(text);
  const sample = signaturePreviewEmail(emails.data);
  const typed = useDebounced(value, 600);
  const preview = useEmailPreview(sample.subject, sample.body, !emails.isPending, typed);

  async function store(signature: string) {
    setMsg(null);
    try {
      const r = await save.mutateAsync(signature);
      setText(r.signature);
      setMsg({ tone: "success", text: signature ? "Signature saved. Every predefined e-mail now ends with it." : "Signature removed." });
    } catch (err) {
      const detail = isApiError(err) && err.status === 422 ? (err.details as Record<string, string> | undefined)?.signature : undefined;
      setMsg({ tone: "error", text: detail ?? errorMessage(err) });
    }
  }

  return (
    <div className="space-y-4">
      <Alert tone="info">One signature for all predefined e-mails: it appears at the end of every one of them, above the grey footer.</Alert>
      {msg && <Alert tone={msg.tone}>{msg.text}</Alert>}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="p-4 sm:p-5 space-y-3 min-w-0">
          <label className={labelText}>
            Signature
            <textarea className={`${field} leading-relaxed`} rows={7} value={text} onChange={(e) => setText(e.target.value)} aria-invalid={!!problem || undefined}
              aria-describedby="pe-signature-count" placeholder={"Kind regards,\nYour name\nYour role\n+250 …"} />
          </label>
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-gray-600">One line each: name, role, phone, e-mail. E-mail addresses and links become clickable.</span>
            <span id="pe-signature-count" className={problem ? "font-medium text-red-700" : "text-gray-600"}>{value.length.toLocaleString()} / {MAX_SIGNATURE.toLocaleString()}</span>
          </div>
          {problem && <p className="text-xs text-red-700">{problem}</p>}
          <p className="text-xs text-gray-600">
            {saved.updatedAt ? <>Last changed {formatDateTime(saved.updatedAt)}{saved.updatedBy ? ` by ${saved.updatedBy}` : ""}.</> : "No signature has been saved yet."}
          </p>
          <div className="flex flex-wrap items-center justify-end gap-2">
            {changed && <span className="text-xs text-amber-800">Unsaved changes</span>}
            {saved.signature && (
              <button type="button" className={btnSecondary} disabled={save.isPending} onClick={() => setRemoving(true)}>
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" /> Remove signature
              </button>
            )}
            <button type="button" className={btnPrimary} disabled={!changed || !!problem || save.isPending} onClick={() => store(value)}>
              {save.isPending && <Spinner className="h-3.5 w-3.5 !text-white" />} Save signature
            </button>
          </div>
        </Card>
        <div className="min-w-0 space-y-2">
          <h3 className="text-sm font-semibold text-gray-900">Live preview</h3>
          <p className="text-xs text-gray-600">{emails.data?.some((e) => e.isActive) ? `Shown with “${emails.data.find((e) => e.isActive)?.name}”.` : "Shown with a short example e-mail."}</p>
          <EmailPreviewFrame preview={preview.data} loading={preview.isFetching} error={preview.isError ? preview.error : undefined} />
        </div>
      </div>
      {removing && (
        <ConfirmDialog title="Remove the signature?" body="Predefined e-mails will be sent without a signature until you write a new one." confirmLabel="Remove signature" tone="danger"
          onClose={() => setRemoving(false)} onConfirm={() => store("")} />
      )}
    </div>
  );
}

// ── Who may send / who may e-mail groups ───────────────────────────────────────────────────────────────────────

/** "send": emails.sendPredefined (…/senders); "groups": emails.sendToGroups (…/group-senders). Same page, own words. */
type SenderKind = "send" | "groups";

const SENDER_TEXT: Record<SenderKind, {
  intro: ReactNode; give: string; list: string; none: string; already: string; refused: string; conflict: string;
  granted: (name: string) => string; removed: (name: string) => string; removeTitle: string; removeBody: (name: string) => string;
}> = {
  send: {
    intro: "Administrators can always send. You can also let a Coach, Head Coach, ROF Staff member or Teacher send them, one person at a time, with a reason. Access can end on a date you choose, and you can remove it at any time. Students can never send.",
    give: "Give sending access",
    list: "People who may send",
    none: "Only Administrators can send for now.",
    already: "Can already send",
    refused: "This person cannot be given sending access (students, the Super Administrator and your own account cannot).",
    conflict: "This person can already send predefined e-mails.",
    granted: (name) => `${name} can now send predefined e-mails.`,
    removed: (name) => `${name} can no longer send predefined e-mails.`,
    removeTitle: "Remove sending access?",
    removeBody: (name) => `${name} will no longer be able to send predefined e-mails. Their past sendings are kept.`,
  },
  groups: {
    intro: <>Groups reach many people at once: everyone in the LMS, all students, all teachers, the news subscribers and more. Administrators can always e-mail groups. You can also let a Coach, Head Coach, ROF Staff member or Teacher do it, one person at a time, with a reason. <strong>They also need sending access</strong> (under Who may send) to reach the sending page.</>,
    give: "Give group access",
    list: "People who may e-mail groups",
    none: "Only Administrators can e-mail groups for now.",
    already: "Can already e-mail groups",
    refused: "This person cannot be given group access (students, Administrators, the Super Administrator and your own account cannot).",
    conflict: "This person can already e-mail groups.",
    granted: (name) => `${name} can now e-mail groups. Make sure they can send predefined e-mails too.`,
    removed: (name) => `${name} can no longer e-mail groups.`,
    removeTitle: "Remove group access?",
    removeBody: (name) => `${name} will no longer be able to e-mail groups. They keep any sending access, and their past sendings are kept.`,
  },
};

function grantError(err: unknown, kind: SenderKind): string {
  if (isApiError(err)) {
    if (err.code === "OVERRIDE_NOT_ALLOWED") return SENDER_TEXT[kind].refused;
    if (err.status === 409) return SENDER_TEXT[kind].conflict;
  }
  return errorMessage(err);
}

function Senders({ kind = "send" }: { kind?: SenderKind }) {
  const text = SENDER_TEXT[kind];
  const sendSenders = usePredefinedSenders(kind === "send");
  const groupSenders = useGroupSenders(kind === "groups");
  const grantSend = useGrantPredefinedSender();
  const grantGroups = useGrantGroupSender();
  const revokeSend = useRevokePredefinedSender();
  const revokeGroups = useRevokeGroupSender();
  const senders = kind === "groups" ? groupSenders : sendSenders;
  const grant = kind === "groups" ? grantGroups : grantSend;
  const revoke = kind === "groups" ? revokeGroups : revokeSend;
  const [search, setSearch] = useState("");
  const q = useDebounced(search.trim(), 350);
  const candidates = useSenderCandidates(q);
  const [chosen, setChosen] = useState<SenderCandidate | null>(null);
  const [reason, setReason] = useState("");
  const [expires, setExpires] = useState("");
  const [msg, setMsg] = useState<Msg>(null);
  const [revoking, setRevoking] = useState<{ id: string; name: string } | null>(null);
  const already = new Set((senders.data ?? []).map((s) => s.user.id));
  const { pageRows: senderRows, pager: senderPager } = usePagedRows(senders.data ?? []);
  const found = (candidates.data ?? []).filter((c) => c.role !== "STUDENT");
  const expiresIso = expires ? fromKigaliInput(expires) : null;
  const now = useNow();
  const expiresBad = !!expires && (!expiresIso || Date.parse(expiresIso) <= now);
  const reasonOk = reason.trim().length >= 3 && reason.trim().length <= 500;

  async function give() {
    if (!chosen) return;
    setMsg(null);
    try {
      await grant.mutateAsync({ userId: chosen.id, reason: reason.trim(), expiresAt: expiresIso ?? undefined });
      setMsg({ tone: "success", text: text.granted(chosen.name) });
      setChosen(null); setReason(""); setExpires(""); setSearch("");
    } catch (err) {
      setMsg({ tone: "error", text: grantError(err, kind) });
    }
  }

  return (
    <div className="space-y-4">
      <Alert tone="info">{text.intro}</Alert>
      {msg && <Alert tone={msg.tone}>{msg.text}</Alert>}
      <Card className="p-4 sm:p-5">
        <h2 className="text-base font-bold text-gray-900">{text.give}</h2>
        {!chosen ? (
          <div className="mt-3">
            <label className={labelText}>
              Find a person
              <input type="search" className={field} value={search} maxLength={100} onChange={(e) => setSearch(e.target.value)} placeholder="Name or username (at least 2 letters)" />
            </label>
            {q.length >= 2 && (
              <div className="mt-3" aria-live="polite">
                {candidates.isPending ? <LoadingBlock label="Searching…" /> : candidates.isError ? <Alert tone="error">{errorMessage(candidates.error)}</Alert> : found.length === 0 ? (
                  <p className="text-sm text-gray-600">Nobody found. Only staff, coaches and teachers can be given access.</p>
                ) : (
                  <ul className="divide-y divide-gray-100 rounded-lg border border-gray-200">
                    {found.map((c) => (
                      <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-gray-900 break-words">{c.name}</p>
                          <p className="text-xs text-gray-600 break-words">{roleLabel(c.role)} · {c.username}{c.school ? ` · ${c.school}` : ""}</p>
                        </div>
                        {already.has(c.id) || (kind === "groups" && (c.role === "ADMIN" || c.role === "SUPER_ADMIN")) ? <span className="text-xs text-gray-600">{text.already}</span> : (
                          <button type="button" className={btnSecondary} onClick={() => setChosen(c)} aria-label={`Choose ${c.name}`}>Choose</button>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>
        ) : (
          <div className="mt-3 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-gray-200 bg-gray-50 px-3 py-2">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-gray-900 break-words">{chosen.name}</p>
                <p className="text-xs text-gray-600">{roleLabel(chosen.role)} · {chosen.username}</p>
              </div>
              <button type="button" className={btnSecondary} onClick={() => setChosen(null)}>Choose someone else</button>
            </div>
            <label className={labelText}>
              Reason <span className="text-red-600">*</span>
              <input className={field} value={reason} maxLength={500} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Sends the Competition 2027 Q&A to the schools of the Northern Province" />
            </label>
            <label className={labelText}>
              Access ends (optional, Kigali time)
              <input className={field} type="datetime-local" value={expires} onChange={(e) => setExpires(e.target.value)} aria-invalid={expiresBad || undefined} />
            </label>
            {expiresBad && <p className="text-xs text-red-700">The end date must be in the future.</p>}
            <div className="flex justify-end">
              <button type="button" className={btnPrimary} disabled={!reasonOk || expiresBad || grant.isPending} onClick={give}>
                {grant.isPending ? <Spinner className="h-3.5 w-3.5 !text-white" /> : <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />} Give access
              </button>
            </div>
          </div>
        )}
      </Card>
      <Card className="p-4 sm:p-5">
        <h2 className="text-base font-bold text-gray-900">{text.list}</h2>
        {senders.isPending ? <LoadingBlock /> : senders.isError ? <ErrorState error={senders.error} onRetry={() => senders.refetch()} /> : senders.data.length === 0 ? (
          <p className="mt-2 text-sm text-gray-600">{text.none}</p>
        ) : (
          <ul className="mt-3 divide-y divide-gray-100">
            {senderRows.map((s) => (
              <li key={s.overrideId} className="flex flex-wrap items-start justify-between gap-3 py-3">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-gray-900 break-words">{s.user.name}</p>
                  <p className="text-xs text-gray-600">{roleLabel(s.user.role)} · {s.user.username}</p>
                  <p className="mt-1 text-sm text-gray-800 break-words">{s.reason}</p>
                  <p className="mt-1 text-xs text-gray-600">
                    Given {formatDateTime(s.grantedAt)}{s.grantedBy ? ` by ${s.grantedBy}` : ""} · {s.expiresAt ? `Ends ${formatDateTime(s.expiresAt)}` : "No end date"}
                  </p>
                </div>
                <button type="button" className={btnSecondary} onClick={() => setRevoking({ id: s.overrideId, name: s.user.name })} aria-label={`${kind === "groups" ? "Remove group access" : "Remove sending access"} of ${s.user.name}`}>
                  <X className="h-3.5 w-3.5" aria-hidden="true" /> Remove
                </button>
              </li>
            ))}
          </ul>
        )}
        <Pagination {...senderPager} />
      </Card>
      {revoking && (
        <ConfirmDialog title={text.removeTitle} body={text.removeBody(revoking.name)} confirmLabel="Remove access" tone="danger"
          onClose={() => setRevoking(null)}
          onConfirm={async () => { await revoke.mutateAsync(revoking.id); setMsg({ tone: "success", text: text.removed(revoking.name) }); }} />
      )}
    </div>
  );
}

// ── The section ────────────────────────────────────────────────────────────────────────────────────────────────

export default function ManagePredefinedEmails({ canSend }: { canSend: boolean }) {
  const [section, setSection] = useState<Section>("emails");
  const [editing, setEditing] = useState<string | "new" | null>(null);
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <FilterPills label="Section" options={[
          { value: "emails" as Section, label: "E-mails" },
          { value: "signature" as Section, label: "Signature" },
          { value: "groups" as Section, label: "My groups" },
          { value: "senders" as Section, label: "Who may send" },
          { value: "groupSenders" as Section, label: "Who may e-mail groups" },
        ]} value={section} onChange={(s) => { setSection(s); setEditing(null); }} />
        {canSend && (
          <Link href="/admin/predefined-emails/send" className={btnPrimary}><Send className="h-4 w-4" aria-hidden="true" /> Send an e-mail</Link>
        )}
      </div>
      {section === "signature" ? <Signature /> : section === "groups" ? <CustomGroups /> : section === "senders" ? <Senders key="send" /> : section === "groupSenders" ? <Senders key="groups" kind="groups" /> : editing ? (
        <Editor emailId={editing === "new" ? null : editing} onDone={() => setEditing(null)} onCreated={(id) => setEditing(id)} />
      ) : (
        <EmailList onEdit={setEditing} onNew={() => setEditing("new")} />
      )}
    </div>
  );
}
