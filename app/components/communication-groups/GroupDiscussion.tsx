"use client";

/**
 * A group's discussion space (owner 2026-12-13): topics (pinned first), one level of replies, announcements, shared
 * files, search, and each message's actions as the backend allows them (edit / delete one's own; pin, hide, delete for
 * moderators; report). Every message shows its author's picture, display name and username.
 */
import { useRef, useState } from "react";
import { EyeOff, Flag, Megaphone, MessageSquare, Paperclip, Pencil, Pin, PinOff, Search, Trash2, X } from "lucide-react";
import { errorMessage } from "@/lib/api/errors";
import { communicationGroupsApi, type GroupAttachment, type GroupMessage, type GroupOverview } from "@/lib/api/communication-groups";
import { FILE_ACCEPT, MAX_MESSAGE_FILES, fileProblem, fileSize, messageProblem } from "@/lib/communication-groups/rules";
import { formatDateTime } from "@/lib/format";
import { useEditMessage, useGroupMessages, useGroupReplies, useMessageAction, usePostMessage } from "@/lib/queries/communication-groups";
import { ConfirmDialog, btnPrimary, btnSecondary } from "@/app/admin/components/adminUi";
import Pagination from "@/app/components/ui/Pagination";
import { Alert, EmptyState, ErrorState, LoadingBlock } from "@/app/components/ui/feedback";
import { AttachmentLink, Person, card, dim, field } from "./shared";

export function GroupDiscussion({ group, view }: { group: GroupOverview; view: "all" | "announcements" }) {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [msg, setMsg] = useState<string | null>(null);
  const q = { view: view === "announcements" ? ("announcements" as const) : undefined, search: search.trim() || undefined, page };
  const list = useGroupMessages(group.id, q);
  const announcements = view === "announcements";
  const mayWrite = announcements ? group.can.announce : group.can.post;

  return (
    <div className="space-y-4">
      {mayWrite && <Composer group={group} announcement={announcements} />}
      {!mayWrite && !announcements && group.can.reply && (
        <Alert tone="info">In this group only the administrators start new discussions. You can reply to theirs.</Alert>
      )}
      {group.archived && <Alert tone="info">This group is archived: you can read it, but nobody can write in it.</Alert>}
      {!announcements && (
        <label className="relative block sm:w-80">
          <span className="sr-only">Search the discussions</span>
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
          <input className={`${field} mt-0 pl-9`} placeholder="Search the discussions…" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
        </label>
      )}
      {msg && <Alert tone="error">{msg}</Alert>}
      {list.isPending ? <LoadingBlock /> : list.isError ? <ErrorState error={list.error} onRetry={() => list.refetch()} /> : !list.data.data.length ? (
        <EmptyState title={search ? "Nothing found" : announcements ? "No announcement yet" : "No discussion yet"} description={!search && mayWrite ? (announcements ? "Publish the first announcement above." : "Start the first discussion above.") : undefined} />
      ) : (
        <>
          <ul className={`space-y-3 ${dim(list.isPlaceholderData)}`} aria-busy={list.isPlaceholderData} data-testid="group-messages">
            {list.data.data.map((m) => <li key={m.id}><MessageCard group={group} m={m} topLevel={!search} onError={setMsg} /></li>)}
          </ul>
          <Pagination page={page} totalPages={list.data.meta.totalPages} total={list.data.meta.total} pageSize={list.data.meta.limit} onPage={setPage} />
        </>
      )}
    </div>
  );
}

/** Write a topic, an announcement or a reply, with up to five files. */
function Composer({ group, announcement = false, parentId, onDone, placeholder }: { group: GroupOverview; announcement?: boolean; parentId?: string; onDone?: () => void; placeholder?: string }) {
  const post = usePostMessage(group.id);
  const [body, setBody] = useState("");
  const [files, setFiles] = useState<GroupAttachment[]>([]);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);

  async function add(list: FileList | null) {
    setError(null);
    for (const f of Array.from(list ?? [])) {
      if (files.length >= MAX_MESSAGE_FILES) { setError(`Attach at most ${MAX_MESSAGE_FILES} files.`); break; }
      const problem = fileProblem(f);
      if (problem) { setError(problem); continue; }
      setUploading(true);
      try { const up = await communicationGroupsApi.uploadFile(group.id, f); setFiles((x) => [...x, up]); } catch (e) { setError(errorMessage(e)); }
      finally { setUploading(false); }
    }
    if (input.current) input.current.value = "";
  }
  async function send() {
    const problem = messageProblem(body);
    if (problem) { setError(problem); return; }
    setError(null);
    try {
      await post.mutateAsync({ body, parentId, isAnnouncement: announcement || undefined, attachmentIds: files.map((f) => f.id) });
      setBody(""); setFiles([]); onDone?.();
    } catch (e) { setError(errorMessage(e)); }
  }

  return (
    <div className={parentId ? "space-y-2" : `${card} space-y-3`}>
      {!parentId && <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">{announcement ? <><Megaphone className="h-4 w-4" aria-hidden="true" /> New announcement</> : <><MessageSquare className="h-4 w-4" aria-hidden="true" /> New discussion</>}</h2>}
      <textarea
        className={`${field} min-h-[80px]`} value={body} onChange={(e) => setBody(e.target.value)} maxLength={5100}
        placeholder={placeholder ?? (announcement ? "Write an announcement every member will see…" : "Ask a question or share an update…")} aria-label={parentId ? "Your reply" : announcement ? "Announcement" : "Message"}
      />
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
        <input ref={input} type="file" multiple accept={FILE_ACCEPT} className="hidden" onChange={(e) => add(e.target.files)} />
        <button type="button" className={btnSecondary} disabled={uploading || files.length >= MAX_MESSAGE_FILES} onClick={() => input.current?.click()}>
          <Paperclip className="h-4 w-4" aria-hidden="true" /> {uploading ? "Uploading…" : "Attach a file"}
        </button>
        <span className="flex-1" />
        {onDone && <button type="button" className={btnSecondary} onClick={onDone}>Cancel</button>}
        <button type="button" className={btnPrimary} disabled={post.isPending || uploading} onClick={send}>
          {post.isPending ? "Posting…" : parentId ? "Reply" : announcement ? "Publish" : "Post"}
        </button>
      </div>
    </div>
  );
}

function MessageCard({ group, m, topLevel, reply = false, onError }: { group: GroupOverview; m: GroupMessage; topLevel: boolean; reply?: boolean; onError: (t: string | null) => void }) {
  const [showReplies, setShowReplies] = useState(false);
  const [replying, setReplying] = useState(false);
  const [editing, setEditing] = useState(false);
  const [confirm, setConfirm] = useState<"delete" | "report" | null>(null);
  const [text, setText] = useState(m.body ?? "");
  const act = useMessageAction(group.id);
  const edit = useEditMessage(group.id);
  const replies = useGroupReplies(group.id, m.id, showReplies && topLevel && !reply);
  const run = async (action: "pin" | "unpin" | "hide" | "unhide") => { onError(null); try { await act.mutateAsync({ messageId: m.id, action }); } catch (e) { onError(errorMessage(e)); } };

  return (
    <article className={`${reply ? "rounded-xl bg-slate-50 p-3" : card} ${m.isAnnouncement ? "ring-2 ring-brand/30" : ""}`} aria-label={`Message by ${m.author.displayName}`}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <Person person={m.author} size={reply ? "xs" : "sm"} />
        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
          {m.isAnnouncement && <span className="inline-flex items-center gap-1 rounded-full bg-brand/10 px-2 py-0.5 font-semibold text-brand"><Megaphone className="h-3 w-3" aria-hidden="true" /> Announcement</span>}
          {m.pinned && <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 font-semibold text-amber-800"><Pin className="h-3 w-3" aria-hidden="true" /> Pinned</span>}
          {m.hidden && <span className="rounded-full bg-rose-50 px-2 py-0.5 font-semibold text-rose-800">Hidden from members</span>}
          <time dateTime={m.createdAt}>{formatDateTime(m.createdAt)}</time>{m.editedAt && <span>(edited)</span>}
        </div>
      </div>
      {editing ? (
        <div className="mt-3 space-y-2">
          <textarea className={`${field} min-h-[70px]`} value={text} onChange={(e) => setText(e.target.value)} aria-label="Edit your message" />
          <div className="flex justify-end gap-2">
            <button type="button" className={btnSecondary} onClick={() => { setEditing(false); setText(m.body ?? ""); }}>Cancel</button>
            <button type="button" className={btnPrimary} disabled={edit.isPending} onClick={async () => {
              const problem = messageProblem(text);
              if (problem) { onError(problem); return; }
              try { await edit.mutateAsync({ messageId: m.id, body: text }); setEditing(false); onError(null); } catch (e) { onError(errorMessage(e)); }
            }}>Save</button>
          </div>
        </div>
      ) : m.body === null ? (
        <p className="mt-3 text-sm italic text-slate-500">{m.deleted ? "This message was deleted." : "This message was hidden by a moderator."}</p>
      ) : (
        <p className="mt-3 whitespace-pre-wrap break-words text-sm text-slate-800">{m.body}</p>
      )}
      {m.attachments.length > 0 && <div className="mt-3 flex flex-wrap gap-2">{m.attachments.map((a) => <AttachmentLink key={a.id} groupId={group.id} messageId={m.id} file={a} onError={onError} />)}</div>}
      <div className="mt-3 flex flex-wrap items-center gap-3 text-sm">
        {topLevel && !reply && (
          <button type="button" className="inline-flex items-center gap-1 font-semibold text-brand hover:underline" onClick={() => setShowReplies((s) => !s)} aria-expanded={showReplies}>
            <MessageSquare className="h-4 w-4" aria-hidden="true" /> {m.replyCount ? `${m.replyCount} repl${m.replyCount === 1 ? "y" : "ies"}` : "Replies"}
          </button>
        )}
        {topLevel && !reply && group.can.reply && !m.deleted && <button type="button" className="font-semibold text-brand hover:underline" onClick={() => { setReplying(true); setShowReplies(true); }}>Reply</button>}
        {m.can.edit && <button type="button" className="inline-flex items-center gap-1 text-slate-600 hover:text-slate-900" onClick={() => setEditing(true)}><Pencil className="h-3.5 w-3.5" aria-hidden="true" /> Edit</button>}
        {m.can.pin && <button type="button" className="inline-flex items-center gap-1 text-slate-600 hover:text-slate-900" onClick={() => run(m.pinned ? "unpin" : "pin")}>{m.pinned ? <><PinOff className="h-3.5 w-3.5" aria-hidden="true" /> Unpin</> : <><Pin className="h-3.5 w-3.5" aria-hidden="true" /> Pin</>}</button>}
        {m.can.hide && <button type="button" className="inline-flex items-center gap-1 text-slate-600 hover:text-slate-900" onClick={() => run(m.hidden ? "unhide" : "hide")}><EyeOff className="h-3.5 w-3.5" aria-hidden="true" /> {m.hidden ? "Show again" : "Hide"}</button>}
        {m.can.delete && <button type="button" className="inline-flex items-center gap-1 text-rose-700 hover:text-rose-900" onClick={() => setConfirm("delete")}><Trash2 className="h-3.5 w-3.5" aria-hidden="true" /> Delete</button>}
        {m.can.report && <button type="button" className="inline-flex items-center gap-1 text-slate-600 hover:text-slate-900" onClick={() => setConfirm("report")}><Flag className="h-3.5 w-3.5" aria-hidden="true" /> Report</button>}
      </div>
      {showReplies && topLevel && !reply && (
        <div className="mt-3 space-y-2 border-l-2 border-slate-100 pl-3">
          {replies.isPending ? <LoadingBlock /> : replies.isError ? <ErrorState error={replies.error} onRetry={() => replies.refetch()} /> : (
            replies.data.data.map((r) => <MessageCard key={r.id} group={group} m={r} topLevel={false} reply onError={onError} />)
          )}
          {replying && <Composer group={group} parentId={m.id} placeholder="Write a reply…" onDone={() => setReplying(false)} />}
        </div>
      )}
      {confirm === "delete" && (
        <ConfirmDialog title="Delete this message?" body={m.mine ? "Your message and its files are removed for everyone. Replies stay." : "The message and its files are removed for everyone. This is recorded."} confirmLabel="Delete" tone="danger"
          onConfirm={() => act.mutateAsync({ messageId: m.id, action: "delete" })} onClose={() => setConfirm(null)} />
      )}
      {confirm === "report" && (
        <ConfirmDialog title="Report this message?" body="The group's moderators will look at it. Tell them briefly what is wrong." confirmLabel="Report"
          note={{ label: "What is wrong", required: true, min: 3, max: 500 }} onConfirm={(reason) => act.mutateAsync({ messageId: m.id, action: "report", reason })} onClose={() => setConfirm(null)} />
      )}
    </article>
  );
}
