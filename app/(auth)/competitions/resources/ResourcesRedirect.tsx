"use client";

/**
 * The home-page links to the competition resources (sign in required): a signed-in person goes to their portal's
 * resources of that category; anyone else to the sign-in page, which brings them back here afterwards.
 */
import { useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useSession } from "@/lib/auth/session";
import { portalPrefix } from "@/lib/auth/roles";
import { resourcesDestination } from "@/lib/competitions/rules";
import { ErrorState, LoadingBlock } from "@/app/components/ui/feedback";

export default function ResourcesRedirect() {
  const session = useSession();
  const router = useRouter();
  const category = useSearchParams().get("category");
  const decided = session.status === "authenticated" || session.status === "unauthenticated";
  useEffect(() => {
    if (!decided) return;
    const role = session.status === "authenticated" ? session.role : null;
    router.replace(resourcesDestination(role, portalPrefix(role), category));
  }, [decided, session.status, session.role, category, router]);
  if (session.status === "error") return <ErrorState error={session.error} title="Couldn't check your session" onRetry={session.retry} />;
  return <LoadingBlock label="Opening the competition resources…" />;
}
