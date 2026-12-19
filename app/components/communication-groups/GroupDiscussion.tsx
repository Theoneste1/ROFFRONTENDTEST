"use client";

/**
 * A group's discussion space (owner 2026-12-13; chat design 2026-12-19): filter chips (All posts, Announcements,
 * Pinned, Questions), search, post cards, the replies of the open post in a panel beside the list (below it on
 * phones), and a composer under the posts. Messages show the author's picture and @username only — never the name;
 * clicking a username opens the member's card (what the backend lets the viewer see). With the backend's `groupChat`:
 * reactions, @tags with suggestions, posts marked as questions and choice questions; without it, the discussion as
 * before. Every action is offered only as the backend allows it (message.can, group.can).
 */
import { useRef, useState } from "react";
import { EyeOff, Flag, HelpCircle, Megaphone, MessageSquare, Paperclip, Pencil, Pin, PinOff, Search, Send, SquarePen, Trash2, X } from "lucide-react";
import { errorMessage } from "@/lib/api/errors";
import { hasFeature } from "@/lib/api/capabilities";
import { communicationGroupsApi, type GroupAttachment, type GroupMessage, type GroupMessagesView, type GroupOverview } from "@/lib/api/communication-groups";
import { pollOptions, pollProblem } from "@/lib/communication-groups/chat";
import { FILE_ACCEPT, MAX_MESSAGE_FILES, fileProblem, fileSize, lmsRoleLabel, messageProblem } from "@/lib/communication-groups/rules";
import { formatDateTime } from "@/lib/format";
import { useBackendCapabilities } from "@/lib/queries/capabilities";
import { useEditMessage, useGroupMessages, useGroupReplies, useMessageAction, usePostMessage } from "@/lib/queries/communication-groups";
import { ConfirmDialog, btnPrimary, btnSecondary } from "@/app/admin/components/adminUi";
import { AvatarBadge } from "@/app/components/account/UserAvatar";
import Pagination from "@/app/components/ui/Pagination";
import { Alert, EmptyState, ErrorState, LoadingBlock } from "@/app/components/ui/feedback";
import { AttachmentLink, card, dim, field } from "./shared";
import { MemberCardDialog, MessageMenu, PollFields, PollView, Reactions, TagText, TagTextarea, UserName, chatAvatar, emptyPoll, type PollDraft } from "./ChatParts";

type Ctx = { group: GroupOverview; chat: boolean; onUser?: (userId: string) => void; onError: (t: string | null) => void };

const CHIPS: { value: GroupMessagesView; label: string; chat?: boolean }[] = [
  { value: "all", label: "All posts" },
  { value: "announcements", label: "Announcements" },
  { value: "pinned", label: "Pinned" },
  { value: "questions", label: "Questions", chat: true },
];

export function GroupDiscussion({ group, view }: { group: GroupOverview; view: "all" | "announcements" }) {
  const chat = hasFeature(useBackendCapabilities().detection, "groupChat");
  const [filter, setFilter] = useState<GroupMessagesView>(view);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [msg, setMsg] = useState<string | null>(null);
  // The open post: its id, and the copy clicked (the list's copy is used while it is on the page: fresh counts).
  const [opened, setOpened] = useState<{ id: string; copy: GroupMessage | null } | null>(null);
  const [cardUser, setCardUser] = useState<string | null>(null);
  const composerRef = useRef<HTMLTextAreaElement>(null);
  const threadRef = useRef<HTMLDivElement>(null);
  const list = useGroupMessages(group.id, { view: filter === "all" ? undefined : filter, search: search.trim() || undefined, page });
  const announcements = filter === "announcements";
  const mayWrite = announcements ? group.can.announce : group.can.post || group.can.announce;
  const open = opened ? list.data?.data.find((m) => m.id === opened.id) ?? opened.copy : null;
  const ctx: Ctx = { group, chat, onUser: chat ? setCardUser : undefined, onError: setMsg };

  const openThread = (m: GroupMessage) => {
    const id = m.parentId ?? m.id;
    setOpened((cur) => (cur?.id === id ? null : { id, copy: m.parentId ? null : m }));
    // Phones: the replies are below the list; bring them into view.
    requestAnimationFrame(() => { if (window.matchMedia("(max-width: 1023px)").matches) threadRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }); });
  };

  return (
    <div className="space-y-4" data-testid="group-chat">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Show">
          {CHIPS.filter((c) => !c.chat || chat).map((c) => (
            <button key={c.value} type="button" aria-pressed={filter === c.value}
              className={`rounded-full border px-4 py-1.5 text-sm font-semibold transition-colors ${filter === c.value ? "border-brand bg-brand text-white" : "border-slate-300 bg-white text-slate-700 hover:border-brand/60"}`}
              onClick={() => { setFilter(c.value); setPage(1); }} data-testid={`chat-filter-${c.value}`}>
              {c.label}
            </button>
          ))}
        </div>
        <div className="flex flex-1 flex-wrap items-center justify-end gap-2">
          <label className="relative block w-full sm:w-72">
            <span className="sr-only">Search messages</span>
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" aria-hidden="true" />
            <input className={`${field} mt-0 pl-9`} placeholder="Search messages" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
          </label>
          {mayWrite && (
            <button type="button" className={btnPrimary} onClick={() => { composerRef.current?.scrollIntoView({ behavior: "smooth", block: "center" }); composerRef.current?.focus(); }}>
              <SquarePen className="h-4 w-4" aria-hidden="true" /> New post
            </button>
          )}
        </div>
      </div>
      {!mayWrite && !announcements && group.can.reply && <Alert tone="info">In this group only the administrators start new topics. You can reply to theirs.</Alert>}
      {group.archived && <Alert tone="info">This group is archived: you can read it, but nobody can write in it.</Alert>}
      {msg && <Alert tone="error">{msg}</Alert>}

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
        <div className="min-w-0 space-y-4">
          {list.isPending ? <LoadingBlock /> : list.isError ? <ErrorState error={list.error} onRetry={() => list.refetch()} /> : !list.data.data.length ? (
            <EmptyState title={search ? "Nothing found" : announcements ? "No announcement yet" : "No posts yet"} description={!search && mayWrite ? "Write the first one below." : undefined} />
          ) : (
            <>
              <ul className={`space-y-4 ${dim(list.isPlaceholderData)}`} aria-busy={list.isPlaceholderData} data-testid="group-messages">
                {list.data.data.map((m) => (
                  <li key={m.id}><PostCard ctx={ctx} m={m} selected={opened?.id === (m.parentId ?? m.id)} onOpen={() => openThread(m)} /></li>
                ))}
              </ul>
              <Pagination page={page} totalPages={list.data.meta.totalPages} total={list.data.meta.total} pageSize={list.data.meta.limit} onPage={setPage} />
            </>
          )}
          {mayWrite && <Composer ctx={ctx} announcement={announcements} inputRef={composerRef} />}
        </div>
        <div ref={threadRef} className="min-w-0 scroll-mt-4 lg:sticky lg:top-4">
          {opened ? <Thread ctx={ctx} topicId={opened.id} topic={open} onClose={() => setOpened(null)} /> : (
            <div className={`${card} hidden text-center text-sm text-slate-600 lg:block`}>
              <MessageSquare className="mx-auto h-6 w-6 text-slate-400" aria-hidden="true" />
              <p className="mt-2">Open a post&apos;s replies to read and answer them here.</p>
            </div>
          )}
        </div>
      </div>
      {cardUser && <MemberCardDialog groupId={group.id} userId={cardUser} onClose={() => setCardUser(null)} />}
    </div>
  );
}

/** Author line: picture, @username (opens the card), LMS role, time, "Edited". */
function Byline({ ctx, m, small = false }: { ctx: Ctx; m: GroupMessage; small?: boolean }) {
  return (
    <div className="flex min-w-0 items-start gap-3">
      <AvatarBadge user={chatAvatar(m.author)} size={small ? "sm" : "md"} />
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
          <UserName person={m.author} onOpen={ctx.onUser} className={small ? "text-sm" : "text-[15px]"} />
          {m.author.role && !small && <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700">{lmsRoleLabel(m.author.role)}</span>}
        </div>
        <p className="font-mono text-xs text-slate-500">
          <time dateTime={m.createdAt}>{formatDateTime(m.createdAt)}</time>{m.editedAt ? " · Edited" : ""}
        </p>
      </div>
    </div>
  );
}

/** A post in the list (a reply too, in search results: it opens its topic). */
function PostCard({ ctx, m, selected, onOpen }: { ctx: Ctx; m: GroupMessage; selected: boolean; onOpen: () => void }) {
  const { group, chat, onError } = ctx;
  const [editing, setEditing] = useState(false);
  const who = m.author.username ? `@${m.author.username}` : "a former member";
  return (
    <article className={`rounded-2xl bg-white p-4 shadow-sm sm:p-5 ${selected ? "ring-2 ring-brand" : "ring-1 ring-slate-200"}`} aria-label={`Post by ${who}`} data-testid="chat-topic">
      <div className="flex items-start justify-between gap-2">
        <Byline ctx={ctx} m={m} />
        <div className="flex flex-shrink-0 flex-wrap items-center justify-end gap-1.5">
          <Tags m={m} />
          <Actions ctx={ctx} m={m} onEdit={() => setEditing(true)} />
        </div>
      </div>
      <Body ctx={ctx} m={m} editing={editing} onEditing={setEditing} />
      {chat && m.poll && <PollView groupId={group.id} messageId={m.id} poll={m.poll} onError={onError} />}
      {m.attachments.length > 0 && <div className="mt-3 flex flex-wrap gap-2">{m.attachments.map((a) => <AttachmentLink key={a.id} groupId={group.id} messageId={m.id} file={a} onError={onError} />)}</div>}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3">
        {chat ? <Reactions groupId={group.id} messageId={m.id} reactions={m.reactions ?? []} canReact={!!m.can.react} onError={onError} /> : <span />}
        <button type="button" onClick={onOpen} aria-expanded={selected}
          className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-sm font-semibold ${selected ? "border-brand bg-brand text-white" : "border-slate-300 bg-white text-slate-800 hover:border-brand/60"}`}
          data-testid="chat-open-replies">
          <MessageSquare className="h-4 w-4" aria-hidden="true" />
          {m.parentId ? "Open the topic" : m.replyCount ? `${m.replyCount} repl${m.replyCount === 1 ? "y" : "ies"}` : "Reply"}{selected ? " · open" : ""}
        </button>
      </div>
    </article>
  );
}

function Tags({ m }: { m: GroupMessage }) {
  const pill = "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold";
  return (
    <>
      {m.isAnnouncement && <span className={`${pill} bg-amber-400 text-brand-950`}><Megaphone className="h-3 w-3" aria-hidden="true" /> Announcement</span>}
      {m.isQuestion && <span className={`${pill} bg-sky-100 text-sky-900`}><HelpCircle className="h-3 w-3" aria-hidden="true" /> Question</span>}
      {m.pinned && <span className={`${pill} bg-slate-100 text-slate-700`}><Pin className="h-3 w-3" aria-hidden="true" /> Pinned</span>}
      {m.hidden && <span className={`${pill} bg-rose-50 text-rose-800`}>Hidden from members</span>}
    </>
  );
}

/** The text, its editor, or the placeholder of a removed message. */
function Body({ ctx, m, editing, onEditing }: { ctx: Ctx; m: GroupMessage; editing: boolean; onEditing: (on: boolean) => void }) {
  const edit = useEditMessage(ctx.group.id);
  const [text, setText] = useState(m.body ?? "");
  if (editing) {
    return (
      <div className="mt-3 space-y-2">
        <TagTextarea groupId={ctx.group.id} value={text} onChange={setText} allowAll={ctx.group.can.moderate} tags={ctx.chat} placeholder="Your message" label="Edit your message" minHeight="min-h-[70px]" />
        <div className="flex justify-end gap-2">
          <button type="button" className={btnSecondary} onClick={() => { onEditing(false); setText(m.body ?? ""); }}>Cancel</button>
          <button type="button" className={btnPrimary} disabled={edit.isPending} onClick={async () => {
            const problem = messageProblem(text);
            if (problem) { ctx.onError(problem); return; }
            try { await edit.mutateAsync({ messageId: m.id, body: text }); onEditing(false); ctx.onError(null); } catch (e) { ctx.onError(errorMessage(e)); }
          }}>Save</button>
        </div>
      </div>
    );
  }
  if (m.body === null) {
    return (
      <p className="mt-3 flex items-center gap-2 rounded-lg border border-dashed border-slate-300 px-3 py-2 text-sm italic text-slate-500" data-testid="chat-removed">
        <Trash2 className="h-4 w-4 flex-shrink-0" aria-hidden="true" />
        {m.deleted ? `${m.author.username ? `@${m.author.username}` : "A former member"}'s message was deleted.` : "This message was hidden by a moderator."}
      </p>
    );
  }
  return <div className="mt-3"><TagText m={m} onUser={ctx.onUser} /></div>;
}

/** The "⋯" menu: edit, pin, hide, report, delete — as the backend allows. */
function Actions({ ctx, m, onEdit }: { ctx: Ctx; m: GroupMessage; onEdit: () => void }) {
  const act = useMessageAction(ctx.group.id);
  const [confirm, setConfirm] = useState<"delete" | "report" | null>(null);
  const run = async (action: "pin" | "unpin" | "hide" | "unhide") => { ctx.onError(null); try { await act.mutateAsync({ messageId: m.id, action }); } catch (e) { ctx.onError(errorMessage(e)); } };
  const icon = "h-4 w-4";
  const items = [
    ...(m.can.edit ? [{ label: "Edit", icon: <Pencil className={icon} aria-hidden="true" />, onClick: onEdit }] : []),
    ...(m.can.pin ? [{ label: m.pinned ? "Unpin" : "Pin", icon: m.pinned ? <PinOff className={icon} aria-hidden="true" /> : <Pin className={icon} aria-hidden="true" />, onClick: () => run(m.pinned ? "unpin" : "pin") }] : []),
    ...(m.can.hide ? [{ label: m.hidden ? "Show again" : "Hide", icon: <EyeOff className={icon} aria-hidden="true" />, onClick: () => run(m.hidden ? "unhide" : "hide") }] : []),
    ...(m.can.report ? [{ label: "Report", icon: <Flag className={icon} aria-hidden="true" />, onClick: () => setConfirm("report") }] : []),
    ...(m.can.delete ? [{ label: "Delete", icon: <Trash2 className={icon} aria-hidden="true" />, onClick: () => setConfirm("delete"), danger: true }] : []),
  ];
  return (
    <>
      <MessageMenu items={items} />
      {confirm === "delete" && (
        <ConfirmDialog title="Delete this message?" body={m.mine ? "Your message and its files are removed for everyone. Replies stay." : "The message and its files are removed for everyone. This is recorded."} confirmLabel="Delete" tone="danger"
          onConfirm={() => act.mutateAsync({ messageId: m.id, action: "delete" })} onClose={() => setConfirm(null)} />
      )}
      {confirm === "report" && (
        <ConfirmDialog title="Report this message?" body="The group's moderators will look at it. Tell them briefly what is wrong." confirmLabel="Report"
          note={{ label: "What is wrong", required: true, min: 3, max: 500 }} onConfirm={(reason) => act.mutateAsync({ messageId: m.id, action: "report", reason })} onClose={() => setConfirm(null)} />
      )}
    </>
  );
}

/** The open post's replies: the post at the top, the replies oldest first, a reply box (Enter sends). */
function Thread({ ctx, topicId, topic, onClose }: { ctx: Ctx; topicId: string; topic: GroupMessage | null; onClose: () => void }) {
  const replies = useGroupReplies(ctx.group.id, topicId, true);
  const [draft, setDraft] = useState("");
  const box = useRef<HTMLTextAreaElement>(null);
  const replyTo = (username: string | null) => {
    if (!username) return;
    setDraft((d) => (d.includes(`@${username}`) ? d : `@${username} ${d}`));
    box.current?.focus();
  };
  const count = topic?.replyCount ?? replies.data?.meta.total ?? 0;
  return (
    <section className="overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-slate-200" aria-label="Replies" data-testid="chat-thread">
      <header className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
        <h2 className="flex items-center gap-2 text-lg font-extrabold text-brand-950">Replies <span className="rounded-full bg-brand/10 px-2 py-0.5 font-mono text-xs text-brand">{count}</span></h2>
        <button type="button" className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800" aria-label="Close the replies" onClick={onClose}><X className="h-5 w-5" /></button>
      </header>
      {topic && (
        <div className="border-b border-slate-100 bg-slate-50 px-5 py-3 text-sm">
          <div className="flex items-center justify-between gap-2">
            <UserName person={topic.author} onOpen={ctx.onUser} className="text-sm" />
            <span className="font-mono text-xs text-slate-500">{topic.isAnnouncement ? "Announcement" : topic.isQuestion ? "Question" : "Post"}</span>
          </div>
          <p className="mt-1 line-clamp-2 text-slate-700">{topic.body ?? "This message was removed."}</p>
        </div>
      )}
      <div className="max-h-[60vh] overflow-y-auto px-5 py-2">
        {replies.isPending ? <LoadingBlock /> : replies.isError ? <ErrorState error={replies.error} onRetry={() => replies.refetch()} /> : !replies.data.data.length ? (
          <p className="py-6 text-center text-sm text-slate-500">No replies yet. Be the first to answer.</p>
        ) : replies.data.data.map((r) => <ReplyItem key={r.id} ctx={ctx} r={r} onReplyTo={replyTo} />)}
      </div>
      {ctx.group.can.reply && !topic?.deleted ? (
        <div className="border-t border-slate-100 px-5 py-4">
          <Composer ctx={ctx} parentId={topicId} value={draft} onValue={setDraft} inputRef={box} />
        </div>
      ) : null}
    </section>
  );
}

function ReplyItem({ ctx, r, onReplyTo }: { ctx: Ctx; r: GroupMessage; onReplyTo: (username: string | null) => void }) {
  const [editing, setEditing] = useState(false);
  if (r.body === null) {
    return (
      <p className="my-2 flex items-center gap-2 rounded-lg border border-dashed border-slate-300 bg-slate-50 px-3 py-2 text-sm italic text-slate-500" data-testid="chat-removed">
        <AvatarBadge user={chatAvatar(r.author)} size="xs" />
        <Trash2 className="h-4 w-4 flex-shrink-0" aria-hidden="true" />
        <span className="flex-1">{r.deleted ? `${r.author.username ? `@${r.author.username}` : "A former member"} deleted this message` : "Hidden by a moderator"}</span>
        <time className="font-mono text-xs not-italic" dateTime={r.createdAt}>{formatDateTime(r.createdAt)}</time>
      </p>
    );
  }
  return (
    <article className="py-3" aria-label={`Reply by ${r.author.username ? `@${r.author.username}` : "a former member"}`} data-testid="chat-reply">
      <div className="flex items-start justify-between gap-2">
        <Byline ctx={ctx} m={r} small />
        <Actions ctx={ctx} m={r} onEdit={() => setEditing(true)} />
      </div>
      <div className="ml-12">
        <Body ctx={ctx} m={r} editing={editing} onEditing={setEditing} />
        {r.attachments.length > 0 && <div className="mt-2 flex flex-wrap gap-2">{r.attachments.map((a) => <AttachmentLink key={a.id} groupId={ctx.group.id} messageId={r.id} file={a} onError={ctx.onError} />)}</div>}
        <div className="mt-2 flex flex-wrap items-center gap-3">
          {ctx.group.can.reply && <button type="button" className="text-[13px] font-semibold text-brand hover:underline" onClick={() => onReplyTo(r.author.username)}>↩ Reply</button>}
          {ctx.chat && <Reactions groupId={ctx.group.id} messageId={r.id} reactions={r.reactions ?? []} canReact={!!r.can.react} onError={ctx.onError} />}
        </div>
      </div>
    </article>
  );
}

/** Write a post, an announcement or a reply: @tags, up to five files, and (posts) a question mark or a choice question. */
function Composer({ ctx, announcement = false, parentId, value, onValue, inputRef }: {
  ctx: Ctx; announcement?: boolean; parentId?: string; value?: string; onValue?: (v: string) => void; inputRef?: React.RefObject<HTMLTextAreaElement | null>;
}) {
  const { group, chat } = ctx;
  const post = usePostMessage(group.id);
  const [ownBody, setOwnBody] = useState("");
  const body = value ?? ownBody;
  const setBody = onValue ?? setOwnBody;
  const [files, setFiles] = useState<GroupAttachment[]>([]);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const reply = !!parentId;
  // Announcements: only a group administrator; a member who may not start topics can still announce when allowed.
  const canAnnounce = !reply && group.can.announce;
  const canTopic = !reply && group.can.post;
  const [asAnnouncement, setAsAnnouncement] = useState(announcement || (canAnnounce && !canTopic));
  const [asQuestion, setAsQuestion] = useState(false);
  const [poll, setPoll] = useState<PollDraft | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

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
    if (fileInput.current) fileInput.current.value = "";
  }
  async function send() {
    if (post.isPending) return;
    const closesAt = poll?.closesAt ? new Date(poll.closesAt).toISOString() : null;
    const problem = messageProblem(body) ?? (poll ? pollProblem(poll.question, poll.options, closesAt) : null);
    if (problem) { setError(problem); return; }
    setError(null);
    try {
      await post.mutateAsync({
        body, parentId, attachmentIds: files.map((f) => f.id),
        isAnnouncement: !reply && asAnnouncement ? true : undefined,
        isQuestion: !reply && chat && asQuestion && !asAnnouncement ? true : undefined,
        poll: poll ? { question: poll.question, options: pollOptions(poll.options), allowMultiple: poll.allowMultiple, closesAt } : undefined,
      });
      setBody(""); setFiles([]); setPoll(null); setAsQuestion(false);
    } catch (e) { setError(errorMessage(e)); }
  }

  return (
    <div className={reply ? "space-y-2" : `${card} space-y-3`} data-testid={reply ? "chat-reply-box" : "chat-composer"}>
      <TagTextarea
        groupId={group.id} value={body} onChange={setBody} allowAll={group.can.moderate} tags={chat} inputRef={inputRef}
        placeholder={reply ? "Reply, or type @ to tag someone…" : chat ? "Share an update, ask a question, or type @ to tag someone…" : "Share an update or ask a question…"}
        label={reply ? "Your reply" : "Your message"} onEnter={reply ? send : undefined} minHeight={reply ? "min-h-[44px]" : "min-h-[84px]"}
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
      {poll && <PollFields value={poll} onChange={setPoll} />}
      {error && <Alert tone="error">{error}</Alert>}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <input ref={fileInput} type="file" multiple accept={FILE_ACCEPT} className="hidden" onChange={(e) => add(e.target.files)} />
        <button type="button" className="inline-flex items-center gap-1 text-sm font-semibold text-slate-600 hover:text-slate-900 disabled:opacity-50" disabled={uploading || files.length >= MAX_MESSAGE_FILES} onClick={() => fileInput.current?.click()}>
          <Paperclip className="h-4 w-4" aria-hidden="true" /> {uploading ? "Uploading…" : "Attach"}
        </button>
        {canAnnounce && canTopic && (
          <label className="flex items-center gap-1.5 text-sm text-slate-700"><input type="checkbox" checked={asAnnouncement} onChange={(e) => { setAsAnnouncement(e.target.checked); if (e.target.checked) setAsQuestion(false); }} /> Announcement</label>
        )}
        {canTopic && chat && !asAnnouncement && (
          <label className="flex items-center gap-1.5 text-sm text-slate-700"><input type="checkbox" checked={asQuestion} onChange={(e) => setAsQuestion(e.target.checked)} /> This is a question</label>
        )}
        {!reply && chat && group.can.moderate && (
          <button type="button" className="inline-flex items-center gap-1 text-sm font-semibold text-brand hover:underline" onClick={() => setPoll((p) => (p ? null : emptyPoll()))} aria-expanded={!!poll} data-testid="chat-add-poll">
            {poll ? "Remove the choice question" : "+ Add a choice question"}
          </button>
        )}
        <span className="flex-1" />
        {reply && <span className="hidden text-xs text-slate-500 sm:inline">Enter to send · Shift+Enter for a new line</span>}
        <button type="button" className={btnPrimary} disabled={post.isPending || uploading} onClick={send} data-testid={reply ? "chat-send-reply" : "chat-post"}>
          <Send className="h-4 w-4" aria-hidden="true" /> {post.isPending ? "Sending…" : reply ? "Send" : asAnnouncement ? "Publish" : "Post"}
        </button>
      </div>
    </div>
  );
}
