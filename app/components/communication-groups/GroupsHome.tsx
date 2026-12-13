"use client";

/**
 * Communication Groups (owner 2026-12-13): the list of groups in every portal — My groups, Groups I manage and (for
 * administrators holding communicationGroups.manage) All groups — and "Create group".
 */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Archive, Plus, Search, X } from "lucide-react";
import { errorMessage } from "@/lib/api/errors";
import type { GroupCandidate, GroupScope, PostingPolicy } from "@/lib/api/communication-groups";
import { useSession } from "@/lib/auth/session";
import { groupHref, groupScopes, lmsRoleLabel } from "@/lib/communication-groups/rules";
import { formatDateTime } from "@/lib/format";
import { useCreateGroup, useGroupPeople, useGroups } from "@/lib/queries/communication-groups";
import { Modal, btnPrimary, btnSecondary } from "@/app/admin/components/adminUi";
import { PageFrame, FilterPills } from "@/app/components/ui/PageFrame";
import Pagination from "@/app/components/ui/Pagination";
import { Alert, EmptyState, ErrorState, LoadingBlock } from "@/app/components/ui/feedback";
import { GroupPicture, GroupRoleBadge, card, dim, field, fieldAuto, label } from "./shared";

export default function GroupsHome({ portal }: { portal: "/admin" | "/mentor" | "/teacher" | "/student" }) {
  const { can } = useSession();
  const nav = useRouter();
  const isManager = can("communicationGroups.manage");
  const scopes = groupScopes(isManager);
  const [scope, setScope] = useState<GroupScope>(isManager ? "all" : "mine");
  const [search, setSearch] = useState("");
  const [archived, setArchived] = useState(false);
  const [page, setPage] = useState(1);
  const [creating, setCreating] = useState(false);
  const list = useGroups({ scope, search: search.trim() || undefined, archived, page });

  return (
    <PageFrame
      title="Communication Groups"
      description="Your groups: see the members, talk together, read the announcements and, for the groups you run, e-mail everyone at once."
      actions={isManager ? <button type="button" className={btnPrimary} onClick={() => setCreating(true)}><Plus className="h-4 w-4" aria-hidden="true" /> Create group</button> : undefined}
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-end gap-3">
          <FilterPills label="Groups" value={scope} onChange={(v) => { setScope(v); setPage(1); }} options={scopes} />
          <span className="flex-1" />
          <label className="relative block w-full sm:w-64">
            <span className="sr-only">Search groups</span>
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
            <input className={`${field} mt-0 pl-9`} placeholder="Search groups…" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
          </label>
          <label className="flex items-center gap-2 text-sm text-slate-700">
            <input type="checkbox" className="accent-brand" checked={archived} onChange={(e) => { setArchived(e.target.checked); setPage(1); }} /> Archived
          </label>
        </div>
        {list.isPending ? <LoadingBlock /> : list.isError ? <ErrorState error={list.error} title="Couldn't load the groups" onRetry={() => list.refetch()} /> : !list.data.data.length ? (
          <EmptyState
            title={archived ? "No archived group" : scope === "managed" ? "You don't manage a group yet" : "No group yet"}
            description={scope === "mine" && !archived ? "When an administrator adds you to a group, it appears here." : undefined}
          />
        ) : (
          <>
            <ul className={`grid gap-3 md:grid-cols-2 ${dim(list.isPlaceholderData)}`} aria-busy={list.isPlaceholderData} data-testid="communication-groups">
              {list.data.data.map((g) => (
                <li key={g.id}>
                  <Link href={groupHref(portal, g.id)} className={`${card} flex h-full items-start gap-3 transition hover:ring-brand/40`}>
                    <GroupPicture url={g.pictureUrl} name={g.name} />
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-slate-900">{g.name}</span>
                        {g.myRole && <GroupRoleBadge role={g.myRole} />}
                        {g.archived && <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600"><Archive className="h-3 w-3" aria-hidden="true" /> Archived</span>}
                      </span>
                      {g.description && <span className="mt-1 line-clamp-2 block text-sm text-slate-600">{g.description}</span>}
                      <span className="mt-2 block text-xs text-slate-500">
                        {g.memberCount} member{g.memberCount === 1 ? "" : "s"} · {g.lastActivityAt ? `last message ${formatDateTime(g.lastActivityAt)}` : `created ${formatDateTime(g.createdAt)}`}
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
            <Pagination page={page} totalPages={list.data.meta.totalPages} total={list.data.meta.total} pageSize={list.data.meta.limit} onPage={setPage} />
          </>
        )}
      </div>
      {creating && <CreateGroupDialog onClose={() => setCreating(false)} onCreated={(id) => { setCreating(false); nav.push(groupHref(portal, id)); }} />}
    </PageFrame>
  );
}

/** Create a group: name, description, settings, the first members and administrators (from LMS users). */
function CreateGroupDialog({ onClose, onCreated }: { onClose: () => void; onCreated: (id: string) => void }) {
  const create = useCreateGroup();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [postingPolicy, setPostingPolicy] = useState<PostingPolicy>("ALL_MEMBERS");
  const [adminsCanEmail, setAdminsCanEmail] = useState(true);
  const [joinAsAdmin, setJoinAsAdmin] = useState(true);
  const [chosen, setChosen] = useState<Map<string, GroupCandidate & { admin: boolean }>>(new Map());
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    setError(null);
    if (name.trim().length < 2) { setError("Give the group a name of at least 2 characters."); return; }
    const people = [...chosen.values()];
    if (!joinAsAdmin && !people.some((p) => p.admin)) { setError("Choose at least one administrator for the group, or join it as its administrator yourself."); return; }
    try {
      const g = await create.mutateAsync({
        name: name.trim(), description: description.trim() || undefined, postingPolicy, adminsCanEmail, joinAsAdmin,
        memberIds: people.map((p) => p.id), adminIds: people.filter((p) => p.admin).map((p) => p.id),
      });
      onCreated(g.id);
    } catch (e) { setError(errorMessage(e)); }
  }

  return (
    <Modal title="Create a communication group" onClose={onClose} wide>
      <div className="space-y-4">
        <label className={label}>Name
          <input className={field} value={name} maxLength={120} onChange={(e) => setName(e.target.value)} placeholder="December 2026 Mathematics Camp" />
        </label>
        <label className={label}>Description (optional)
          <textarea className={`${field} min-h-[70px]`} value={description} maxLength={1000} onChange={(e) => setDescription(e.target.value)} />
        </label>
        <fieldset className="space-y-2">
          <legend className={label}>Who may start a discussion</legend>
          <label className="flex items-center gap-2 text-sm"><input type="radio" className="accent-brand" checked={postingPolicy === "ALL_MEMBERS"} onChange={() => setPostingPolicy("ALL_MEMBERS")} /> Every member</label>
          <label className="flex items-center gap-2 text-sm"><input type="radio" className="accent-brand" checked={postingPolicy === "ADMINS_ONLY"} onChange={() => setPostingPolicy("ADMINS_ONLY")} /> Only the group&apos;s administrators and moderators (members can still reply)</label>
        </fieldset>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="accent-brand" checked={adminsCanEmail} onChange={(e) => setAdminsCanEmail(e.target.checked)} /> The group&apos;s administrators may e-mail all its members</label>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="accent-brand" checked={joinAsAdmin} onChange={(e) => setJoinAsAdmin(e.target.checked)} /> Add me as the group&apos;s administrator</label>
        <PeoplePicker chosen={chosen} setChosen={setChosen} />
        <p className="text-xs text-slate-500">You can add more people later, also everyone invited to a camp or the schools registered for a competition, on the group&apos;s Members page.</p>
        {error && <Alert tone="error">{error}</Alert>}
        <div className="flex justify-end gap-2">
          <button type="button" className={btnSecondary} onClick={onClose}>Cancel</button>
          <button type="button" className={btnPrimary} disabled={create.isPending} onClick={submit}>{create.isPending ? "Creating…" : "Create group"}</button>
        </div>
      </div>
    </Modal>
  );
}

/** Search LMS users (2 characters or a role) and choose them, optionally as the group's administrators. */
function PeoplePicker({ chosen, setChosen }: { chosen: Map<string, GroupCandidate & { admin: boolean }>; setChosen: (m: Map<string, GroupCandidate & { admin: boolean }>) => void }) {
  const [search, setSearch] = useState("");
  const [role, setRole] = useState("");
  const people = useGroupPeople({ search, role: role || undefined });
  const update = (fn: (m: Map<string, GroupCandidate & { admin: boolean }>) => void) => { const m = new Map(chosen); fn(m); setChosen(m); };
  return (
    <div className="space-y-2">
      <span className={label}>Members (optional)</span>
      <div className="flex flex-wrap gap-2">
        <input className={`${field} mt-0 flex-1`} value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by name or username (2 letters or more)" aria-label="Search people" />
        <select className={fieldAuto} value={role} onChange={(e) => setRole(e.target.value)} aria-label="Role">
          <option value="">Any role</option>
          {["STUDENT", "TEACHER", "MENTOR", "HEAD_COACH", "ROF_STAFF", "ADMIN"].map((r) => <option key={r} value={r}>{lmsRoleLabel(r)}</option>)}
        </select>
      </div>
      {(search.trim().length >= 2 || role) && (
        <ul className="max-h-56 divide-y divide-slate-100 overflow-auto rounded-lg border border-slate-200">
          {people.isPending ? <li className="p-3 text-sm text-slate-500">Searching…</li> : !people.data?.data.length ? <li className="p-3 text-sm text-slate-500">Nobody found.</li> : people.data.data.map((p) => (
            <li key={p.id} className="flex items-center justify-between gap-2 px-3 py-2 text-sm">
              <span className="min-w-0"><span className="font-semibold">{p.name}</span> <span className="text-slate-500">@{p.username} · {lmsRoleLabel(p.role)}{p.schoolName ? ` · ${p.schoolName}` : ""}</span></span>
              {chosen.has(p.id)
                ? <span className="text-xs text-emerald-700">Added</span>
                : <button type="button" className="text-sm font-semibold text-brand hover:underline" onClick={() => update((m) => m.set(p.id, { ...p, admin: false }))}>Add</button>}
            </li>
          ))}
        </ul>
      )}
      {chosen.size > 0 && (
        <ul className="flex flex-wrap gap-2" aria-label="Chosen members">
          {[...chosen.values()].map((p) => (
            <li key={p.id} className="inline-flex items-center gap-2 rounded-full bg-slate-100 py-1 pl-3 pr-1 text-sm">
              {p.name}
              <label className="flex items-center gap-1 text-xs text-slate-600"><input type="checkbox" className="accent-brand" checked={p.admin} onChange={(e) => update((m) => m.set(p.id, { ...p, admin: e.target.checked }))} /> administrator</label>
              <button type="button" className="rounded-full p-1 hover:bg-slate-200" aria-label={`Remove ${p.name}`} onClick={() => update((m) => m.delete(p.id))}><X className="h-3.5 w-3.5" /></button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
