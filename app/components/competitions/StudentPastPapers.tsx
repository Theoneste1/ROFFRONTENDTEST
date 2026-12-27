"use client";

/**
 * The student's past papers on their dashboard (owner 2026-12-27: "The juniors should see the past papers without
 * navigating a lot, also the seniors … when they login"): the latest published PAST PAPERS of the student's own
 * competition category (S1–S3 Juniors, S4–S6 Seniors; studentCategory), every subject and language, each opening or
 * downloading its question paper and marking guide right here, with a link to all the resources of that category.
 * Shown only with the competitions feature and competitions.resources.view (the backend returns published ones only).
 */
import Link from "next/link";
import { ChevronRight, FileText } from "lucide-react";
import { useSession } from "@/lib/auth/session";
import { useBackendCapabilities } from "@/lib/queries/capabilities";
import { usePublishedResources } from "@/lib/queries/competitions";
import { CATEGORY_LABEL, RESOURCES_VIEW, competitionsSupported, slugOf, studentCategory } from "@/lib/competitions/rules";
import { ErrorState, LoadingBlock } from "@/app/components/ui/feedback";
import { ResourceCard } from "./CompetitionResourceLibrary";

/** How many past papers the dashboard shows (the newest first); the rest are one click away. */
export const DASHBOARD_PAST_PAPERS = 4;

export default function StudentPastPapers() {
  const { user, can } = useSession();
  const { detection } = useBackendCapabilities();
  const show = competitionsSupported(detection) && can(RESOURCES_VIEW);
  const category = studentCategory(user);
  const list = usePublishedResources({ category, type: "PAST_PAPER", subject: "", language: "", page: 1, limit: DASHBOARD_PAST_PAPERS }, show);
  if (!show) return null;
  const all = `/student/competitions/resources/${slugOf(category)}`;
  const items = list.data?.data ?? [];
  const total = list.data?.meta.total ?? items.length;
  return (
    <section className="rounded-3xl border border-gray-100 bg-white p-5 shadow-sm sm:p-6" aria-labelledby="past-papers-title" data-testid="student-past-papers">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h2 id="past-papers-title" className="flex items-center gap-2 text-lg font-bold text-gray-900">
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-brand-50 text-brand-700" aria-hidden="true"><FileText className="h-4 w-4" /></span>
          {CATEGORY_LABEL[category]} past papers
        </h2>
        <Link href={all} className="inline-flex items-center gap-1 text-sm font-semibold text-brand hover:underline" data-testid="past-papers-all">
          {total > items.length ? `All ${total} past papers` : `All ${CATEGORY_LABEL[category]} resources`} <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </div>
      {list.isPending ? (
        <LoadingBlock label="Loading past papers…" />
      ) : list.isError ? (
        <ErrorState error={list.error} title="Couldn't load the past papers" onRetry={() => void list.refetch()} />
      ) : items.length === 0 ? (
        <p className="text-sm text-gray-600">No {CATEGORY_LABEL[category]} past papers yet. They appear here as soon as ROF publishes them.</p>
      ) : (
        <ul className="grid grid-cols-1 gap-3 md:grid-cols-2" data-testid="past-papers-list">
          {items.map((r) => (
            <li key={r.id}>
              <ResourceCard resource={r} source="signed-in" />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
