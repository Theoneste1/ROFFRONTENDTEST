"use client";

/** Communication Groups (owner 2026-12-13): pieces shared by the group pages. */
import { Paperclip, Users } from "lucide-react";
import type { ReactNode } from "react";
import { saveFile } from "@/lib/api/client";
import { errorMessage } from "@/lib/api/errors";
import { communicationGroupsApi, type GroupAttachment, type GroupPerson, type GroupRole } from "@/lib/api/communication-groups";
import { GROUP_ROLE_LABEL, avatarUserOf, fileSize, lmsRoleLabel } from "@/lib/communication-groups/rules";
import { AvatarBadge, useAvatarSrc } from "@/app/components/account/UserAvatar";

export const card = "rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200 sm:p-5";
const fieldBase = "rounded-lg border border-slate-300 bg-white text-slate-900 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20";
export const field = `mt-1 block w-full px-3 py-2 text-sm ${fieldBase}`;
/** A field as wide as its content (filters beside a search box); `field` is always full width. */
export const fieldAuto = `w-auto px-3 py-2 text-sm ${fieldBase}`;
/** A small field as wide as its content (a member's role in a row). */
export const fieldSmall = `w-auto px-2 py-1 text-xs ${fieldBase}`;
/** A list showing the previous page while the next one loads is dimmed (with aria-busy), never mistaken for the new page. */
export const dim = (loading: boolean) => (loading ? "opacity-50 transition-opacity" : "transition-opacity");
export const label = "block text-sm font-semibold text-slate-700";
export type Msg = { tone: "success" | "error" | "info"; text: string } | null;

const ROLE_TONE: Record<GroupRole, string> = {
  ADMIN: "bg-brand/10 text-brand", MODERATOR: "bg-amber-50 text-amber-800", MEMBER: "bg-slate-100 text-slate-700",
};

export function GroupRoleBadge({ role }: { role: GroupRole }) {
  return <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-semibold ${ROLE_TONE[role]}`}>{GROUP_ROLE_LABEL[role]}</span>;
}

/** A person: picture, display name, @username, LMS role (and the group role when given). `onOpen`: the name and @username open the member's card. */
export function Person({ person, groupRole, size = "sm", extra, onOpen }: { person: GroupPerson; groupRole?: GroupRole; size?: "xs" | "sm" | "md"; extra?: ReactNode; onOpen?: (userId: string) => void }) {
  const open = onOpen && person.id ? () => onOpen(person.id!) : undefined;
  return (
    <span className="flex min-w-0 items-center gap-3">
      <AvatarBadge user={avatarUserOf(person)} size={size} />
      <span className="min-w-0">
        <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
          {open
            ? <button type="button" className="truncate text-left font-semibold text-slate-900 hover:text-brand hover:underline" onClick={open} data-testid="member-name">{person.displayName}</button>
            : <span className="truncate font-semibold text-slate-900">{person.displayName}</span>}
          {groupRole && groupRole !== "MEMBER" && <GroupRoleBadge role={groupRole} />}
        </span>
        <span className="block truncate text-xs text-slate-500">
          {person.username ? (open ? <button type="button" className="hover:text-brand hover:underline" onClick={open}>@{person.username}</button> : `@${person.username}`) : ""}
          {person.role ? `${person.username ? " · " : ""}${lmsRoleLabel(person.role)}` : ""}
        </span>
        {extra}
      </span>
    </span>
  );
}

/** The group's picture (fetched with the session), or a neutral icon. */
export function GroupPicture({ url, name, size = "md" }: { url: string | null; name: string; size?: "sm" | "md" | "lg" }) {
  const src = useAvatarSrc(url);
  const box = size === "lg" ? "h-16 w-16" : size === "sm" ? "h-9 w-9" : "h-12 w-12";
  return (
    <span className={`inline-flex flex-shrink-0 items-center justify-center overflow-hidden rounded-xl bg-brand/10 text-brand ${box}`} aria-hidden="true">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {src ? <img src={src} alt="" className="h-full w-full object-cover" /> : <Users className={size === "lg" ? "h-7 w-7" : "h-5 w-5"} />}
      <span className="sr-only">{name}</span>
    </span>
  );
}

/** A shared file: its name and size; downloads with the session. */
export function AttachmentLink({ groupId, messageId, file, onError }: { groupId: string; messageId: string; file: GroupAttachment; onError: (text: string) => void }) {
  return (
    <button
      type="button"
      className="inline-flex max-w-full items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
      onClick={async () => {
        try { saveFile(await communicationGroupsApi.attachment(groupId, messageId, file.id, file.name)); } catch (e) { onError(errorMessage(e)); }
      }}
    >
      <Paperclip className="h-3.5 w-3.5 flex-shrink-0" aria-hidden="true" />
      <span className="truncate">{file.name}</span>
      <span className="flex-shrink-0 text-slate-500">{fileSize(file.size)}</span>
    </button>
  );
}
