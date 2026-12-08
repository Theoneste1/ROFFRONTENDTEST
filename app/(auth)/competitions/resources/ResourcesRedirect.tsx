"use client";

/**
 * The home-page links to the competition resources: a signed-in person goes to their portal's resources of that
 * category; anyone else to the public library of that category (owner 2026-12-08: no sign-in needed), or to sign in
 * when the backend has no public library yet.
 */
import { useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useSession } from "@/lib/auth/session";
import { portalPrefix } from "@/lib/auth/roles";
import { publicResourcesSupported, resourcesDestination } from "@/lib/competitions/rules";
import { useBackendCapabilities } from "@/lib/queries/capabilities";
import { ErrorState, LoadingBlock } from "@/app/components/ui/feedback";

export default function ResourcesRedirect() {
  const session = useSession();
  const router = useRouter();
  const category = useSearchParams().get("category");
  const { detection, loading } = useBackendCapabilities();
  const capabilitiesKnown = !loading && !!detection;
  const publicLibrary = publicResourcesSupported(detection);
  // A signed-in person never needs the capability; a signed-out visitor waits for it (public library or sign in).
  const decided = session.status === "authenticated" || (session.status === "unauthenticated" && capabilitiesKnown);
  useEffect(() => {
    if (!decided) return;
    const role = session.status === "authenticated" ? session.role : null;
    router.replace(resourcesDestination(role, portalPrefix(role), category, publicLibrary));
  }, [decided, session.status, session.role, category, publicLibrary, router]);
  if (session.status === "error") return <ErrorState error={session.error} title="Couldn't check your session" onRetry={session.retry} />;
  return <LoadingBlock label="Opening the competition resources…" />;
}
