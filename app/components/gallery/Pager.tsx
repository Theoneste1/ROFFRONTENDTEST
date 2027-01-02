"use client";

/** Previous · Page 2 of 3 · Next, under the Gallery photos (owner 2027-01-02: "go next instead of showing more"). */
import { ChevronLeft, ChevronRight } from "lucide-react";
import { pageCount, pageRange } from "@/lib/gallery/rules";

const btn = "inline-flex items-center gap-1 rounded-full border border-brand bg-white px-4 py-2 text-sm font-bold text-brand shadow-sm transition-colors hover:bg-brand hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:border-slate-200 disabled:text-slate-400 disabled:shadow-none disabled:hover:bg-white";

export default function Pager({ page, total, onPage, testId = "gallery-pager" }: { page: number; total: number; onPage: (p: number) => void; testId?: string }) {
  const pages = pageCount(total);
  if (pages <= 1) return null;
  return (
    <nav className="mt-8 flex flex-col items-center gap-3" aria-label="Photo pages" data-testid={testId}>
      <div className="flex items-center gap-3">
        <button type="button" className={btn} disabled={page === 0} onClick={() => onPage(page - 1)} aria-label="Previous page">
          <ChevronLeft className="h-4 w-4" aria-hidden="true" /> Previous
        </button>
        <span className="min-w-[6.5rem] text-center text-sm font-semibold text-slate-700" aria-live="polite">Page {page + 1} of {pages}</span>
        <button type="button" className={btn} disabled={page >= pages - 1} onClick={() => onPage(page + 1)} aria-label="Next page">
          Next <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
      <p className="text-xs text-slate-500">{pageRange(page, total)}</p>
    </nav>
  );
}
