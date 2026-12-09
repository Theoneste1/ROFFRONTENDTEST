"use client";

/** Competitions (capability `competitions`): public, administration and resources queries. */
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  competitionPublicResourcesApi, competitionResourcesAdminApi, competitionResourcesApi, competitionsAdminApi, competitionsPublicApi,
  type CompetitionCategory, type CompetitionRegistrationStatus, type EditionInput, type RegistrationCorrection, type RegistrationFilters,
  type ResourceAction, type ResourceFilters, type ResourceMetadataInput,
} from "../api/competitions";
import { queryKeys } from "../query/keys";

const K = queryKeys.competitions;

// ─── Public ─────────────────────────────────────────────────────────────────

export const useCurrentEdition = (enabled: boolean) =>
  useQuery({ queryKey: K.currentEdition(), queryFn: competitionsPublicApi.currentEdition, enabled, staleTime: 60_000 });

export const useCompetitionBanks = (enabled: boolean) =>
  useQuery({ queryKey: K.banks(), queryFn: async () => (await competitionsPublicApi.banks()).banks, enabled, staleTime: 10 * 60_000 });

// ─── Administration ─────────────────────────────────────────────────────────

export const useEditions = (enabled: boolean) => useQuery({ queryKey: K.admin.editions(), queryFn: competitionsAdminApi.editions, enabled, retry: false });

export const useRegistrations = (filters: RegistrationFilters, enabled: boolean) =>
  useQuery({ queryKey: K.admin.registrations(filters), queryFn: () => competitionsAdminApi.registrations(filters), enabled, placeholderData: keepPreviousData });

export const useRegistrationStats = (editionId: string, enabled: boolean) =>
  useQuery({ queryKey: K.admin.stats(editionId), queryFn: () => competitionsAdminApi.stats(editionId || undefined), enabled });

export const useRegistration = (id: string, enabled: boolean) =>
  useQuery({ queryKey: K.admin.registration(id), queryFn: () => competitionsAdminApi.registration(id), enabled });

function useRefreshAdmin() {
  const qc = useQueryClient();
  return () => qc.invalidateQueries({ queryKey: K.admin.all });
}

export function useSaveEdition() {
  const refresh = useRefreshAdmin();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id?: string; input: EditionInput }) => (id ? competitionsAdminApi.updateEdition(id, input) : competitionsAdminApi.createEdition(input)),
    onSuccess: () => {
      void refresh();
      void qc.invalidateQueries({ queryKey: K.currentEdition() });
    },
  });
}

export function useChangeRegistrationStatus(id: string) {
  const refresh = useRefreshAdmin();
  return useMutation({
    mutationFn: ({ toStatus, reason }: { toStatus: CompetitionRegistrationStatus; reason?: string }) => competitionsAdminApi.changeStatus(id, toStatus, reason),
    onSuccess: refresh,
  });
}

export function useCorrectRegistration(id: string) {
  const refresh = useRefreshAdmin();
  return useMutation({ mutationFn: (body: RegistrationCorrection) => competitionsAdminApi.correct(id, body), onSuccess: refresh });
}

/**
 * Owner 2026-12-09: remove a registration for good (the school can register again). The lists and statistics refresh;
 * the removed registration's own page is not fetched again (it no longer exists).
 */
export function useRemoveRegistration(id: string) {
  const qc = useQueryClient();
  const gone = JSON.stringify(K.admin.registration(id));
  return useMutation({
    mutationFn: (reason: string) => competitionsAdminApi.remove(id, reason),
    onSuccess: () => qc.invalidateQueries({ queryKey: K.admin.all, predicate: (q) => JSON.stringify(q.queryKey) !== gone }),
  });
}

export function useLinkSchool(id: string) {
  const refresh = useRefreshAdmin();
  return useMutation({ mutationFn: (schoolId: string) => competitionsAdminApi.linkSchool(id, schoolId), onSuccess: refresh });
}

// ─── Resources ──────────────────────────────────────────────────────────────

export const usePublishedResources = (filters: ResourceFilters, enabled: boolean) =>
  useQuery({ queryKey: K.resources(filters), queryFn: () => competitionResourcesApi.list(filters), enabled, placeholderData: keepPreviousData });

export const useResourceFilterOptions = (category: CompetitionCategory, enabled: boolean) =>
  useQuery({ queryKey: K.resourceFilters(category), queryFn: () => competitionResourcesApi.filters(category), enabled, staleTime: 60_000 });

/** The same published resources for anyone, without signing in (owner 2026-12-08). */
export const usePublicResources = (filters: ResourceFilters, enabled: boolean) =>
  useQuery({ queryKey: K.publicResources(filters), queryFn: () => competitionPublicResourcesApi.list(filters), enabled, placeholderData: keepPreviousData });

export const usePublicResourceFilterOptions = (category: CompetitionCategory, enabled: boolean) =>
  useQuery({ queryKey: K.publicResourceFilters(category), queryFn: () => competitionPublicResourcesApi.filters(category), enabled, staleTime: 60_000 });

export const useAdminResources = (filters: ResourceFilters, enabled: boolean) =>
  useQuery({ queryKey: K.admin.resources(filters), queryFn: () => competitionResourcesAdminApi.list(filters), enabled, placeholderData: keepPreviousData });

export const useAdminResource = (id: string | null) =>
  useQuery({ queryKey: K.admin.resource(id ?? ""), queryFn: () => competitionResourcesAdminApi.get(id!), enabled: !!id });

function useRefreshResources() {
  const qc = useQueryClient();
  return () => Promise.all([qc.invalidateQueries({ queryKey: K.admin.all }), qc.invalidateQueries({ queryKey: ["competitions", "resources"] })]);
}

export function useCreateResource() {
  const refresh = useRefreshResources();
  return useMutation({ mutationFn: (form: FormData) => competitionResourcesAdminApi.create(form), onSuccess: refresh });
}

export function useUpdateResource(id: string) {
  const refresh = useRefreshResources();
  return useMutation({ mutationFn: (input: Partial<ResourceMetadataInput>) => competitionResourcesAdminApi.update(id, input), onSuccess: refresh });
}

export function useResourceFile(id: string) {
  const refresh = useRefreshResources();
  return useMutation({
    mutationFn: ({ kind, file }: { kind: "questionPaper" | "markingGuide"; file: File | null }) =>
      kind === "questionPaper"
        ? competitionResourcesAdminApi.replaceQuestionPaper(id, file!)
        : file
          ? competitionResourcesAdminApi.replaceMarkingGuide(id, file)
          : competitionResourcesAdminApi.removeMarkingGuide(id),
    onSuccess: refresh,
  });
}

export function useResourceAction(id: string) {
  const refresh = useRefreshResources();
  return useMutation({ mutationFn: (action: ResourceAction) => competitionResourcesAdminApi.action(id, action), onSuccess: refresh });
}
