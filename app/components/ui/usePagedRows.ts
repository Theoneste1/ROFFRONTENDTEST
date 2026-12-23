"use client";

import { useState } from "react";
import { LIST_PAGE_SIZE } from "@/lib/list-page-size";

/**
 * A whole list shown 15 rows at a time (owner 2026-12-23: no list shows more than 15 records; Previous / Next for
 * the others). `resetKey` is a string of the list's filters: when it changes, the list goes back to its first page.
 *
 *   const { pageRows, pager } = usePagedRows(rows, `${status}|${q}`);
 *   {pageRows.map(...)}
 *   <Pagination {...pager} />
 */
export function usePagedRows<T>(rows: readonly T[], resetKey = "") {
  const [page, setPage] = useState(1);
  const [key, setKey] = useState(resetKey);
  if (key !== resetKey) {
    setKey(resetKey);
    setPage(1);
  }
  const totalPages = Math.max(1, Math.ceil(rows.length / LIST_PAGE_SIZE));
  const current = Math.min(page, totalPages);
  const start = (current - 1) * LIST_PAGE_SIZE;
  return {
    pageRows: rows.slice(start, start + LIST_PAGE_SIZE),
    /** The row number of the first row on this page, minus one (for numbered lists). */
    offset: start,
    pager: { page: current, totalPages, total: rows.length, pageSize: LIST_PAGE_SIZE, onPage: setPage },
  };
}
