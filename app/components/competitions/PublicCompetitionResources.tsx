"use client";

/**
 * The public competition resources (owner 2026-12-08): the same library as the students' and teachers' portals, for
 * anyone without signing in (published resources and their current files only). A light public header: the ROF logo
 * (home page), "Register your school" and "Sign in"; a signed-in visitor is offered their portal's library instead.
 * Marking guides need a sign-in (owner 2026-12-08): the card offers "Sign in for marking guide".
 */
import Image from "next/image";
import Link from "next/link";
import type { CompetitionCategory } from "@/lib/api/competitions";
import { useOptionalSession } from "@/lib/auth/session";
import { useBackendCapabilities } from "@/lib/queries/capabilities";
import { CATEGORY_SLUG, publicResourcesSupported, signInForResources, slugOf } from "@/lib/competitions/rules";
import { Alert, ErrorState, LoadingBlock } from "@/app/components/ui/feedback";
import CompetitionResourceLibrary from "./CompetitionResourceLibrary";

export default function PublicCompetitionResources({ category }: { category: CompetitionCategory }) {
  const { detection, loading, waking, retry } = useBackendCapabilities();
  const session = useOptionalSession();
  const signedIn = session?.status === "authenticated";
  return (
    <div className="min-h-dvh bg-gray-50">
      <header className="border-b border-gray-200 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <Link href="/" className="inline-flex items-center gap-3 rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-brand" aria-label="ROF LMS home page">
            <Image src="/logo.png" alt="" width={80} height={80} className="h-10 w-10 rounded-lg" priority />
            <span className="leading-tight">
              <span className="block text-base font-bold text-brand">ROF Competitions</span>
              <span className="hidden text-xs text-gray-600 sm:block">Rwanda Olympiad Foundation</span>
            </span>
          </Link>
          <nav className="flex items-center gap-2" aria-label="Competitions">
            <Link href="/competitions/register" className="hidden min-h-10 items-center rounded-lg px-3 text-sm font-semibold text-brand hover:bg-brand-50 sm:inline-flex">
              Register your school
            </Link>
            {signedIn ? (
              <Link href={`/competitions/resources?category=${CATEGORY_SLUG[category]}`} className="inline-flex min-h-10 items-center rounded-lg bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-dark" data-testid="public-resources-portal">
                Open in my LMS
              </Link>
            ) : (
              <Link href="/login" className="inline-flex min-h-10 items-center rounded-lg bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-dark" data-testid="public-resources-sign-in">
                Sign in
              </Link>
            )}
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-7xl" data-testid="public-competition-resources">
        {loading || !detection || waking ? (
          <LoadingBlock label="Loading resources…" />
        ) : detection.state === "UNKNOWN" ? (
          <div className="p-4 sm:p-6"><ErrorState error={null} title="Can't reach the platform right now" onRetry={retry} /></div>
        ) : !publicResourcesSupported(detection) ? (
          <div className="p-4 sm:p-6"><Alert tone="info">Competition resources are not available here yet. <Link href={signInForResources(category)} className="font-semibold underline">Sign in</Link> to open them in your LMS.</Alert></div>
        ) : (
          <CompetitionResourceLibrary category={category} source="public" hrefFor={(c) => `/competitions/resources/${slugOf(c)}`} />
        )}
      </main>
    </div>
  );
}
