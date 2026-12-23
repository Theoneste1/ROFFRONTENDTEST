"use client";

/**
 * Predefined e-mails, the Administrators' own groups (owner 2026-12-09, email.bulkSend): create a group, add the people
 * they want — any LMS account (students included), a school's addresses, any typed address — remove members, rename,
 * delete. People with group access (emails.sendToGroups) then add these groups on the sending page, under "Your groups".
 */
import { useState } from "react";
import { ArrowLeft, Pencil, Plus, Trash2, UserPlus, X } from "lucide-react";
import { errorMessage, isApiError } from "@/lib/api/errors";
import type { CustomGroup, NewMember } from "@/lib/api/predefined-emails";
import { roleLabel } from "@/lib/auth/role-rules";
import { formatDateTime } from "@/lib/format";
import {
  GROUP_DESCRIPTION_MAX, GROUP_NAME_MAX, MAX_MEMBERS_PER_ADD, addedMessage, customGroupProblem, emptyRecipients, filterMembers,
  finalRecipients, listWindow, memberErrors, memberKind, parseAddresses, prepareMembers, type RecipientState,
} from "@/lib/predefined-emails/rules";
import {
  useAddGroupMembers, useCreateCustomGroup, useCustomGroupMembers, useCustomGroups, useDeleteCustomGroup, useEmailAccounts,
  useRemoveGroupMember, useUpdateCustomGroup,
} from "@/lib/queries/predefined-emails";
import { Alert, EmptyState, ErrorState, LoadingBlock, Spinner } from "@/app/components/ui/feedback";
import { Card, ConfirmDialog, FilterPills, SearchInput, btnPrimary, btnSecondary } from "@/app/admin/components/adminUi";
import Pagination from "@/app/components/ui/Pagination";
import { usePagedRows } from "@/app/components/ui/usePagedRows";
import { SchoolsPanel } from "./SendPredefinedEmail";
import { field, labelText, type Msg } from "./shared";

type AddTab = "people" | "schools" | "typed";
/** Adds members; resolves true when the request went through (the panel then clears itself). */
type OnAdd = (candidates: NewMember[], names?: ReadonlyMap<string, string>) => Promise<boolean>;

const count = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString()} ${n === 1 ? one : many}`;

function groupError(err: unknown): string {
  if (isApiError(err) && (err.code === "GROUP_NAME_TAKEN" || err.status === 409)) return "A group with this name already exists. Choose another name.";
  return errorMessage(err);
}

// ── Name and description ───────────────────────────────────────────────────────────────────────────────────────

function GroupForm({ group, onSubmit, onCancel }: { group?: CustomGroup; onSubmit: (v: { name: string; description: string }) => Promise<unknown>; onCancel: () => void }) {
  const [name, setName] = useState(group?.name ?? "");
  const [description, setDescription] = useState(group?.description ?? "");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit() {
    const problem = customGroupProblem({ name, description });
    if (problem) { setError(problem); return; }
    setError(null);
    setBusy(true);
    try {
      await onSubmit({ name: name.trim(), description: description.trim() });
    } catch (err) {
      setError(groupError(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-3">
      {error && <Alert tone="error">{error}</Alert>}
      <label className={labelText}>
        Name <span className="text-red-600">*</span>
        <input className={field} value={name} maxLength={GROUP_NAME_MAX} onChange={(e) => setName(e.target.value)} placeholder="e.g. Competition 2027 coordinators" />
      </label>
      <label className={labelText}>
        Description (optional)
        <textarea className={field} rows={2} value={description} maxLength={GROUP_DESCRIPTION_MAX} onChange={(e) => setDescription(e.target.value)} placeholder="Who is in this group, for those who send to it" />
      </label>
      <div className="flex flex-wrap justify-end gap-2">
        <button type="button" className={btnSecondary} onClick={onCancel} disabled={busy}>Cancel</button>
        <button type="button" className={btnPrimary} onClick={submit} disabled={busy || !name.trim()}>
          {busy && <Spinner className="h-3.5 w-3.5 !text-white" />} {group ? "Save" : "Create group"}
        </button>
      </div>
    </div>
  );
}

// ── The list ───────────────────────────────────────────────────────────────────────────────────────────────────

function GroupList({ onOpen }: { onOpen: (id: string) => void }) {
  const groups = useCustomGroups(true);
  const create = useCreateCustomGroup();
  const [creating, setCreating] = useState(false);
  const { pageRows, pager } = usePagedRows(groups.data ?? []);

  if (groups.isPending) return <LoadingBlock />;
  if (groups.isError) return <ErrorState error={groups.error} onRetry={() => groups.refetch()} />;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-gray-700">Your own groups of people. Those who may e-mail groups find them on the sending page, under Your groups.</p>
        {!creating && <button type="button" className={btnPrimary} onClick={() => setCreating(true)}><Plus className="h-4 w-4" aria-hidden="true" /> New group</button>}
      </div>
      {creating && (
        <Card className="p-4 sm:p-5">
          <h2 className="mb-3 text-base font-bold text-gray-900">New group</h2>
          <GroupForm
            onCancel={() => setCreating(false)}
            onSubmit={async (v) => {
              const g = await create.mutateAsync({ name: v.name, ...(v.description && { description: v.description }) });
              onOpen(g.id);
            }}
          />
        </Card>
      )}
      {groups.data.length === 0 ? (
        !creating && <Card><EmptyState title="No group yet" description="Create a group and add the people you want: LMS accounts, a school's addresses or any e-mail address." /></Card>
      ) : (
        <ul className="space-y-3">
          {pageRows.map((g) => (
            <li key={g.id}>
              <Card className="p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <h3 className="text-sm font-semibold text-gray-900 break-words">{g.name}</h3>
                    {g.description && <p className="mt-0.5 text-sm text-gray-700 break-words">{g.description}</p>}
                    <p className="mt-1 text-xs text-gray-600">{count(g.memberCount, "member")} · Changed {formatDateTime(g.updatedAt)}{g.updatedBy ? ` by ${g.updatedBy}` : ""}</p>
                  </div>
                  <button type="button" className={btnSecondary} onClick={() => onOpen(g.id)} aria-label={`Open ${g.name}`}>
                    <Pencil className="h-3.5 w-3.5" aria-hidden="true" /> Open
                  </button>
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}
      <Pagination {...pager} />
    </div>
  );
}

// ── Adding members ─────────────────────────────────────────────────────────────────────────────────────────────

function PeopleAdd({ onAdd, inGroup }: { onAdd: OnAdd; inGroup: ReadonlySet<string> }) {
  const [q, setQ] = useState("");
  const accounts = useEmailAccounts(q);
  const [busy, setBusy] = useState<string | null>(null);
  return (
    <div className="space-y-3">
      <SearchInput value={q} onChange={setQ} placeholder="Name, username or e-mail (at least 2 letters)" label="Search accounts" />
      <p className="text-xs text-gray-600">Any active LMS account, students included. The group always uses the account&apos;s current e-mail address.</p>
      {q.length >= 2 && (
        <div aria-live="polite">
          {accounts.isPending ? <LoadingBlock label="Searching…" /> : accounts.isError ? <Alert tone="error">{errorMessage(accounts.error)}</Alert> : accounts.data.length === 0 ? (
            <p className="text-sm text-gray-600">Nobody found.</p>
          ) : (
            <ul className="divide-y divide-gray-100 rounded-lg border border-gray-200" aria-label="Accounts found">
              {accounts.data.map((a) => (
                <li key={a.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-gray-900 break-words">{a.name}</p>
                    <p className="text-xs text-gray-600 break-all">{a.email}</p>
                    <p className="text-xs text-gray-600 break-words">{roleLabel(a.role)} · {a.username}{a.school ? ` · ${a.school}` : ""}</p>
                  </div>
                  {inGroup.has(a.id) ? <span className="text-xs font-medium text-emerald-800">In the group</span> : (
                    <button type="button" className={btnSecondary} disabled={busy !== null} aria-label={`Add ${a.name}`}
                      onClick={async () => { setBusy(a.id); try { await onAdd([{ userId: a.id }], new Map([[a.id, a.name]])); } finally { setBusy(null); } }}>
                      {busy === a.id ? <Spinner className="h-3.5 w-3.5" /> : <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />} Add
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

function SchoolsAdd({ onAdd }: { onAdd: OnAdd }) {
  const [state, setRecipients] = useState<RecipientState>(emptyRecipients);
  const [busy, setBusy] = useState(false);
  const ticked = finalRecipients(state);
  async function add() {
    setBusy(true);
    try {
      if (await onAdd(ticked.map((r) => ({ email: r.email, ...(r.name && { name: r.name }) })))) setRecipients(emptyRecipients());
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="space-y-4">
      <SchoolsPanel state={state} setState={(f) => setRecipients(f)} />
      <div className="flex justify-end">
        <button type="button" className={btnPrimary} disabled={busy || ticked.length === 0} onClick={add}>
          {busy ? <Spinner className="h-3.5 w-3.5 !text-white" /> : <Plus className="h-3.5 w-3.5" aria-hidden="true" />} Add {count(ticked.length, "ticked address", "ticked addresses")} to the group
        </button>
      </div>
    </div>
  );
}

function TypedAdd({ onAdd }: { onAdd: OnAdd }) {
  const [text, setText] = useState("");
  const [invalid, setInvalid] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  async function add() {
    const parsed = parseAddresses(text);
    setInvalid(parsed.invalid);
    if (!parsed.valid.length) return;
    setBusy(true);
    try {
      const ok = await onAdd(parsed.valid.map((t) => ({ email: t.email, ...(t.name && { name: t.name }) })));
      if (ok) setText(parsed.invalid.join("\n"));
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="space-y-3">
      <label className={labelText}>
        E-mail addresses
        <textarea className={field} rows={4} value={text} onChange={(e) => setText(e.target.value)} placeholder={"one@example.com, two@example.com\nor one per line"} />
      </label>
      <p className="text-xs text-gray-600">Separate addresses with commas or new lines. You can also write a name: Jane Uwase &lt;jane@example.com&gt;.</p>
      {invalid.length > 0 && <Alert tone="error">These are not e-mail addresses — correct them and click Add again: {invalid.join(", ")}</Alert>}
      <div className="flex justify-end">
        <button type="button" className={btnSecondary} onClick={add} disabled={busy || !text.trim()}>
          {busy ? <Spinner className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" aria-hidden="true" />} Add addresses
        </button>
      </div>
    </div>
  );
}

// ── One group ──────────────────────────────────────────────────────────────────────────────────────────────────

function GroupDetail({ id, onBack }: { id: string; onBack: () => void }) {
  const data = useCustomGroupMembers(id);
  const update = useUpdateCustomGroup();
  const del = useDeleteCustomGroup();
  const addMembers = useAddGroupMembers();
  const removeMember = useRemoveGroupMember();
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [msg, setMsg] = useState<Msg>(null);
  const [tab, setTab] = useState<AddTab>("people");
  const [filter, setFilter] = useState("");
  const [rows, setRows] = useState(0);
  const [removingId, setRemovingId] = useState<string | null>(null);

  if (data.isPending) return <LoadingBlock />;
  if (data.isError) {
    return (
      <div className="space-y-3">
        <button type="button" className={btnSecondary} onClick={onBack}><ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" /> Back to my groups</button>
        <ErrorState error={data.error} onRetry={() => data.refetch()} />
      </div>
    );
  }
  const { group, members } = data.data;
  const inGroup = new Set(members.flatMap((m) => (m.userId ? [m.userId] : [])));
  const shown = filterMembers(members, filter);
  const win = listWindow(shown.length, rows);
  const inactive = members.filter((m) => !m.active).length;

  const onAdd: OnAdd = async (candidates, names) => {
    setMsg(null);
    const { members: toSend, skipped } = prepareMembers(members, candidates);
    if (!toSend.length) {
      setMsg({ tone: "info", text: addedMessage(0, skipped) });
      return true;
    }
    let added = 0;
    let alreadyIn = skipped;
    for (let i = 0; i < toSend.length; i += MAX_MEMBERS_PER_ADD) {
      const part = toSend.slice(i, i + MAX_MEMBERS_PER_ADD);
      try {
        const r = await addMembers.mutateAsync({ id, members: part });
        added += r.added;
        alreadyIn += r.alreadyIn;
      } catch (err) {
        const lines = isApiError(err) && err.status === 422 ? memberErrors(err.details as Record<string, string> | undefined, part, names) : [];
        const before = added ? `${addedMessage(added, alreadyIn)} ` : "";
        setMsg({ tone: "error", text: lines.length ? `${before}Nothing more was added: ${lines.slice(0, 5).join(" ")}${lines.length > 5 ? ` And ${lines.length - 5} more.` : ""} Correct or remove ${lines.length === 1 ? "it" : "them"} and add again.` : `${before}${errorMessage(err)}` });
        return false;
      }
    }
    setMsg({ tone: "success", text: addedMessage(added, alreadyIn) });
    return true;
  };

  async function remove(memberId: string, label: string) {
    setMsg(null);
    setRemovingId(memberId);
    try {
      await removeMember.mutateAsync({ id, memberId });
      setMsg({ tone: "success", text: `${label} was removed from the group.` });
    } catch (err) {
      setMsg({ tone: "error", text: errorMessage(err) });
    } finally {
      setRemovingId(null);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button type="button" className={btnSecondary} onClick={onBack}><ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" /> Back to my groups</button>
        {!editing && (
          <div className="flex flex-wrap gap-2">
            <button type="button" className={btnSecondary} onClick={() => setEditing(true)}><Pencil className="h-3.5 w-3.5" aria-hidden="true" /> Rename or describe</button>
            <button type="button" className={`${btnSecondary} !text-red-700`} onClick={() => setDeleting(true)}><Trash2 className="h-3.5 w-3.5" aria-hidden="true" /> Delete group</button>
          </div>
        )}
      </div>

      <Card className="p-4 sm:p-5">
        {editing ? (
          <GroupForm
            group={group}
            onCancel={() => setEditing(false)}
            onSubmit={async (v) => {
              await update.mutateAsync({ id, input: { name: v.name, description: v.description } });
              setEditing(false);
              setMsg({ tone: "success", text: "Saved." });
            }}
          />
        ) : (
          <>
            <h2 className="text-lg font-bold text-gray-900 break-words">{group.name}</h2>
            {group.description && <p className="mt-1 text-sm text-gray-700 break-words">{group.description}</p>}
            <p className="mt-1 text-xs text-gray-600">{count(group.memberCount, "member")} · Changed {formatDateTime(group.updatedAt)}{group.updatedBy ? ` by ${group.updatedBy}` : ""}</p>
          </>
        )}
      </Card>

      {msg && <Alert tone={msg.tone}>{msg.text}</Alert>}

      <Card className="p-4 sm:p-5">
        <h2 className="text-base font-bold text-gray-900">Add members</h2>
        <div className="mt-3 mb-4">
          <FilterPills label="Add members from" value={tab} onChange={setTab} options={[
            { value: "people" as AddTab, label: "People" },
            { value: "schools" as AddTab, label: "Schools" },
            { value: "typed" as AddTab, label: "E-mail addresses" },
          ]} />
        </div>
        {tab === "people" && <PeopleAdd onAdd={onAdd} inGroup={inGroup} />}
        {tab === "schools" && <SchoolsAdd onAdd={onAdd} />}
        {tab === "typed" && <TypedAdd onAdd={onAdd} />}
      </Card>

      <Card className="p-4 sm:p-5">
        <h2 className="text-base font-bold text-gray-900">Members ({members.length.toLocaleString()})</h2>
        {inactive > 0 && <p className="mt-1 text-xs text-amber-800">{count(inactive, "account is", "accounts are")} no longer active and will be skipped when sending.</p>}
        {members.length === 0 ? (
          <p className="mt-3 text-sm text-gray-600">No member yet. Add people, school addresses or e-mail addresses above.</p>
        ) : (
          <>
            {members.length > 10 && (
              <label className="mt-3 block text-xs font-semibold text-gray-700">
                Find a member
                <input type="search" className={field} value={filter} onChange={(e) => { setFilter(e.target.value); setRows(0); }} placeholder="Name, e-mail or account type" />
              </label>
            )}
            {shown.length === 0 ? <p className="mt-3 text-sm text-gray-600">No member matches.</p> : (
              <ul className="mt-3 max-h-[28rem] overflow-y-auto divide-y divide-gray-100 rounded-lg border border-gray-200" aria-label="Members">
                {shown.slice(0, win.end).map((m) => {
                  const label = m.name ?? m.email;
                  return (
                    <li key={m.id} className={`flex items-start justify-between gap-2 px-3 py-2 ${m.active ? "" : "bg-amber-50"}`}>
                      <div className="min-w-0 flex-1">
                        {m.name && <p className="text-sm font-semibold text-gray-900 break-words">{m.name}</p>}
                        <p className={`text-sm break-all ${m.name ? "text-gray-700" : "font-medium text-gray-900"}`}>{m.email}</p>
                        <p className="text-xs text-gray-600 break-words">{memberKind(m)}</p>
                        {!m.active && <p className="text-xs font-medium text-amber-800">Inactive account — skipped</p>}
                      </div>
                      <button type="button" className="shrink-0 rounded-lg p-1.5 text-gray-700 hover:bg-red-50 hover:text-red-700 disabled:opacity-50" aria-label={`Remove ${label}`} title="Remove"
                        disabled={removingId !== null} onClick={() => remove(m.id, label)}>
                        {removingId === m.id ? <Spinner className="h-4 w-4" /> : <X className="h-4 w-4" />}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
            {win.remaining > 0 && (
              <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className="text-xs text-gray-600">Showing {win.end.toLocaleString()} of {shown.length.toLocaleString()}{filter.trim() ? " found" : ""}.</span>
                <button type="button" className="text-xs font-medium text-brand hover:underline" onClick={() => setRows(win.end + win.next)}>Show {win.next.toLocaleString()} more</button>
              </div>
            )}
          </>
        )}
      </Card>

      {deleting && (
        <ConfirmDialog title="Delete this group?" tone="danger" confirmLabel="Delete group" onClose={() => setDeleting(false)}
          body={<>“{group.name}” and its {count(group.memberCount, "member")} will be deleted. Earlier sendings are not affected. This cannot be undone.</>}
          onConfirm={async () => { await del.mutateAsync(id); onBack(); }} />
      )}
    </div>
  );
}

// ── The section ────────────────────────────────────────────────────────────────────────────────────────────────

export default function CustomGroups() {
  const [open, setOpen] = useState<string | null>(null);
  return open ? <GroupDetail key={open} id={open} onBack={() => setOpen(null)} /> : <GroupList onOpen={setOpen} />;
}
