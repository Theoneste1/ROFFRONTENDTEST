"use client";

/**
 * Find students (owner 2026-11-29): other students who chose to be found, by username, or by name or school when they
 * share them. Results show only what they share; open a card to see the profile.
 */
import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Search } from "lucide-react";
import { initials, studentProfilesApi } from "@/lib/api/student-profiles";
import { ErrorState, LoadingBlock } from "@/app/components/ui/feedback";
import { PageFrame } from "@/app/components/ui/PageFrame";
import Pagination from "@/app/components/ui/Pagination";
import { usePagedRows } from "@/app/components/ui/usePagedRows";

const PROGRAMMES = [{ value: "", label: "All programmes" }, { value: "MATHEMATICS", label: "Mathematics" }, { value: "PHYSICS", label: "Physics" }, { value: "COMPUTING", label: "Computing" }];
const PROGRAMME_NAME: Record<string, string> = { MATHEMATICS: "Mathematics", PHYSICS: "Physics", COMPUTING: "Computing" };

export default function FindStudents() {
  const [text, setText] = useState("");
  const [programme, setProgramme] = useState("");
  const [query, setQuery] = useState<{ q: string; programme: string } | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const results = useQuery({ queryKey: ["student-search", query], queryFn: () => studentProfilesApi.search(query!.q, query!.programme), enabled: !!query });
  const { pageRows, pager } = usePagedRows(results.data ?? [], query ? `${query.q}|${query.programme}` : "");
  function submit(e: FormEvent) {
    e.preventDefault();
    if (text.trim().length < 2) return setProblem("Type at least 2 characters.");
    setProblem(null); setQuery({ q: text.trim(), programme });
  }
  return (
    <PageFrame title="Find students" description="Find other Olympiad participants who chose to be found. Only what they share is shown.">
      <form onSubmit={submit} className="mb-5 flex flex-col gap-2 rounded-2xl bg-white p-4 shadow-sm sm:flex-row" role="search">
        <input aria-label="Search by username, name or school" placeholder="Username, name or school" value={text} onChange={(e) => setText(e.target.value)}
          className="flex-1 rounded-xl border border-gray-300 px-3 py-2 text-sm" data-testid="student-search" />
        <select aria-label="Programme" value={programme} onChange={(e) => setProgramme(e.target.value)} className="rounded-xl border border-gray-300 px-3 py-2 text-sm">
          {PROGRAMMES.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
        </select>
        <button type="submit" className="inline-flex items-center justify-center gap-2 rounded-xl bg-brand px-4 py-2 text-sm font-semibold text-white" data-testid="student-search-go">
          <Search className="h-4 w-4" aria-hidden="true" /> Search
        </button>
      </form>
      {problem && <p className="mb-3 text-sm text-red-700">{problem}</p>}
      {!query ? null : results.isPending ? <LoadingBlock /> : results.isError ? <ErrorState error={results.error} title="Couldn't search" onRetry={() => results.refetch()} /> : results.data.length === 0 ? (
        <p className="rounded-2xl bg-white p-6 text-center text-sm text-gray-600 shadow-sm" data-testid="search-empty">No student matches. Students appear here only if they chose to be found.</p>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3" data-testid="search-results">
          {pageRows.map((r) => (
            <li key={r.id}>
              <Link href={`/student/profiles/${r.id}`} className="flex items-center gap-3 rounded-2xl bg-white p-4 shadow-sm hover:ring-2 hover:ring-brand/30">
                {r.avatarUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={r.avatarUrl} alt="" className="h-12 w-12 rounded-full object-cover" />
                ) : <span className="flex h-12 w-12 items-center justify-center rounded-full bg-brand font-bold text-white" aria-hidden="true">{initials(r.displayName)}</span>}
                <span className="min-w-0">
                  <span className="block truncate font-semibold text-gray-900">{r.displayName}</span>
                  <span className="block truncate text-xs text-gray-600">@{r.username}{r.level ? ` · ${r.level.name}` : ""}</span>
                  <span className="block truncate text-xs text-gray-600">{[r.school?.name, ...r.programmes.map((p) => PROGRAMME_NAME[p] ?? p)].filter(Boolean).join(" · ")}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {query && <Pagination {...pager} />}
    </PageFrame>
  );
}
