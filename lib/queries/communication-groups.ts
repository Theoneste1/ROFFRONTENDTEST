"use client";

/** Communication Groups (owner 2026-12-13): queries and changes. */
import { LIST_PAGE_SIZE } from "@/lib/list-page-size";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  communicationGroupsApi as api, type CreateGroupInput, type GroupMessagesView, type GroupPollInput, type GroupReactionType, type GroupRole, type GroupScope,
  type PostingPolicy,
} from "../api/communication-groups";
import { queryKeys } from "../query/keys";

const K = queryKeys.communicationGroups;

export const useGroups = (q: { scope: GroupScope; search?: string; archived?: boolean; page?: number }, enabled = true) =>
  useQuery({ queryKey: K.list(q), queryFn: () => api.list({ ...q, limit: LIST_PAGE_SIZE }), enabled, placeholderData: keepPreviousData });
export const useGroup = (id: string) => useQuery({ queryKey: K.group(id), queryFn: () => api.overview(id), retry: false });
export const useGroupMembers = (id: string, q: { search?: string; role?: GroupRole; page?: number }, enabled = true) =>
  useQuery({ queryKey: K.members(id, q), queryFn: () => api.members(id, { ...q, limit: LIST_PAGE_SIZE }), placeholderData: keepPreviousData, enabled });
export const useGroupCandidates = (id: string, q: { search: string; role?: string }) =>
  useQuery({ queryKey: K.candidates(id, q), queryFn: () => api.candidates(id, { ...q, limit: 20 }), enabled: q.search.trim().length >= 2 || !!q.role, placeholderData: keepPreviousData });
export const useGroupPeople = (q: { search: string; role?: string }) =>
  useQuery({ queryKey: [...K.all, "people", q], queryFn: () => api.people({ ...q, limit: 20 }), enabled: q.search.trim().length >= 2 || !!q.role, placeholderData: keepPreviousData });
export const useGroupSources = (enabled: boolean) => useQuery({ queryKey: [...K.all, "sources"], queryFn: api.sources, enabled, staleTime: 60_000 });
export const useGroupMessages = (id: string, q: { view?: GroupMessagesView; search?: string; page?: number }) =>
  useQuery({ queryKey: K.messages(id, q), queryFn: () => api.messages(id, { ...q, limit: LIST_PAGE_SIZE }), placeholderData: keepPreviousData, refetchInterval: 60_000 });
export const useGroupReplies = (id: string, messageId: string, enabled: boolean) =>
  useQuery({ queryKey: K.replies(id, messageId), queryFn: () => api.replies(id, messageId, { limit: 100 }), enabled });
export const useGroupReports = (id: string, status: "OPEN" | "RESOLVED" | undefined, page: number, enabled: boolean) =>
  useQuery({ queryKey: [...K.group(id), "reports", status ?? "all", page], queryFn: () => api.reports(id, { status, page }), enabled, placeholderData: keepPreviousData });
export const useGroupEmails = (id: string, page: number, enabled: boolean) =>
  useQuery({
    queryKey: [...K.group(id), "emails", page], queryFn: () => api.emails(id, { page }), enabled, placeholderData: keepPreviousData,
    refetchInterval: (q) => (q.state.data?.data.some((e) => e.waiting > 0) ? 15_000 : false),
  });
export const useGroupEmail = (id: string, emailId: string | null, status: "PENDING" | "SENT" | "FAILED" | undefined, page: number) =>
  useQuery({ queryKey: [...K.group(id), "email", emailId ?? "", status ?? "all", page], queryFn: () => api.email(id, emailId!, { status, page }), enabled: !!emailId, placeholderData: keepPreviousData });

/** After a change in a group: everything of that group is re-read (and the lists). */
function useGroupMutation<A, R>(id: string, fn: (a: A) => Promise<R>, opts: { refreshOnError?: boolean } = {}) {
  const qc = useQueryClient();
  const refresh = () => Promise.all([qc.invalidateQueries({ queryKey: K.group(id) }), qc.invalidateQueries({ queryKey: [...K.all, "list"] })]);
  return useMutation({ mutationFn: fn, onSuccess: refresh, ...(opts.refreshOnError && { onError: () => { void refresh(); } }) });
}

export function useCreateGroup() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: (input: CreateGroupInput) => api.create(input), onSuccess: () => qc.invalidateQueries({ queryKey: K.all }) });
}
// A refused save (someone else changed the group) re-reads the group, so "load the latest" shows their change.
export const useUpdateGroup = (id: string) => useGroupMutation(id, (input: { name?: string; description?: string | null; postingPolicy?: PostingPolicy; adminsCanEmail?: boolean; expectedVersion?: number }) => api.update(id, input), { refreshOnError: true });
export const useArchiveGroup = (id: string) => useGroupMutation(id, (archived: boolean) => (archived ? api.archive(id) : api.restore(id)));
export const useGroupPicture = (id: string) => useGroupMutation(id, (file: File | null) => (file ? api.setPicture(id, file) : api.removePicture(id)));
export const useAddMembers = (id: string) => useGroupMutation(id, (a: { userIds: string[]; role?: GroupRole }) => api.addMembers(id, a.userIds, a.role));
export const useImportMembers = (id: string) => useGroupMutation(id, (a: Parameters<typeof api.importMembers>[1]) => api.importMembers(id, a));
export const useSetMemberRole = (id: string) => useGroupMutation(id, (a: { userId: string; role: GroupRole }) => api.setRole(id, a.userId, a.role));
export const useRemoveMember = (id: string) => useGroupMutation(id, (userId: string) => api.removeMember(id, userId));
export const usePostMessage = (id: string) =>
  useGroupMutation(id, (a: { body: string; parentId?: string; isAnnouncement?: boolean; isQuestion?: boolean; attachmentIds?: string[]; poll?: GroupPollInput }) => api.post(id, a));
// Group chat (owner 2026-12-19)
export const useReact = (id: string) => useGroupMutation(id, (a: { messageId: string; type: GroupReactionType; on: boolean }) => api.react(id, a.messageId, a.type, a.on));
export const usePollAction = (id: string) => useGroupMutation(id, (a: { messageId: string; action: "vote" | "unvote" | "close" | "edit"; optionIds?: string[]; edit?: Partial<GroupPollInput> }): Promise<unknown> => {
  switch (a.action) {
    case "vote": return api.vote(id, a.messageId, a.optionIds ?? []);
    case "unvote": return api.unvote(id, a.messageId);
    case "close": return api.closePoll(id, a.messageId);
    default: return api.editPoll(id, a.messageId, a.edit ?? {});
  }
});
export const usePollVoters = (id: string, messageId: string | null) =>
  useQuery({ queryKey: [...K.group(id), "poll-voters", messageId ?? ""], queryFn: () => api.pollVoters(id, messageId!), enabled: !!messageId });
export const useMemberCard = (id: string, userId: string | null) =>
  useQuery({ queryKey: [...K.group(id), "member-card", userId ?? ""], queryFn: () => api.memberCard(id, userId!), enabled: !!userId, staleTime: 60_000 });
export const useEditMessage = (id: string) => useGroupMutation(id, (a: { messageId: string; body: string }) => api.edit(id, a.messageId, a.body));
export const useMessageAction = (id: string) => useGroupMutation(id, (a: { messageId: string; action: "delete" | "pin" | "unpin" | "hide" | "unhide" | "report"; reason?: string }): Promise<unknown> => {
  switch (a.action) {
    case "delete": return api.remove(id, a.messageId);
    case "pin": return api.pin(id, a.messageId, true);
    case "unpin": return api.pin(id, a.messageId, false);
    case "hide": return api.hide(id, a.messageId, true);
    case "unhide": return api.hide(id, a.messageId, false);
    default: return api.report(id, a.messageId, a.reason ?? "");
  }
});
export const useResolveReport = (id: string) => useGroupMutation(id, (a: { reportId: string; hideMessage?: boolean; note?: string }) => api.resolve(id, a.reportId, { hideMessage: a.hideMessage, note: a.note }));
export const useSendGroupEmail = (id: string) => useGroupMutation(id, (a: Parameters<typeof api.sendEmail>[1]) => api.sendEmail(id, a));
export const useRetryGroupEmail = (id: string) => useGroupMutation(id, (emailId: string) => api.retryEmail(id, emailId));
