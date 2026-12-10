"use client";

/** Olympiad Camp Invitations (owner 2026-12-06): staff queries and the student's private link. */
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { campInvitationsApi, type CampAnswer, type CampInput, type CandidateFilters, type MyCampInvitation } from "../api/camp-invitations";
import { queryKeys } from "../query/keys";

const K = queryKeys.admin.campInvitations;

export const useCampTemplate = (enabled: boolean) => useQuery({ queryKey: K.template(), queryFn: campInvitationsApi.template, enabled });
export const useCampCamps = (enabled: boolean) => useQuery({ queryKey: K.camps(), queryFn: campInvitationsApi.camps, enabled });
/** The camps and the subjects a sender chooses from. */
export const useCampOptions = (enabled: boolean) => useQuery({ queryKey: K.options(), queryFn: campInvitationsApi.options, enabled });
export const useCampSenders = (enabled: boolean) => useQuery({ queryKey: K.senders(), queryFn: campInvitationsApi.senders, enabled });
/** Every active student, filtered, a page at a time (the previous page stays shown while the next one loads). */
export const useCampCandidates = (filters: CandidateFilters | null) =>
  useQuery({ queryKey: K.candidates(filters ?? {}), queryFn: () => campInvitationsApi.candidates(filters!), enabled: !!filters?.campId, placeholderData: keepPreviousData });
/** The invitations of a camp; re-read every 20 s while an e-mail is still queued (the outbox sends in the background). */
export const useCampInvitations = (campId: string | null) =>
  useQuery({
    queryKey: K.invitations(campId ?? ""),
    queryFn: () => campInvitationsApi.invitations(campId!),
    enabled: !!campId,
    refetchInterval: (q) => (q.state.data?.invitations.some((i) => i.studentDelivery === "PENDING" || i.teacherDeliveries.includes("PENDING")) ? 20_000 : false),
  });

/** After any change: everything of this feature is re-read. */
function useRefresh() {
  const qc = useQueryClient();
  return () => qc.invalidateQueries({ queryKey: K.all });
}

export function useSaveCampTemplate() {
  const refresh = useRefresh();
  return useMutation({ mutationFn: (t: { subject: string; body: string }) => campInvitationsApi.saveTemplate(t.subject, t.body), onSuccess: refresh });
}
export function useRestoreCampTemplate() {
  const refresh = useRefresh();
  return useMutation({ mutationFn: campInvitationsApi.restoreTemplate, onSuccess: refresh });
}
export function useUploadLetterhead() {
  const refresh = useRefresh();
  return useMutation({ mutationFn: (file: File) => campInvitationsApi.uploadLetterhead(file), onSuccess: refresh });
}
export function useRestoreLetterhead() {
  const refresh = useRefresh();
  return useMutation({ mutationFn: campInvitationsApi.restoreLetterhead, onSuccess: refresh });
}
/** Create a camp (no id) or change one. */
export function useSaveCamp() {
  const refresh = useRefresh();
  return useMutation({ mutationFn: (c: { campId?: string; input: CampInput }) => (c.campId ? campInvitationsApi.saveCamp(c.campId, c.input) : campInvitationsApi.createCamp(c.input)), onSuccess: refresh });
}
export function useDeleteCamp() {
  const refresh = useRefresh();
  return useMutation({ mutationFn: (campId: string) => campInvitationsApi.deleteCamp(campId), onSuccess: refresh });
}
export function useSetCampStream() {
  const refresh = useRefresh();
  return useMutation({ mutationFn: (s: { id: string; stream: string }) => campInvitationsApi.setStream(s.id, s.stream), onSuccess: refresh });
}
export function useGrantSender() {
  const refresh = useRefresh();
  return useMutation({ mutationFn: (g: { userId: string; reason: string; expiresAt?: string }) => campInvitationsApi.grantSender(g.userId, g.reason, g.expiresAt), onSuccess: refresh });
}
export function useRevokeSender() {
  const refresh = useRefresh();
  return useMutation({ mutationFn: (overrideId: string) => campInvitationsApi.revokeSender(overrideId), onSuccess: refresh });
}
export function useSendCampInvitations() {
  const refresh = useRefresh();
  return useMutation({ mutationFn: (s: { campId: string; disciplineId: string; studentIds: string[] }) => campInvitationsApi.send(s.campId, s.disciplineId, s.studentIds), onSuccess: refresh });
}
export function useRetryCampInvitation() {
  const refresh = useRefresh();
  return useMutation({ mutationFn: (id: string) => campInvitationsApi.retry(id), onSuccess: refresh });
}
export function useResendCampInvitation() {
  const refresh = useRefresh();
  return useMutation({ mutationFn: (r: { id: string; reason: string }) => campInvitationsApi.resend(r.id, r.reason), onSuccess: refresh });
}

export const usePublicCampInvitation = (token: string) =>
  useQuery({ queryKey: ["camp-invitation", "public", token], queryFn: () => campInvitationsApi.publicView(token), retry: false, enabled: token.length > 0 });
export const usePublicCampLetter = (token: string, enabled: boolean) =>
  useQuery({ queryKey: ["camp-invitation", "letter", token], queryFn: () => campInvitationsApi.publicLetter(token), retry: false, enabled: enabled && token.length > 0, staleTime: Infinity });
// ── The signed-in student's own invitations (owner 2026-12-10) ──────────────────────────────────────────────────
const MINE = ["camp-invitation", "mine"] as const;

/** The student's invitations (also decides the sidebar item: re-read at most every 10 minutes). */
export const useMyCampInvitations = (enabled: boolean) =>
  useQuery({ queryKey: MINE, queryFn: campInvitationsApi.mine, enabled, staleTime: 10 * 60_000 });
export const useMyCampLetter = (id: string, enabled = true) =>
  useQuery({ queryKey: [...MINE, "letter", id], queryFn: () => campInvitationsApi.myLetter(id), retry: false, enabled, staleTime: Infinity });
export function useAnswerMyCampInvitation(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (a: CampAnswer) => campInvitationsApi.answerMine(id, a),
    onSuccess: (data) => qc.setQueryData<MyCampInvitation[]>(MINE, (old) => old?.map((i) => (i.id === id ? data : i))),
  });
}

export function useRespondCampInvitation(token: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (a: CampAnswer) => campInvitationsApi.respond(token, a),
    onSuccess: (data) => qc.setQueryData(["camp-invitation", "public", token], data),
  });
}
