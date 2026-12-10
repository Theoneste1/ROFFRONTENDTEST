"use client";

/** Olympiad Camp Invitations (owner 2026-12-06): staff queries and the student's private link. */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { campInvitationsApi, type CampAnswer, type CampInput, type MyCampInvitation } from "../api/camp-invitations";
import { queryKeys } from "../query/keys";

const K = queryKeys.admin.campInvitations;

export const useCampTemplate = (enabled: boolean) => useQuery({ queryKey: K.template(), queryFn: campInvitationsApi.template, enabled });
export const useCampCamps = (enabled: boolean) => useQuery({ queryKey: K.camps(), queryFn: campInvitationsApi.camps, enabled });
export const useCampSubjects = (enabled: boolean) => useQuery({ queryKey: K.subjects(), queryFn: campInvitationsApi.subjects, enabled });
export const useCampSenders = (enabled: boolean) => useQuery({ queryKey: K.senders(), queryFn: campInvitationsApi.senders, enabled });
export const useCampCandidates = (disciplineId: string | null) =>
  useQuery({ queryKey: K.candidates(disciplineId ?? ""), queryFn: () => campInvitationsApi.candidates(disciplineId!), enabled: !!disciplineId });
/** The invitations of a subject; re-read every 20 s while an e-mail is still queued (the outbox sends in the background). */
export const useCampInvitations = (disciplineId: string | null) =>
  useQuery({
    queryKey: K.invitations(disciplineId ?? ""),
    queryFn: () => campInvitationsApi.invitations(disciplineId!),
    enabled: !!disciplineId,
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
export function useSaveCamp() {
  const refresh = useRefresh();
  return useMutation({ mutationFn: (c: { disciplineId: string; input: CampInput }) => campInvitationsApi.saveCamp(c.disciplineId, c.input), onSuccess: refresh });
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
  return useMutation({ mutationFn: (s: { disciplineId: string; studentIds: string[] }) => campInvitationsApi.send(s.disciplineId, s.studentIds), onSuccess: refresh });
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
