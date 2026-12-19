"use client";

/**
 * Group chat (owner 2026-12-19): the pieces of a group's discussion — a username that opens the member's card, a
 * message's text with its @tags, reactions, a choice question (answer, results, close, edit, who chose what), the
 * choice-question editor, the "⋯" menu and a text box that suggests members after "@".
 */
import Link from "next/link";
import { useEffect, useId, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type ReactNode } from "react";
import { BarChart3, CheckCircle2, Circle, Download, ListChecks, MoreHorizontal, Plus, SmilePlus, Square, SquareCheck, X } from "lucide-react";
import { errorMessage } from "@/lib/api/errors";
import { saveFile } from "@/lib/api/client";
import type { GroupMessage, GroupPerson, GroupPoll, GroupReaction } from "@/lib/api/communication-groups";
import { POLL, REACTIONS, insertTag, percent, pollStatus, reactionOf, tagBeingTyped, votersCsv, withTags } from "@/lib/communication-groups/chat";
import { GROUP_ROLE_LABEL, lmsRoleLabel } from "@/lib/communication-groups/rules";
import { formatDate, formatDateTime } from "@/lib/format";
import { useGroupMembers, useMemberCard, usePollAction, usePollVoters, useReact } from "@/lib/queries/communication-groups";
import { ConfirmDialog, Modal, btnPrimary, btnSecondary } from "@/app/admin/components/adminUi";
import { AvatarBadge } from "@/app/components/account/UserAvatar";
import { Alert, ErrorState, LoadingBlock } from "@/app/components/ui/feedback";
import { GroupRoleBadge, field } from "./shared";

/** A person as the chat shows them: the picture, or the first letter of the username (never the name). */
export function chatAvatar(p: Pick<GroupPerson, "id" | "username" | "avatarUrl">) {
  return { id: p.id ?? p.username ?? "former", username: p.username ?? "", firstName: p.username ?? "?", lastName: "", avatarUrl: p.avatarUrl };
}

/** "@username" that opens the member's card ("Former member" for an account that left the LMS). */
export function UserName({ person, onOpen, className = "" }: { person: Pick<GroupPerson, "id" | "username">; onOpen?: (userId: string) => void; className?: string }) {
  if (!person.username || !person.id) return <span className={`font-semibold text-slate-500 ${className}`}>Former member</span>;
  if (!onOpen) return <span className={`font-semibold text-slate-900 ${className}`}>@{person.username}</span>;
  const id = person.id;
  return (
    <button type="button" className={`font-semibold text-slate-900 hover:text-brand hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-brand ${className}`} onClick={() => onOpen(id)} data-testid="chat-username">
      @{person.username}
    </button>
  );
}

/** A message's text: tagged members open their card; @all is highlighted. */
export function TagText({ m, onUser }: { m: Pick<GroupMessage, "body" | "mentions" | "mentionsAll">; onUser?: (userId: string) => void }) {
  const parts = withTags(m.body ?? "", m.mentions, m.mentionsAll);
  return (
    <p className="whitespace-pre-wrap break-words text-[15px] leading-relaxed text-slate-800" data-testid="chat-body">
      {parts.map((p, i) => {
        if (!p.tag) return <span key={i}>{p.text}</span>;
        const cls = "rounded-md bg-brand/10 px-1 font-semibold text-brand";
        const userId = p.tag.userId;
        return userId && onUser
          ? <button key={i} type="button" className={`${cls} hover:underline`} onClick={() => onUser(userId)}>{p.text}</button>
          : <span key={i} className={cls}>{p.text}</span>;
      })}
    </p>
  );
}

/** The reactions under a message: tap one to add or remove yours; "+" offers the others. */
export function Reactions({ groupId, messageId, reactions, canReact, onError }: { groupId: string; messageId: string; reactions: GroupReaction[]; canReact: boolean; onError: (t: string | null) => void }) {
  const react = useReact(groupId);
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useOutside(box, open, () => setOpen(false));
  const toggle = async (type: GroupReaction["type"], on: boolean) => {
    setOpen(false);
    onError(null);
    try { await react.mutateAsync({ messageId, type, on }); } catch (e) { onError(errorMessage(e)); }
  };
  if (!reactions.length && !canReact) return null;
  return (
    <div ref={box} className="relative flex flex-wrap items-center gap-1.5" data-testid="chat-reactions">
      {reactions.map((r) => {
        const def = reactionOf(r.type);
        const cls = `inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[13px] ${r.mine ? "border-brand/40 bg-brand/10 font-semibold text-brand" : "border-slate-300 bg-white text-slate-700"}`;
        return canReact ? (
          <button key={r.type} type="button" className={`${cls} hover:border-brand/60`} aria-pressed={r.mine} aria-label={`${def.label}: ${r.count}${r.mine ? ", including you" : ""}`}
            disabled={react.isPending} onClick={() => toggle(r.type, !r.mine)}>
            <span aria-hidden="true">{def.emoji}</span> {r.count}
          </button>
        ) : (
          <span key={r.type} className={cls} aria-label={`${def.label}: ${r.count}`}><span aria-hidden="true">{def.emoji}</span> {r.count}</span>
        );
      })}
      {canReact && (
        <button type="button" className="inline-flex items-center rounded-full border border-slate-300 bg-white px-2 py-0.5 text-slate-600 hover:border-brand/60 hover:text-brand"
          aria-label="Add a reaction" aria-expanded={open} onClick={() => setOpen((o) => !o)} data-testid="chat-react-add">
          <SmilePlus className="h-4 w-4" aria-hidden="true" />
        </button>
      )}
      {open && (
        <div role="menu" className="absolute bottom-full left-0 z-20 mb-1 flex gap-1 rounded-full bg-white p-1 shadow-lg ring-1 ring-slate-200">
          {REACTIONS.map((r) => {
            const mine = reactions.some((x) => x.type === r.type && x.mine);
            return (
              <button key={r.type} type="button" role="menuitem" title={r.label} aria-label={r.label} className={`rounded-full px-2 py-1 text-lg hover:bg-slate-100 ${mine ? "bg-brand/10" : ""}`}
                onClick={() => toggle(r.type, !mine)} data-testid={`chat-react-${r.type}`}>
                <span aria-hidden="true">{r.emoji}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

/** A choice question: answer (one or several), live counts, and — for its author and moderators — close, edit, who chose what. */
export function PollView({ groupId, messageId, poll, onError }: { groupId: string; messageId: string; poll: GroupPoll; onError: (t: string | null) => void }) {
  const action = usePollAction(groupId);
  const [confirmClose, setConfirmClose] = useState(false);
  const [editing, setEditing] = useState(false);
  const [voters, setVoters] = useState(false);
  const mine = poll.options.filter((o) => o.mine).map((o) => o.id);
  const status = pollStatus(poll, formatDateTime);
  const run = async (a: Parameters<typeof action.mutateAsync>[0]) => {
    onError(null);
    try { await action.mutateAsync(a); } catch (e) { onError(errorMessage(e)); }
  };
  const choose = (optionId: string) => {
    if (!poll.can.vote || action.isPending) return;
    if (!poll.allowMultiple) return run({ messageId, action: "vote", optionIds: [optionId] });
    const next = mine.includes(optionId) ? mine.filter((x) => x !== optionId) : [...mine, optionId];
    return next.length ? run({ messageId, action: "vote", optionIds: next }) : run({ messageId, action: "unvote" });
  };

  return (
    <section className="mt-4 rounded-xl border border-brand/20 bg-brand/[0.04] p-3.5 sm:p-4" aria-label={`Choice question: ${poll.question}`} data-testid="chat-poll">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900"><ListChecks className="h-4 w-4 text-brand" aria-hidden="true" /> {poll.question}</h3>
        <span className="font-mono text-xs text-slate-600">{poll.voterCount} answered{status ? ` · ${status}` : ""}</span>
      </div>
      <p className="mt-1 text-xs text-slate-600">{poll.open ? (poll.allowMultiple ? "Choose one or more." : "Choose one.") : "This question is closed."}</p>
      <ul className="mt-3 grid gap-2 sm:grid-cols-2">
        {poll.options.map((o) => {
          const pct = percent(o.count, poll.voterCount);
          const Icon = poll.allowMultiple ? (o.mine ? SquareCheck : Square) : o.mine ? CheckCircle2 : Circle;
          return (
            <li key={o.id}>
              <button type="button" disabled={!poll.can.vote || action.isPending} onClick={() => choose(o.id)}
                role={poll.allowMultiple ? "checkbox" : "radio"} aria-checked={o.mine}
                className={`relative flex w-full items-center justify-between gap-2 overflow-hidden rounded-lg border-2 bg-white px-3 py-2.5 text-left text-sm font-semibold transition-colors disabled:cursor-default ${o.mine ? "border-brand text-brand" : "border-slate-200 text-slate-800 enabled:hover:border-brand/50"}`}
                data-testid="chat-poll-option">
                {/* The share as a bar: an SVG width (the CSP blocks inline style attributes). */}
                <svg className="absolute inset-0 h-full w-full" preserveAspectRatio="none" aria-hidden="true"><rect width={`${pct}%`} height="100%" className="fill-brand/10" /></svg>
                <span className="relative flex min-w-0 items-center gap-2"><Icon className="h-4 w-4 flex-shrink-0" aria-hidden="true" /><span className="truncate">{o.label}</span></span>
                <span className="relative flex-shrink-0 font-mono text-xs">{o.count}{poll.voterCount ? ` · ${pct}%` : ""}</span>
              </button>
            </li>
          );
        })}
      </ul>
      <div className="mt-3 flex flex-wrap gap-3 text-[13px]">
        {poll.can.vote && mine.length > 0 && <button type="button" className="font-semibold text-slate-600 hover:text-slate-900 hover:underline" onClick={() => run({ messageId, action: "unvote" })}>Take back my answer</button>}
        {poll.can.seeVoters && <button type="button" className="inline-flex items-center gap-1 font-semibold text-brand hover:underline" onClick={() => setVoters(true)}><BarChart3 className="h-3.5 w-3.5" aria-hidden="true" /> Who chose what</button>}
        {poll.can.editOptions && <button type="button" className="font-semibold text-slate-600 hover:text-slate-900 hover:underline" onClick={() => setEditing(true)}>Edit question</button>}
        {poll.can.close && <button type="button" className="font-semibold text-slate-600 hover:text-slate-900 hover:underline" onClick={() => setConfirmClose(true)}>Close question</button>}
      </div>
      {confirmClose && (
        <ConfirmDialog title="Close this question?" body="Nobody can answer or change their answer after this. The results stay visible." confirmLabel="Close question"
          onConfirm={() => action.mutateAsync({ messageId, action: "close" })} onClose={() => setConfirmClose(false)} />
      )}
      {editing && <PollEditDialog groupId={groupId} messageId={messageId} poll={poll} onClose={() => setEditing(false)} />}
      {voters && <VotersDialog groupId={groupId} messageId={messageId} onClose={() => setVoters(false)} />}
    </section>
  );
}

export interface PollDraft { question: string; options: string[]; allowMultiple: boolean; closesAt: string }
export const emptyPoll = (): PollDraft => ({ question: "", options: ["", ""], allowMultiple: false, closesAt: "" });

/** The choice-question fields: the question, 2 to 10 options, one or several answers, an optional closing time. */
export function PollFields({ value, onChange }: { value: PollDraft; onChange: (v: PollDraft) => void }) {
  const id = useId();
  const setOption = (i: number, text: string) => onChange({ ...value, options: value.options.map((o, j) => (j === i ? text : o)) });
  return (
    <fieldset className="space-y-3 rounded-xl border border-brand/20 bg-brand/[0.03] p-3" data-testid="chat-poll-editor">
      <legend className="px-1 text-sm font-bold text-slate-900">Choice question</legend>
      <label className="block text-sm font-semibold text-slate-700" htmlFor={`${id}-q`}>Question</label>
      <input id={`${id}-q`} className={`${field} mt-0`} value={value.question} maxLength={POLL.questionMax} placeholder="For example: Which camp are you attending?"
        onChange={(e) => onChange({ ...value, question: e.target.value })} />
      <div className="space-y-2">
        <span className="block text-sm font-semibold text-slate-700">Options</span>
        {value.options.map((o, i) => (
          <div key={i} className="flex items-center gap-2">
            <input className={`${field} mt-0`} value={o} maxLength={POLL.optionMax} placeholder={`Option ${i + 1}`} aria-label={`Option ${i + 1}`} onChange={(e) => setOption(i, e.target.value)} />
            {value.options.length > POLL.minOptions && (
              <button type="button" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-800" aria-label={`Remove option ${i + 1}`}
                onClick={() => onChange({ ...value, options: value.options.filter((_, j) => j !== i) })}><X className="h-4 w-4" /></button>
            )}
          </div>
        ))}
        {value.options.length < POLL.maxOptions && (
          <button type="button" className="inline-flex items-center gap-1 text-sm font-semibold text-brand hover:underline" onClick={() => onChange({ ...value, options: [...value.options, ""] })}>
            <Plus className="h-4 w-4" aria-hidden="true" /> Add option
          </button>
        )}
      </div>
      <label className="flex items-center gap-2 text-sm text-slate-700">
        <input type="checkbox" checked={value.allowMultiple} onChange={(e) => onChange({ ...value, allowMultiple: e.target.checked })} /> Members can choose more than one option
      </label>
      <label className="block text-sm text-slate-700">
        <span className="font-semibold">Close automatically</span> <span className="text-slate-500">(optional)</span>
        <input type="datetime-local" className={field} value={value.closesAt} onChange={(e) => onChange({ ...value, closesAt: e.target.value })} />
      </label>
    </fieldset>
  );
}

/** Change a question nobody has answered yet. */
function PollEditDialog({ groupId, messageId, poll, onClose }: { groupId: string; messageId: string; poll: GroupPoll; onClose: () => void }) {
  const action = usePollAction(groupId);
  const [draft, setDraft] = useState<PollDraft>({
    question: poll.question, options: poll.options.map((o) => o.label), allowMultiple: poll.allowMultiple, closesAt: poll.closesAt ? toLocalInput(poll.closesAt) : "",
  });
  const [error, setError] = useState<string | null>(null);
  return (
    <Modal title="Edit the question" onClose={onClose}>
      <div className="space-y-4">
        <PollFields value={draft} onChange={setDraft} />
        {error && <Alert tone="error">{error}</Alert>}
        <div className="flex justify-end gap-2">
          <button type="button" className={btnSecondary} onClick={onClose}>Cancel</button>
          <button type="button" className={btnPrimary} disabled={action.isPending} onClick={async () => {
            setError(null);
            try {
              await action.mutateAsync({ messageId, action: "edit", edit: { question: draft.question, options: draft.options.filter((o) => o.trim()), allowMultiple: draft.allowMultiple, closesAt: draft.closesAt ? new Date(draft.closesAt).toISOString() : null } });
              onClose();
            } catch (e) { setError(errorMessage(e)); }
          }}>Save</button>
        </div>
      </div>
    </Modal>
  );
}

/** Who chose what, with a CSV download. */
function VotersDialog({ groupId, messageId, onClose }: { groupId: string; messageId: string; onClose: () => void }) {
  const q = usePollVoters(groupId, messageId);
  return (
    <Modal title="Who chose what" onClose={onClose} wide>
      {q.isPending ? <LoadingBlock /> : q.isError ? <ErrorState error={q.error} onRetry={() => q.refetch()} /> : (
        <div className="space-y-4" data-testid="chat-poll-voters">
          <p className="text-sm text-slate-700"><span className="font-semibold">{q.data.question}</span> · {q.data.voterCount} answered</p>
          {q.data.options.map((o) => (
            <section key={o.id}>
              <h3 className="text-sm font-bold text-slate-900">{o.label} <span className="font-mono text-xs font-normal text-slate-600">({o.count})</span></h3>
              {o.voters.length ? (
                <ul className="mt-1 flex flex-wrap gap-2">
                  {o.voters.map((v) => (
                    <li key={`${o.id}-${v.id}`} className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 py-0.5 pl-0.5 pr-2.5 text-[13px]">
                      <AvatarBadge user={chatAvatar(v)} size="xs" /> {v.username ? `@${v.username}` : "Former member"}
                    </li>
                  ))}
                </ul>
              ) : <p className="mt-1 text-[13px] text-slate-500">Nobody yet.</p>}
            </section>
          ))}
          <div className="flex justify-end">
            <button type="button" className={btnSecondary} onClick={() => {
              const csv = votersCsv(q.data.options);
              saveFile({ blob: new Blob([csv], { type: "text/csv;charset=utf-8" }), filename: "choice-question-answers.csv" });
            }}><Download className="h-4 w-4" aria-hidden="true" /> Download (CSV)</button>
          </div>
        </div>
      )}
    </Modal>
  );
}

/** A member's card (click a username): what the backend lets the viewer see. */
export function MemberCardDialog({ groupId, userId, onClose }: { groupId: string; userId: string; onClose: () => void }) {
  const q = useMemberCard(groupId, userId);
  return (
    <Modal title="Member" onClose={onClose}>
      {q.isPending ? <LoadingBlock /> : q.isError ? <ErrorState error={q.error} onRetry={() => q.refetch()} /> : (
        <div className="space-y-4" data-testid="chat-member-card">
          <div className="flex items-center gap-4">
            <AvatarBadge user={chatAvatar(q.data)} size="lg" />
            <div className="min-w-0">
              <p className="truncate text-lg font-bold text-slate-900">{q.data.username ? `@${q.data.username}` : "Former member"}</p>
              <p className="mt-0.5 flex flex-wrap items-center gap-2 text-sm text-slate-600">
                {q.data.role && <span>{lmsRoleLabel(q.data.role)}</span>}
                {q.data.groupRole !== "MEMBER" && <GroupRoleBadge role={q.data.groupRole} />}
              </p>
            </div>
          </div>
          <dl className="grid grid-cols-2 gap-3 text-sm">
            <Fact label="In this group">{GROUP_ROLE_LABEL[q.data.groupRole]}</Fact>
            <Fact label="Member since">{formatDate(q.data.memberSince)}</Fact>
            <Fact label="Messages">{q.data.messageCount}</Fact>
            {q.data.details && (
              <>
                <Fact label="Full name">{q.data.details.fullName || "—"}</Fact>
                <Fact label="School">{q.data.details.school ?? "—"}</Fact>
                {q.data.details.gradeLevel && <Fact label="Grade">{q.data.details.gradeLevel}</Fact>}
              </>
            )}
          </dl>
          {q.data.details && <p className="text-xs text-slate-500">You see the full name and school because you manage or moderate this group.</p>}
          {q.data.accountLink && <Link href={q.data.accountLink} className={`${btnSecondary} w-full justify-center`}>Open the account</Link>}
        </div>
      )}
    </Modal>
  );
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="rounded-lg bg-slate-50 px-3 py-2">
      <dt className="text-xs font-semibold text-slate-500">{label}</dt>
      <dd className="mt-0.5 font-semibold text-slate-900">{children}</dd>
    </div>
  );
}

/** The "⋯" menu of a message: the actions the backend allows. */
export function MessageMenu({ items }: { items: { label: string; icon: ReactNode; onClick: () => void; danger?: boolean }[] }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useOutside(box, open, () => setOpen(false));
  if (!items.length) return null;
  return (
    <div ref={box} className="relative">
      <button type="button" className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800" aria-label="Message actions" aria-haspopup="menu" aria-expanded={open}
        onClick={() => setOpen((o) => !o)} onKeyDown={(e) => { if (e.key === "Escape") setOpen(false); }} data-testid="chat-menu">
        <MoreHorizontal className="h-5 w-5" aria-hidden="true" />
      </button>
      {open && (
        <ul role="menu" className="absolute right-0 top-full z-20 mt-1 min-w-[11rem] rounded-xl bg-white p-1 shadow-lg ring-1 ring-slate-200" onKeyDown={(e) => { if (e.key === "Escape") setOpen(false); }}>
          {items.map((it) => (
            <li key={it.label} role="none">
              <button type="button" role="menuitem" className={`flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm hover:bg-slate-100 ${it.danger ? "text-rose-700" : "text-slate-700"}`}
                onClick={() => { setOpen(false); it.onClick(); }}>
                {it.icon} {it.label}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/**
 * A text box that suggests the group's members after "@" (and @all for moderators). Arrow keys choose, Enter or Tab
 * inserts; `onEnter` (a reply box) sends on Enter while no suggestion is open — Shift+Enter starts a new line.
 */
export function TagTextarea({
  groupId, value, onChange, allowAll, tags, placeholder, label, onEnter, minHeight = "min-h-[80px]", inputRef,
}: {
  groupId: string; value: string; onChange: (v: string) => void; allowAll: boolean; tags: boolean; placeholder: string; label: string;
  onEnter?: () => void; minHeight?: string; inputRef?: React.RefObject<HTMLTextAreaElement | null>;
}) {
  const own = useRef<HTMLTextAreaElement>(null);
  const ref = inputRef ?? own;
  const [caret, setCaret] = useState(0);
  const [active, setActive] = useState(0);
  const [dismissed, setDismissed] = useState<string | null>(null);
  const typing = tags ? tagBeingTyped(value, caret) : null;
  const query = typing && dismissed !== `${typing.start}:${typing.query}` ? typing.query : null;
  const members = useGroupMembers(groupId, { search: query || undefined, page: 1 }, query !== null);
  const suggestions = query === null ? [] : [
    ...(allowAll && "all".startsWith(query) ? [{ key: "all", username: "all", hint: "Everyone in the group" }] : []),
    ...(members.data?.data ?? []).filter((m) => m.username && m.username.toLowerCase().includes(query)).slice(0, 6).map((m) => ({ key: m.id ?? m.username!, username: m.username!, hint: lmsRoleLabel(m.role) })),
  ];
  const listId = useId();
  const pick = (username: string) => {
    const next = insertTag(value, caret, username);
    onChange(next.text);
    setCaret(next.caret);
    requestAnimationFrame(() => { ref.current?.focus(); ref.current?.setSelectionRange(next.caret, next.caret); });
  };
  const onKeyDown = (e: ReactKeyboardEvent<HTMLTextAreaElement>) => {
    if (suggestions.length) {
      if (e.key === "ArrowDown") { e.preventDefault(); setActive((i) => (i + 1) % suggestions.length); return; }
      if (e.key === "ArrowUp") { e.preventDefault(); setActive((i) => (i - 1 + suggestions.length) % suggestions.length); return; }
      if (e.key === "Enter" || e.key === "Tab") { e.preventDefault(); pick(suggestions[Math.min(active, suggestions.length - 1)].username); return; }
      if (e.key === "Escape") { e.preventDefault(); if (typing) setDismissed(`${typing.start}:${typing.query}`); return; }
    }
    if (onEnter && e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); onEnter(); }
  };
  return (
    <div className="relative">
      <textarea
        ref={ref} className={`${field} ${minHeight}`} value={value} placeholder={placeholder} aria-label={label} maxLength={5100}
        role={tags ? "combobox" : undefined} aria-expanded={tags ? suggestions.length > 0 : undefined} aria-controls={tags && suggestions.length ? listId : undefined} aria-autocomplete={tags ? "list" : undefined}
        onChange={(e) => { onChange(e.target.value); setCaret(e.target.selectionStart ?? e.target.value.length); setActive(0); }}
        onSelect={(e) => setCaret((e.target as HTMLTextAreaElement).selectionStart ?? 0)}
        onKeyDown={onKeyDown}
      />
      {suggestions.length > 0 && (
        <ul id={listId} role="listbox" className="absolute left-0 right-0 top-full z-30 mt-1 max-h-60 overflow-auto rounded-xl bg-white p-1 shadow-lg ring-1 ring-slate-200" data-testid="chat-tag-suggestions">
          {suggestions.map((s, i) => (
            <li key={s.key} role="option" aria-selected={i === active}>
              <button type="button" className={`flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left text-sm ${i === active ? "bg-brand/10" : "hover:bg-slate-100"}`}
                onMouseDown={(e) => e.preventDefault()} onClick={() => pick(s.username)}>
                <span className="font-semibold text-slate-900">@{s.username}</span><span className="text-xs text-slate-500">{s.hint}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** "2026-12-19T16:00" for a datetime-local box, from an ISO time (the reader's own time zone). */
export function toLocalInput(iso: string): string {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** Close a popover on a click outside it or Escape. */
function useOutside(ref: React.RefObject<HTMLElement | null>, active: boolean, close: () => void) {
  useEffect(() => {
    if (!active) return;
    const onDown = (e: PointerEvent) => { if (!ref.current?.contains(e.target as Node)) close(); };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") close(); };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("pointerdown", onDown); document.removeEventListener("keydown", onKey); };
  }, [ref, active, close]);
}
