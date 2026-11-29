"use client";

import { useCallback, useState } from "react";
import { Download, Eye, FileText } from "lucide-react";
import { saveFile, type DownloadedFile } from "@/lib/api/client";
import { errorMessage } from "@/lib/api/errors";
import { formatFileSize } from "@/lib/format";
import type { FileRef } from "@/lib/api/types";
import DocumentViewer from "./DocumentViewer";
import { Spinner } from "./feedback";

/**
 * A protected file: fetched with the bearer token (a plain <a href> cannot authenticate, so these are buttons).
 * Opening shows it INSIDE the LMS (owner 2026-11-29: DocumentViewer, over the current page; closing returns to it);
 * Download saves it, as before. A type the viewer cannot show says why and offers Download.
 */
export default function FileButton({ file, fetchFile }: { file: FileRef; fetchFile: () => Promise<DownloadedFile> }) {
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const close = useCallback(() => setOpen(false), []);
  // The viewer fetches once per opening; keep the function stable while it is open.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const fetchOnce = useCallback(() => fetchFile(), [open]);

  async function save() {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const downloaded = await fetchFile();
      saveFile({ ...downloaded, filename: downloaded.filename || file.originalName });
    } catch (e) {
      setError(errorMessage(e, "Couldn't download this file."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded-xl border border-gray-200 bg-white px-3 py-2.5">
      <div className="flex items-center gap-3">
        <FileText className="h-5 w-5 text-indigo-600 shrink-0" aria-hidden="true" />
        <button type="button" onClick={() => setOpen(true)} className="min-w-0 flex-1 rounded text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400" data-testid="file-open-name">
          <span className="block text-xs font-semibold text-gray-900 truncate hover:underline" title={file.originalName}>
            {file.originalName}
          </span>
          <span className="block text-[11px] text-gray-500">{formatFileSize(file.size)}</span>
        </button>
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="p-1.5 rounded-lg text-gray-600 hover:text-indigo-700 hover:bg-indigo-50"
          aria-label={`Open ${file.originalName}`}
          title="Open"
          data-testid="file-open"
        >
          <Eye className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={save}
          disabled={busy}
          className="p-1.5 rounded-lg text-gray-600 hover:text-indigo-700 hover:bg-indigo-50 disabled:opacity-50"
          aria-label={`Download ${file.originalName}`}
          title="Download"
          data-testid="file-download"
        >
          {busy ? <Spinner className="h-4 w-4" /> : <Download className="h-4 w-4" />}
        </button>
      </div>
      {error && <p className="mt-1.5 text-[11px] text-red-600">{error}</p>}
      {open && <DocumentViewer file={{ name: file.originalName, mimeType: file.mimeType, size: file.size }} fetchFile={fetchOnce} onClose={close} />}
    </div>
  );
}
