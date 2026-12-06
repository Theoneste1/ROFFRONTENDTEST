"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";

/**
 * Previous / Next pager (owner design 2026-12-06): "Showing 1–25 of 544" when the page size is known, else
 * "Page 2 of 22 · 544 total"; bordered buttons with chevrons.
 */
export default function Pagination({
  page,
  totalPages,
  total,
  pageSize,
  onPage,
  disabled,
}: {
  page: number;
  totalPages: number;
  total?: number;
  /** Rows per page: shows "Showing a–b of total". */
  pageSize?: number;
  onPage: (page: number) => void;
  disabled?: boolean;
}) {
  if (totalPages <= 1) return null;
  const btn =
    "inline-flex items-center gap-1 px-3 py-1.5 text-sm text-gray-900 bg-white border border-gray-300 hover:bg-gray-100 rounded-lg transition-colors disabled:bg-gray-100 disabled:text-gray-500 disabled:cursor-not-allowed";
  return (
    <nav className="flex flex-wrap items-center justify-between gap-3 mt-4 px-2" aria-label="Pagination">
      <span className="text-xs text-gray-600 tabular-nums">{pagerSummary(page, totalPages, total, pageSize)}</span>
      <span className="flex items-center gap-1">
        <button type="button" className={btn} disabled={disabled || page <= 1} onClick={() => onPage(page - 1)}>
          <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          Previous
        </button>
        <button type="button" className={btn} disabled={disabled || page >= totalPages} onClick={() => onPage(page + 1)}>
          Next
          <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </span>
    </nav>
  );
}

/** "Showing 26–50 of 544", or "Page 2 of 22 · 544 total" without a page size. */
export function pagerSummary(page: number, totalPages: number, total?: number, pageSize?: number): string {
  if (total !== undefined && pageSize && pageSize > 0) {
    const first = (page - 1) * pageSize + 1;
    const last = Math.min(page * pageSize, total);
    return `Showing ${first}–${last} of ${total}`;
  }
  return `Page ${page} of ${totalPages}${total !== undefined ? ` · ${total} total` : ""}`;
}
