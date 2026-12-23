"use client";

/** Google Contacts sync (owner 2026-12-14): queries and changes. */
import { LIST_PAGE_SIZE } from "@/lib/list-page-size";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { googleContactsApi as api, type ProposalsQuery } from "../api/google-contacts";
import { pollWhileRunning } from "../google-contacts/rules";
import { queryKeys } from "../query/keys";

const K = queryKeys.googleContacts;

export const useGoogleContactsStatus = () =>
  useQuery({ queryKey: K.status(), queryFn: api.status, refetchInterval: (q) => (q.state.data?.running ? 3_000 : false) });
export const useGoogleContactsRun = (id: string | null) =>
  useQuery({ queryKey: K.run(id ?? ""), queryFn: () => api.run(id!), enabled: !!id, refetchInterval: (q) => pollWhileRunning(q.state.data?.status) });
export const useGoogleContactsRuns = () => useQuery({ queryKey: K.runs(), queryFn: () => api.runs({ limit: 5 }) });
export const useGoogleContactsProposals = (id: string | null, q: ProposalsQuery, enabled: boolean) =>
  useQuery({ queryKey: K.proposals(id ?? "", q), queryFn: () => api.proposals(id!, { ...q, limit: LIST_PAGE_SIZE }), enabled: !!id && enabled, placeholderData: keepPreviousData });

export function useConnectGoogle() {
  return useMutation({ mutationFn: api.connect });
}
export function useDisconnectGoogle() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: api.disconnect, onSuccess: () => qc.invalidateQueries({ queryKey: K.all }) });
}
export function useStartDryRun() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: api.startDryRun, onSettled: () => qc.invalidateQueries({ queryKey: K.all }) });
}
