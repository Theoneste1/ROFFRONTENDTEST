"use client";

/**
 * One Communication Group (owner 2026-12-13), in every portal: Overview, Discussions, Members, Announcements and — as
 * the caller's access allows — Emails, Reports and Settings (the section is in the address: ?tab=…). A group the
 * caller is not in is "not found" (the backend never reveals it).
 */
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Archive } from "lucide-react";
import { isApiError } from "@/lib/api/errors";
import type { GroupOverview } from "@/lib/api/communication-groups";
import { groupTabs, tabFrom, type GroupTab } from "@/lib/communication-groups/rules";
import { formatDateTime } from "@/lib/format";
import { useGroup } from "@/lib/queries/communication-groups";
import { PageFrame, FilterPills } from "@/app/components/ui/PageFrame";
import { EmptyState, ErrorState, LoadingBlock } from "@/app/components/ui/feedback";
import { GroupDiscussion } from "./GroupDiscussion";
import { GroupEmails } from "./GroupEmails";
import { GroupMembers } from "./GroupMembers";
import { GroupReports, GroupSettings } from "./GroupSettings";
import { GroupPicture, GroupRoleBadge, Person, card } from "./shared";

export default function GroupPage({ portal, id }: { portal: "/admin" | "/mentor" | "/teacher" | "/student"; id: string }) {
  const group = useGroup(id);
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const back = <p className="mt-4"><Link href={`${portal}/communication-groups`} className="text-sm font-semibold text-brand hover:underline">All my groups</Link></p>;

  if (group.isPending) return <PageFrame title="Group"><LoadingBlock /></PageFrame>;
  if (group.isError) {
    const notFound = isApiError(group.error) && group.error.status === 404;
    return (
      <PageFrame title="Group">
        {notFound ? <EmptyState title="Group not found" description="This group does not exist, or you are not one of its members." /> : <ErrorState error={group.error} title="Couldn't load the group" onRetry={() => group.refetch()} />}
        {back}
      </PageFrame>
    );
  }
  const g = group.data;
  const tabs = groupTabs(g.can, g.openReports);
  const tab = tabFrom(params.get("tab"), tabs);
  const setTab = (t: GroupTab) => router.replace(`${pathname}?tab=${t}`, { scroll: false });

  return (
    <PageFrame title={g.name} description={g.description ?? undefined}>
      <div className="space-y-4">
        <div className={`${card} flex flex-wrap items-center gap-4`}>
          <GroupPicture url={g.pictureUrl} name={g.name} size="lg" />
          <div className="min-w-0 flex-1 text-sm text-slate-600">
            <div className="flex flex-wrap items-center gap-2">
              <span>{g.memberCount} member{g.memberCount === 1 ? "" : "s"}</span>
              {g.myRole && <GroupRoleBadge role={g.myRole} />}
              {g.isManager && !g.myRole && <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700">LMS administrator</span>}
              {g.archived && <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-700"><Archive className="h-3 w-3" aria-hidden="true" /> Archived: read only</span>}
            </div>
            <p className="mt-1 text-xs text-slate-500">{g.lastActivityAt ? `Last message ${formatDateTime(g.lastActivityAt)}` : `Created ${formatDateTime(g.createdAt)}`}</p>
          </div>
        </div>
        <FilterPills label="Section" value={tab} onChange={setTab} options={tabs} />
        {tab === "overview" && <Overview g={g} onOpen={setTab} />}
        {tab === "discussions" && <GroupDiscussion group={g} view="all" />}
        {tab === "announcements" && <GroupDiscussion group={g} view="announcements" />}
        {tab === "members" && <GroupMembers group={g} portal={portal} />}
        {tab === "emails" && <GroupEmails group={g} />}
        {tab === "reports" && <GroupReports group={g} />}
        {tab === "settings" && <GroupSettings group={g} portal={portal} />}
        {back}
      </div>
    </PageFrame>
  );
}

function Overview({ g, onOpen }: { g: GroupOverview; onOpen: (t: GroupTab) => void }) {
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <section className={`${card} space-y-3`} aria-label="Administrators">
        <h2 className="text-base font-bold text-slate-900">Administrators and moderators</h2>
        {!g.administrators.length ? <p className="text-sm text-slate-500">None yet.</p> : (
          <ul className="space-y-3">{g.administrators.map((a) => <li key={a.id ?? a.displayName}><Person person={a} groupRole={a.groupRole} /></li>)}</ul>
        )}
        <button type="button" className="text-sm font-semibold text-brand hover:underline" onClick={() => onOpen("members")}>See all {g.memberCount} members</button>
      </section>
      <section className={`${card} space-y-3`} aria-label="Recent activity">
        <h2 className="text-base font-bold text-slate-900">Recent activity</h2>
        {!g.recentActivity.length ? <p className="text-sm text-slate-500">Nobody has written yet.{g.can.post ? " Start the first discussion." : ""}</p> : (
          <ul className="space-y-3">
            {g.recentActivity.map((m) => (
              <li key={m.id}>
                <Person person={m.author} size="xs" extra={
                  <span className="mt-0.5 block text-sm text-slate-700">
                    {m.isAnnouncement ? <strong>Announcement: </strong> : m.isReply ? <span className="text-slate-500">Reply: </span> : null}{m.preview}
                    <span className="block text-xs text-slate-500">{formatDateTime(m.createdAt)}</span>
                  </span>
                } />
              </li>
            ))}
          </ul>
        )}
        <button type="button" className="text-sm font-semibold text-brand hover:underline" onClick={() => onOpen("discussions")}>Open the discussions</button>
      </section>
    </div>
  );
}
