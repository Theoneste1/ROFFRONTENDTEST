"use client";

/** Predefined e-mails (owner 2026-12-09): the Administrators' management and every sender's queries. */
import { LIST_PAGE_SIZE } from "@/lib/list-page-size";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { predefinedEmailsApi, type NewMember, type SendInput } from "../api/predefined-emails";
import { sendingOpen } from "../predefined-emails/rules";
import { queryKeys } from "../query/keys";

const K = queryKeys.admin.predefinedEmails;

// ── Manage (email.bulkSend) ─────────────────────────────────────────────────────────────────────────────────────

export const useManagedEmails = (enabled: boolean) => useQuery({ queryKey: K.manageList(), queryFn: predefinedEmailsApi.manageList, enabled });
export const usePredefinedSenders = (enabled: boolean) => useQuery({ queryKey: K.senders(), queryFn: predefinedEmailsApi.senders, enabled });
export const useEmailSignature = (enabled: boolean) => useQuery({ queryKey: K.signature(), queryFn: predefinedEmailsApi.signature, enabled });
export const useGroupSenders = (enabled: boolean) => useQuery({ queryKey: K.groupSenders(), queryFn: predefinedEmailsApi.groupSenders, enabled });
/** People who may be given sending access (q at least 2 characters). */
export const useSenderCandidates = (q: string) =>
  useQuery({ queryKey: K.candidates(q), queryFn: () => predefinedEmailsApi.senderCandidates(q), enabled: q.length >= 2, placeholderData: keepPreviousData });

/** After any change: everything of this feature is re-read. */
function useRefresh() {
  const qc = useQueryClient();
  return () => qc.invalidateQueries({ queryKey: K.all });
}

export function useCreateEmail() {
  const refresh = useRefresh();
  return useMutation({ mutationFn: predefinedEmailsApi.create, onSuccess: refresh });
}
export function useUpdateEmail() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (u: { id: string; input: Parameters<typeof predefinedEmailsApi.update>[1] }) => predefinedEmailsApi.update(u.id, u.input),
    onSuccess: refresh,
  });
}
export function useAddEmailAttachment() {
  const refresh = useRefresh();
  return useMutation({ mutationFn: (a: { id: string; file: File }) => predefinedEmailsApi.addAttachment(a.id, a.file), onSuccess: refresh });
}
export function useRemoveEmailAttachment() {
  const refresh = useRefresh();
  return useMutation({ mutationFn: (a: { id: string; attachmentId: string }) => predefinedEmailsApi.removeAttachment(a.id, a.attachmentId), onSuccess: refresh });
}
export function useGrantPredefinedSender() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (g: { userId: string; reason: string; expiresAt?: string }) => predefinedEmailsApi.grantSender(g.userId, g.reason, g.expiresAt),
    onSuccess: refresh,
  });
}
export function useRevokePredefinedSender() {
  const refresh = useRefresh();
  return useMutation({ mutationFn: (overrideId: string) => predefinedEmailsApi.revokeSender(overrideId), onSuccess: refresh });
}
/** Save the signature ("" removes it); every preview is re-read since they all end with it. */
export function useSaveEmailSignature() {
  const qc = useQueryClient();
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (signature: string) => predefinedEmailsApi.saveSignature(signature),
    onSuccess: (saved) => { qc.setQueryData(K.signature(), saved); return refresh(); },
  });
}
// Custom groups (owner 2026-12-09): after any change the whole feature is re-read (the sending page's groups too).
export const useCustomGroups = (enabled: boolean) => useQuery({ queryKey: K.customGroups(), queryFn: predefinedEmailsApi.customGroups, enabled });
export const useCustomGroupMembers = (groupId: string | null) =>
  useQuery({ queryKey: K.customGroupMembers(groupId ?? ""), queryFn: () => predefinedEmailsApi.customGroupMembers(groupId!), enabled: !!groupId });
/** Any active LMS account, students included (q at least 2 characters). */
export const useEmailAccounts = (q: string) =>
  useQuery({ queryKey: K.accounts(q), queryFn: () => predefinedEmailsApi.accounts(q), enabled: q.length >= 2, placeholderData: keepPreviousData });
export function useCreateCustomGroup() {
  const refresh = useRefresh();
  return useMutation({ mutationFn: predefinedEmailsApi.createCustomGroup, onSuccess: refresh });
}
export function useUpdateCustomGroup() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (u: { id: string; input: { name?: string; description?: string } }) => predefinedEmailsApi.updateCustomGroup(u.id, u.input),
    onSuccess: refresh,
  });
}
export function useDeleteCustomGroup() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (groupId: string) => predefinedEmailsApi.deleteCustomGroup(groupId),
    // Everything is re-read except the deleted group's own members (gone).
    onSuccess: (_, groupId) => qc.invalidateQueries({ queryKey: K.all, predicate: (q) => !q.queryKey.includes(groupId) }),
  });
}
export function useAddGroupMembers() {
  const refresh = useRefresh();
  return useMutation({ mutationFn: (a: { id: string; members: NewMember[] }) => predefinedEmailsApi.addCustomGroupMembers(a.id, a.members), onSuccess: refresh });
}
export function useRemoveGroupMember() {
  const refresh = useRefresh();
  return useMutation({ mutationFn: (r: { id: string; memberId: string }) => predefinedEmailsApi.removeCustomGroupMember(r.id, r.memberId), onSuccess: refresh });
}
export function useGrantGroupSender() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (g: { userId: string; reason: string; expiresAt?: string }) => predefinedEmailsApi.grantGroupSender(g.userId, g.reason, g.expiresAt),
    onSuccess: refresh,
  });
}
export function useRevokeGroupSender() {
  const refresh = useRefresh();
  return useMutation({ mutationFn: (overrideId: string) => predefinedEmailsApi.revokeGroupSender(overrideId), onSuccess: refresh });
}

// ── Send (emails.sendPredefined) ────────────────────────────────────────────────────────────────────────────────

/**
 * What recipients get for this subject and body (the live preview while editing, and before sending); `signature`
 * previews an unsaved signature instead of the saved one.
 */
export const useEmailPreview = (subject: string, body: string, enabled: boolean, signature?: string) =>
  useQuery({
    queryKey: K.preview(subject, body, signature),
    queryFn: () => predefinedEmailsApi.preview(subject, body, signature),
    enabled: enabled && (subject.trim() !== "" || body.trim() !== ""),
    placeholderData: keepPreviousData,
    staleTime: 5 * 60_000,
    retry: false,
  });

export const useSendableEmails = (enabled: boolean) => useQuery({ queryKey: K.sendable(), queryFn: predefinedEmailsApi.sendable, enabled });

export const useEmailSchools = (filters: { q: string; district: string; registered: "" | "true" | "false"; page: number }, enabled: boolean) =>
  useQuery({
    queryKey: K.schools(filters),
    queryFn: () =>
      predefinedEmailsApi.schools({ q: filters.q || undefined, district: filters.district || undefined, registered: filters.registered || undefined, page: filters.page, limit: LIST_PAGE_SIZE }),
    enabled,
    placeholderData: keepPreviousData,
  });

/** LMS people with an e-mail address (q at least 2 characters). */
export const useEmailPeople = (q: string) =>
  useQuery({ queryKey: K.people(q), queryFn: () => predefinedEmailsApi.people(q), enabled: q.length >= 2, placeholderData: keepPreviousData });

/** The groups this sender may add (emails.sendToGroups), with their address counts. */
export const useEmailGroups = (enabled: boolean) => useQuery({ queryKey: K.groups(), queryFn: predefinedEmailsApi.groups, enabled, staleTime: 60_000 });

export const useSendings = (page: number, enabled: boolean) =>
  useQuery({
    queryKey: K.sendings(page),
    queryFn: () => predefinedEmailsApi.sendings(page),
    enabled,
    placeholderData: keepPreviousData,
    // The outbox sends in the background: re-read while a sending is still going.
    refetchInterval: (q) => (q.state.data?.data.some((s) => sendingOpen(s.status)) ? 15_000 : false),
  });

export const useSending = (id: string | null) =>
  useQuery({
    queryKey: K.sending(id ?? ""),
    queryFn: () => predefinedEmailsApi.sending(id!),
    enabled: !!id,
    refetchInterval: (q) => (q.state.data && sendingOpen(q.state.data.status) ? 10_000 : false),
  });

export function useSendPredefinedEmail() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (s: { emailId: string; input: SendInput }) => predefinedEmailsApi.send(s.emailId, s.input),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["predefined-emails", "sendings"] }),
  });
}
