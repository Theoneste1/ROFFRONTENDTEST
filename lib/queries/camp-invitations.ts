"use client";

/** December Camp management (owner 2026-12-06/10/11): staff, student and school-representative queries. */
import { customReportsApi } from "@/lib/reports/custom-reports";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  campInvitationsApi, type CampAnswer, type CampInput, type CampInvitationRow, type CandidateFilters, type InvitationFilters, type NotifyInput, type StudentInvitation,
} from "../api/camp-invitations";
import { queryKeys } from "../query/keys";

const K = queryKeys.admin.campInvitations;

export const useCampTemplate = (enabled: boolean) => useQuery({ queryKey: K.template(), queryFn: campInvitationsApi.template, enabled });
export const useCampCamps = (enabled: boolean) => useQuery({ queryKey: K.camps(), queryFn: campInvitationsApi.camps, enabled });
/** The camps, subjects and levels a sender chooses from. */
export const useCampOptions = (enabled: boolean) => useQuery({ queryKey: K.options(), queryFn: campInvitationsApi.options, enabled });
export const useCampSenders = (enabled: boolean) => useQuery({ queryKey: K.senders(), queryFn: campInvitationsApi.senders, enabled });
export const useCampSchools = (search: string) =>
  useQuery({ queryKey: [...K.all, "schools", search], queryFn: () => campInvitationsApi.schools(search), enabled: search.trim().length >= 2, staleTime: 60_000 });
/** Every active student, filtered, a page at a time (the previous page stays shown while the next one loads). */
export const useCampCandidates = (filters: CandidateFilters | null) =>
  useQuery({ queryKey: K.candidates(filters ?? {}), queryFn: () => campInvitationsApi.candidates(filters!), enabled: !!filters?.campId, placeholderData: keepPreviousData });
export const useCampReview = (campId: string | null) =>
  useQuery({ queryKey: [...K.all, "review", campId ?? ""], queryFn: () => campInvitationsApi.review(campId!), enabled: !!campId });
/** The invitations; re-read every 20 s while an e-mail is still queued (the outbox sends in the background). */
export const useCampInvitations = (filters: InvitationFilters | null) =>
  useQuery({
    queryKey: K.invitations(filters ?? {}),
    queryFn: () => campInvitationsApi.invitations(filters!),
    enabled: !!filters,
    placeholderData: keepPreviousData,
    refetchInterval: (q) => (q.state.data?.invitations.some((i) => i.status === "QUEUED" || i.emailState === "PENDING") ? 20_000 : false),
  });
export const useCampDashboard = (q: { campId?: string; schoolId?: string }, enabled = true) =>
  useQuery({ queryKey: [...K.all, "dashboard", q], queryFn: () => campInvitationsApi.dashboard(q), enabled });
/** A publication's progress: re-read every 3 s until finished. */
export const useCampPublication = (id: string | null) =>
  useQuery({
    queryKey: [...K.all, "publication", id ?? ""],
    queryFn: () => campInvitationsApi.publication(id!),
    enabled: !!id,
    refetchInterval: (q) => (q.state.data?.finished ? false : 3_000),
  });
export const useCampEmails = (q: { campId?: string; invitationId?: string } | null) =>
  useQuery({ queryKey: [...K.all, "emails", q ?? {}], queryFn: () => campInvitationsApi.emails(q!), enabled: !!q && !!(q.campId || q.invitationId) });
export const useCampNotices = (campId?: string) =>
  useQuery({ queryKey: [...K.all, "notices", campId ?? ""], queryFn: () => campInvitationsApi.notices(campId) });
export const useNoticeRecipientUsers = (search: string) =>
  useQuery({ queryKey: [...K.all, "recipient-users", search], queryFn: () => campInvitationsApi.recipientUsers(search), enabled: search.trim().length >= 2, staleTime: 60_000 });
export const useCampCorrections = (id: string | null) =>
  useQuery({ queryKey: [...K.all, "corrections", id ?? ""], queryFn: () => campInvitationsApi.corrections(id!), enabled: !!id });

/** After any change: everything of this feature is re-read. */
function useRefresh() {
  const qc = useQueryClient();
  return () => qc.invalidateQueries({ queryKey: K.all });
}

function useStaffMutation<A, R>(fn: (a: A) => Promise<R>) {
  const refresh = useRefresh();
  return useMutation({ mutationFn: fn, onSuccess: refresh });
}

export const useSaveCampTemplate = () => useStaffMutation((t: { subject: string; body: string }) => campInvitationsApi.saveTemplate(t.subject, t.body));
export const useRestoreCampTemplate = () => useStaffMutation(() => campInvitationsApi.restoreTemplate());
/** Create a camp (no id) or change one. */
export const useSaveCamp = () => useStaffMutation((c: { campId?: string; input: CampInput }) => (c.campId ? campInvitationsApi.saveCamp(c.campId, c.input) : campInvitationsApi.createCamp(c.input)));
export const useDeleteCamp = () => useStaffMutation((campId: string) => campInvitationsApi.deleteCamp(campId));
export const useGrantSender = () => useStaffMutation((g: { userId: string; reason: string; expiresAt?: string; access?: "SEND" | "SELECT" }) => campInvitationsApi.grantSender(g.userId, g.reason, g.expiresAt, g.access));
export const useRevokeSender = () => useStaffMutation((overrideId: string) => campInvitationsApi.revokeSender(overrideId));
export const useAssignCampers = () => useStaffMutation((a: { campId: string; disciplineId?: string; studentIds: string[] }) => campInvitationsApi.assign(a.campId, a.disciplineId, a.studentIds));
/** Invite the students of a saved report (owner 2027-01-01). */
export const useAssignFromReport = () => useStaffMutation((a: { reportId: string; campId: string; disciplineId?: string }) => customReportsApi.assignToCamp(a.reportId, a.campId, a.disciplineId));
export const useUnassignCamper = () => useStaffMutation((id: string) => campInvitationsApi.unassign(id));
export const useUpdateCampInvitation = () => useStaffMutation((u: { id: string; stream?: string; disciplineId?: string }) => campInvitationsApi.updateInvitation(u.id, { stream: u.stream, disciplineId: u.disciplineId }));
export const usePublishCamp = () => useStaffMutation((p: { campId: string; schoolRecipients?: Record<string, string[]>; notifySchools?: boolean }) => campInvitationsApi.publish(p.campId, p.schoolRecipients, p.notifySchools ?? true));
export const useNotifyCamp = () => useStaffMutation((input: NotifyInput) => campInvitationsApi.notify(input));
export const useWithdrawCampNotice = () => useStaffMutation((recipientId: string) => campInvitationsApi.withdrawNotice(recipientId));
export const useRetryCampEmails = () => useStaffMutation((q: { campId?: string; schoolId?: string; invitationId?: string }) => campInvitationsApi.retry(q));
export const useResendCampInvitation = () => useStaffMutation((r: { id: string; reason: string }) => campInvitationsApi.resend(r.id, r.reason));
export const useMoveCampInvitation = () => useStaffMutation((m: { id: string; campId: string; reason: string }) => campInvitationsApi.move(m.id, m.campId, m.reason));
export const useRemindCampStudents = () => useStaffMutation((q: { campId: string; schoolId?: string; invitationIds?: string[]; missingForm?: boolean }) => campInvitationsApi.remindStudents(q));
export const useRemindCampSchools = () => useStaffMutation((q: { campId: string; schoolIds?: string[] }) => campInvitationsApi.remindSchools(q));
export const useCorrectCampResponse = () => useStaffMutation((c: { id: string; answer: CampAnswer & { reason: string } }) => campInvitationsApi.correctResponse(c.id, c.answer));

// ── The signed-in student's own invitations ───────────────────────────────────────────────────────────────────────
const MINE = ["camp-invitation", "mine"] as const;

/** The student's invitations (also decides the sidebar item: re-read at most every 10 minutes). */
export const useMyCampInvitations = (enabled: boolean) =>
  useQuery({ queryKey: MINE, queryFn: campInvitationsApi.mine, enabled, staleTime: 10 * 60_000 });
export const useMyCampInvitation = (id: string) =>
  useQuery({ queryKey: [...MINE, "one", id], queryFn: () => campInvitationsApi.myInvitation(id), retry: false });
export const useMyCampLetter = (id: string, enabled = true) =>
  useQuery({ queryKey: [...MINE, "letter", id], queryFn: () => campInvitationsApi.myLetter(id), retry: false, enabled, staleTime: Infinity });
export function useAnswerMyCampInvitation(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (a: CampAnswer) => campInvitationsApi.answerMine(id, a),
    onSuccess: (data) => {
      qc.setQueryData<StudentInvitation>([...MINE, "one", id], data);
      qc.setQueryData<StudentInvitation[]>(MINE, (old) => old?.map((i) => (i.id === id ? data : i)));
    },
  });
}

/** Upload the signed Parental Release Form (owner 2026-12-12): the invitation comes back with the form marked uploaded. */
export function useUploadMyParentalForm(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (file: File) => campInvitationsApi.uploadMyParentalForm(id, file),
    onSuccess: (data) => {
      qc.setQueryData<StudentInvitation>([...MINE, "one", id], data);
      qc.setQueryData<StudentInvitation[]>(MINE, (old) => old?.map((i) => (i.id === id ? data : i)));
    },
  });
}

// ── What a notice shared with me (Teachers, Coaches, Head Coaches, ROF Staff, Administrators) ─────────────────
export const useSharedCampInvitations = (enabled = true) =>
  useQuery({ queryKey: ["camp-invitation", "shared"], queryFn: campInvitationsApi.shared, enabled, staleTime: 5 * 60_000 });

// ── The school representatives (Teachers of the school) ───────────────────────────────────────────────────────
const SCHOOL = ["camp-invitation", "school"] as const;

export const useSchoolCampInvitations = (enabled: boolean, campId?: string) =>
  useQuery({ queryKey: [...SCHOOL, campId ?? ""], queryFn: () => campInvitationsApi.school(campId), enabled, staleTime: 10 * 60_000 });
export function useSchoolCampRemind() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: (campId: string) => campInvitationsApi.schoolRemind(campId), onSuccess: () => qc.invalidateQueries({ queryKey: SCHOOL }) });
}

/** The December Camp list (owner 2026-12-22): every sent invitation, all pages (200 a page). Re-read every minute. */
export const useCampList = (enabled = true) =>
  useQuery({
    queryKey: [...K.all, "camp-list"],
    enabled,
    refetchInterval: 60_000,
    queryFn: async () => {
      const rows: CampInvitationRow[] = [];
      for (let page = 1; page <= 20; page++) {
        const r = await campInvitationsApi.invitations({ status: "PUBLISHED", limit: 200, page });
        rows.push(...r.invitations);
        if (rows.length >= r.total || r.invitations.length === 0) break;
      }
      return rows;
    },
  });
