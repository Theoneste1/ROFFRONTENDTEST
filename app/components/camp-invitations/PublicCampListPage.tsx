"use client";

/**
 * The public December Camp list page (owner 2026-12-22): the public header of the competitions pages (logo → home,
 * Sign in or "Open my LMS"), then the same list as the staff Camp list, from GET /public/camp-list.
 */
import Image from "next/image";
import Link from "next/link";
import { useOptionalSession } from "@/lib/auth/session";
import { hasFeature } from "@/lib/api/capabilities";
import { useBackendCapabilities } from "@/lib/queries/capabilities";
import { Alert, ErrorState, LoadingBlock } from "@/app/components/ui/feedback";
import { PublicCampListView } from "./CampListTab";

export default function PublicCampListPage() {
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
          <Link href={signedIn ? "/" : "/login"} className="inline-flex min-h-10 items-center rounded-lg bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-dark">
            {signedIn ? "Open my LMS" : "Sign in"}
          </Link>
        </div>
      </header>
      <main className="mx-auto max-w-7xl p-4 sm:p-6 md:p-8" data-testid="public-camp-list">
        {loading || !detection || waking ? (
          <LoadingBlock label="Loading the camp list…" />
        ) : detection.state === "UNKNOWN" ? (
          <ErrorState error={null} title="Can't reach the platform right now" onRetry={retry} />
        ) : !hasFeature(detection, "publicCampList") ? (
          <Alert tone="info">The December Camp list is not available yet. Please come back soon.</Alert>
        ) : (
          <PublicCampListView />
        )}
      </main>
    </div>
  );
}
