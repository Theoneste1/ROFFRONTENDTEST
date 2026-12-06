"use client";

/**
 * Sidebar Menu Management (owner 2026-12-06). The menus hidden for the signed-in user's role are re-read every two
 * minutes and when the tab comes back into view, so a change reaches everyone without signing out; an administrator's
 * own sidebar follows at once after saving. Until it answers, if it fails, or on an older backend, nothing is hidden.
 */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { sidebarVisibilityApi } from "../api/sidebar-visibility";
import { hasFeature } from "../api/capabilities";
import { useSession } from "../auth/session";
import { effectiveHidden, PORTAL_OF } from "../navigation/sidebar-visibility";
import { queryKeys } from "../query/keys";
import { useBackendCapabilities } from "./capabilities";

export function useSidebarVisibilitySupported(): boolean {
  const { detection } = useBackendCapabilities();
  return hasFeature(detection, "sidebarVisibility");
}

/** The links to leave out of the caller's sidebar (never the portal home or Platform settings). */
export function useHiddenMenus(): ReadonlySet<string> {
  const { status, role } = useSession();
  const supported = useSidebarVisibilitySupported();
  const q = useQuery({
    queryKey: queryKeys.me.sidebar(),
    queryFn: sidebarVisibilityApi.mine,
    enabled: supported && status === "authenticated",
    staleTime: 60_000,
    refetchInterval: 2 * 60_000,
    retry: 1,
  });
  return effectiveHidden(supported ? q.data?.hidden : null, role ? PORTAL_OF[role] : undefined);
}

export function useSidebarVisibilityList(enabled: boolean) {
  return useQuery({ queryKey: queryKeys.admin.sidebarVisibility(), queryFn: sidebarVisibilityApi.list, enabled });
}

type Change = { kind: "save"; role: string; hidden: string[] } | { kind: "reset"; role: string };

export function useChangeSidebarVisibility() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (c: Change) => (c.kind === "save" ? sidebarVisibilityApi.save(c.role, c.hidden) : sidebarVisibilityApi.reset(c.role)),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: queryKeys.admin.sidebarVisibility() });
      // The administrator's own sidebar (their role may be the one just changed).
      void qc.invalidateQueries({ queryKey: queryKeys.me.sidebar() });
    },
  });
}
