"use client";

/**
 * A group's members (owner 2026-12-13): the searchable directory every member sees (picture, display name, username,
 * LMS role, group role), and for the group's administrators: add people from the LMS, add a camp's invited students
 * or a competition's registered schools (LMS administrators), change roles, remove. Anyone may leave a group.
 */
import { useRouter } from "next/navigation";
import { useState } from "react";
import { UserMinus, UserPlus } from "lucide-react";
import { errorMessage } from "@/lib/api/errors";
import type { GroupMember, GroupOverview, GroupRole } from "@/lib/api/communication-groups";
import { useSession } from "@/lib/auth/session";
import { GROUP_ROLE_LABEL, canAddMembers, lmsRoleLabel } from "@/lib/communication-groups/rules";
import { formatDate } from "@/lib/format";
import { useAddMembers, useGroupCandidates, useGroupMembers, useGroupSources, useImportMembers, useRemoveMember, useSetMemberRole } from "@/lib/queries/communication-groups";
import { ConfirmDialog, btnPrimary, btnSecondary } from "@/app/admin/components/adminUi";
import Pagination from "@/app/components/ui/Pagination";
import { Alert, ErrorState, LoadingBlock } from "@/app/components/ui/feedback";
import { Person, card, dim, field, fieldAuto, fieldSmall, label, type Msg } from "./shared";
import { MemberCardDialog } from "./ChatParts";
import { hasFeature } from "@/lib/api/capabilities";
import { useBackendCapabilities } from "@/lib/queries/capabilities";

export function GroupMembers({ group, portal }: { group: GroupOverview; portal: string }) {
  const { user } = useSession();
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [role, setRole] = useState<GroupRole | "">("");
  const [page, setPage] = useState(1);
  const [adding, setAdding] = useState(false);
  const [msg, setMsg] = useState<Msg>(null);
  const [removing, setRemoving] = useState<GroupMember | null>(null);
  // Owner 2026-12-19: a member's name and @username open their card (the backend's groupChat).
  const [cardUser, setCardUser] = useState<string | null>(null);
  const cards = hasFeature(useBackendCapabilities().detection, "groupChat");
  const members = useGroupMembers(group.id, { search: search.trim() || undefined, role: role || undefined, page });
  const setMemberRole = useSetMemberRole(group.id);
  const remove = useRemoveMember(group.id);
  const manage = group.can.manage;
  const mayAdd = canAddMembers(group.can);
  const mayChange = (m: GroupMember) => manage && m.id !== user?.id && (m.groupRole !== "ADMIN" || group.can.assignAdmins);

  return (
    <div className="space-y-4">
      {cardUser && <MemberCardDialog groupId={group.id} userId={cardUser} onClose={() => setCardUser(null)} />}
      {msg && <Alert tone={msg.tone}>{msg.text}</Alert>}
      <div className="flex flex-wrap items-end gap-3">
        <label className="block sm:w-72"><span className="sr-only">Search members</span>
          <input className={`${field} mt-0`} placeholder="Search members by name or username…" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
        </label>
        <select className={fieldAuto} value={role} onChange={(e) => { setRole(e.target.value as GroupRole | ""); setPage(1); }} aria-label="Group role">
          <option value="">Everyone</option>
          {(["ADMIN", "MODERATOR", "MEMBER"] as const).map((r) => <option key={r} value={r}>{GROUP_ROLE_LABEL[r]}s</option>)}
        </select>
        <span className="flex-1" />
        {mayAdd && <button type="button" className={btnPrimary} onClick={() => setAdding((a) => !a)}><UserPlus className="h-4 w-4" aria-hidden="true" /> Add members</button>}
        {group.myRole && <button type="button" className={btnSecondary} onClick={() => setRemoving({ id: user?.id ?? "", username: user?.username ?? "", displayName: "you", role: null, avatarUrl: null, groupRole: group.myRole!, addedAt: "", source: "" })}><UserMinus className="h-4 w-4" aria-hidden="true" /> Leave the group</button>}
      </div>
      {manage && !mayAdd && !group.archived && <Alert tone="info">To add people to this group, ask an LMS administrator. You can change the members&apos; roles and remove members.</Alert>}
      {adding && mayAdd && <AddMembers group={group} onMessage={setMsg} />}
      {members.isPending ? <LoadingBlock /> : members.isError ? <ErrorState error={members.error} onRetry={() => members.refetch()} /> : (
        <>
          <p className="text-sm text-slate-600">{members.data.meta.total} member{members.data.meta.total === 1 ? "" : "s"}</p>
          <ul className={`grid gap-2 md:grid-cols-2 ${dim(members.isPlaceholderData)}`} aria-busy={members.isPlaceholderData} data-testid="group-members">
            {members.data.data.map((m) => (
              <li key={m.id ?? m.displayName} className={`${card} flex flex-wrap items-center justify-between gap-3 p-3 sm:p-3`}>
                <Person person={m} groupRole={m.groupRole} onOpen={cards ? setCardUser : undefined} extra={<span className="block text-xs text-slate-400">Member since {formatDate(m.addedAt)}</span>} />
                {mayChange(m) && (
                  <div className="flex items-center gap-2">
                    <select className={fieldSmall} value={m.groupRole} aria-label={`Role of ${m.displayName}`} onChange={async (e) => {
                      setMsg(null);
                      try { await setMemberRole.mutateAsync({ userId: m.id!, role: e.target.value as GroupRole }); setMsg({ tone: "success", text: `${m.displayName} is now ${GROUP_ROLE_LABEL[e.target.value as GroupRole].toLowerCase()}.` }); }
                      catch (err) { setMsg({ tone: "error", text: errorMessage(err) }); }
                    }}>
                      {(["MEMBER", "MODERATOR", ...(group.can.assignAdmins ? ["ADMIN"] : [])] as GroupRole[]).map((r) => <option key={r} value={r}>{GROUP_ROLE_LABEL[r]}</option>)}
                    </select>
                    <button type="button" className="rounded-lg p-1.5 text-rose-700 hover:bg-rose-50" aria-label={`Remove ${m.displayName}`} onClick={() => setRemoving(m)}><UserMinus className="h-4 w-4" /></button>
                  </div>
                )}
              </li>
            ))}
          </ul>
          <Pagination page={page} totalPages={members.data.meta.totalPages} total={members.data.meta.total} pageSize={members.data.meta.limit} onPage={setPage} />
        </>
      )}
      {removing && (
        <ConfirmDialog
          title={removing.id === user?.id ? "Leave this group?" : `Remove ${removing.displayName}?`}
          body={removing.id === user?.id ? "You will no longer see the group, its members or its discussions. An administrator can add you again." : "They will no longer see the group, its members or its discussions. Their messages stay."}
          confirmLabel={removing.id === user?.id ? "Leave" : "Remove"} tone="danger"
          onConfirm={async () => {
            await remove.mutateAsync(removing.id!);
            if (removing.id === user?.id) router.replace(`${portal}/communication-groups`);
            else setMsg({ tone: "success", text: `${removing.displayName} was removed from the group.` });
          }}
          onClose={() => setRemoving(null)}
        />
      )}
    </div>
  );
}

/** Add people: LMS users by name, username or role; or (LMS administrators) a camp's or a competition's people. */
function AddMembers({ group, onMessage }: { group: GroupOverview; onMessage: (m: Msg) => void }) {
  const [search, setSearch] = useState("");
  const [lmsRole, setLmsRole] = useState("");
  const [chosen, setChosen] = useState<Map<string, string>>(new Map());
  const candidates = useGroupCandidates(group.id, { search, role: lmsRole || undefined });
  const add = useAddMembers(group.id);
  const doImport = useImportMembers(group.id);
  const sources = useGroupSources(group.isManager);
  const [campId, setCampId] = useState("");
  const [response, setResponse] = useState<"" | "ATTENDING" | "PENDING" | "DECLINED">("");
  const [editionId, setEditionId] = useState("");
  const done = (r: { added: number; alreadyMembers: number; notEligible: number }) =>
    onMessage({ tone: "success", text: `${r.added} added.${r.alreadyMembers ? ` ${r.alreadyMembers} already in the group.` : ""}${r.notEligible ? ` ${r.notEligible} skipped (inactive accounts).` : ""}` });

  return (
    <section className={`${card} space-y-4`} aria-label="Add members">
      <h2 className="text-base font-bold text-slate-900">Add members</h2>
      <div className="space-y-2">
        <span className={label}>From LMS users</span>
        <div className="flex flex-wrap gap-2">
          <input className={`${field} mt-0 flex-1`} value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by name or username (2 letters or more)" aria-label="Search people to add" />
          <select className={fieldAuto} value={lmsRole} onChange={(e) => setLmsRole(e.target.value)} aria-label="LMS role">
            <option value="">Any role</option>
            {["STUDENT", "TEACHER", "MENTOR", "HEAD_COACH", "ROF_STAFF", "ADMIN"].map((r) => <option key={r} value={r}>{lmsRoleLabel(r)}</option>)}
          </select>
        </div>
        {(search.trim().length >= 2 || lmsRole) && (
          <ul className="max-h-64 divide-y divide-slate-100 overflow-auto rounded-lg border border-slate-200">
            {candidates.isPending ? <li className="p-3 text-sm text-slate-500">Searching…</li> : !candidates.data?.data.length ? <li className="p-3 text-sm text-slate-500">Nobody found.</li> : candidates.data.data.map((p) => (
              <li key={p.id} className="flex items-center justify-between gap-2 px-3 py-2 text-sm">
                <label className="flex min-w-0 items-center gap-2">
                  <input type="checkbox" className="accent-brand" disabled={!!p.groupRole} checked={!!p.groupRole || chosen.has(p.id)}
                    onChange={(e) => setChosen((m) => { const n = new Map(m); if (e.target.checked) n.set(p.id, p.name); else n.delete(p.id); return n; })} />
                  <span className="min-w-0 truncate"><span className="font-semibold">{p.name}</span> <span className="text-slate-500">@{p.username} · {lmsRoleLabel(p.role)}{p.schoolName ? ` · ${p.schoolName}` : ""}</span></span>
                </label>
                {p.groupRole && <span className="text-xs text-emerald-700">In the group</span>}
              </li>
            ))}
          </ul>
        )}
        <button type="button" className={btnPrimary} disabled={!chosen.size || add.isPending} onClick={async () => {
          onMessage(null);
          try { done(await add.mutateAsync({ userIds: [...chosen.keys()] })); setChosen(new Map()); } catch (e) { onMessage({ tone: "error", text: errorMessage(e) }); }
        }}>{add.isPending ? "Adding…" : `Add ${chosen.size || ""} chosen`.trim()}</button>
      </div>
      {group.isManager && (
        <div className="grid gap-4 border-t border-slate-100 pt-4 md:grid-cols-2">
          <div className="space-y-2">
            <span className={label}>Everyone invited to a camp</span>
            <p className="text-xs text-slate-500">Only students whose invitation was already sent. Students selected but not yet told are never added.</p>
            <select className={`${field} mt-0`} value={campId} onChange={(e) => setCampId(e.target.value)} aria-label="Camp">
              <option value="">Choose a camp…</option>
              {sources.data?.camps.map((c) => <option key={c.id} value={c.id}>{c.name}{c.subject ? ` (${c.subject})` : ""} · {c.year} · {c.invitations} invitation{c.invitations === 1 ? "" : "s"} sent</option>)}
            </select>
            <select className={`${field} mt-0`} value={response} onChange={(e) => setResponse(e.target.value as typeof response)} aria-label="Their answer">
              <option value="">Whatever their answer</option>
              <option value="ATTENDING">Only those attending</option>
              <option value="PENDING">Only those who have not answered</option>
              <option value="DECLINED">Only those not attending</option>
            </select>
            <button type="button" className={btnSecondary} disabled={!campId || doImport.isPending} onClick={async () => {
              onMessage(null);
              try { done(await doImport.mutateAsync({ source: "CAMP", campId, response: response || undefined })); } catch (e) { onMessage({ tone: "error", text: errorMessage(e) }); }
            }}>Add the camp&apos;s students</button>
          </div>
          <div className="space-y-2">
            <span className={label}>A competition&apos;s registered schools</span>
            <select className={`${field} mt-0`} value={editionId} onChange={(e) => setEditionId(e.target.value)} aria-label="Competition">
              <option value="">Choose a competition…</option>
              {sources.data?.competitions.map((c) => <option key={c.id} value={c.id}>{c.name} · {c.registrations} registrations</option>)}
            </select>
            <p className="text-xs text-slate-500">Adds the coordinators with an LMS account and the coordinating teachers of every registered school. Contacts without an account cannot join a group (they cannot sign in).</p>
            <button type="button" className={btnSecondary} disabled={!editionId || doImport.isPending} onClick={async () => {
              onMessage(null);
              try { done(await doImport.mutateAsync({ source: "COMPETITION", editionId })); } catch (e) { onMessage({ tone: "error", text: errorMessage(e) }); }
            }}>Add the schools&apos; coordinators</button>
          </div>
        </div>
      )}
    </section>
  );
}
