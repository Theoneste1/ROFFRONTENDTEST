"use client";

/**
 * The in-LMS document viewer (owner 2026-11-29): a stored file opens inside the current page, over it, and closing it
 * returns to exactly where the user was (nothing navigates). PDF: drawn by the app (pdf.js, PdfPages), page under page,
 * with zoom and rotate, so it shows on phones too (an <iframe> was blocked on Android, 2026-12-01). Images: zoom and rotate. Text and Word (.docx): shown as text. Anything else: why it cannot be shown, and
 * Download. Full screen everywhere; Download wherever the file came from (the same permission). The file is fetched
 * through the signed-in API (the caller's fetcher), kept as a private in-memory object and released on close.
 */
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Download, Maximize, Minimize, RotateCw, X, ZoomIn, ZoomOut } from "lucide-react";
import { saveFile, type DownloadedFile } from "@/lib/api/client";
import { errorMessage } from "@/lib/api/errors";
import { formatFileSize } from "@/lib/format";
import { documentKind, downloadReason, safeHref, safeImageSrc } from "@/lib/documents/viewer";
import { Spinner } from "./feedback";
import PdfPages from "./PdfPages";

export interface ViewerFile { name: string; mimeType: string; size: number }

const btn = "inline-flex items-center gap-1.5 rounded-lg border border-white/30 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 disabled:opacity-40";

/** A converted Word document, cleaned: only plain structure, safe links and embedded images survive. */
function cleanHtml(html: string): string {
  const doc = new DOMParser().parseFromString(`<div>${html}</div>`, "text/html");
  const root = doc.body.firstElementChild!;
  const ALLOWED = new Set(["P", "H1", "H2", "H3", "H4", "H5", "H6", "STRONG", "B", "EM", "I", "U", "S", "SUB", "SUP", "BR", "UL", "OL", "LI", "TABLE", "THEAD", "TBODY", "TR", "TD", "TH", "A", "IMG", "BLOCKQUOTE", "PRE", "CODE", "SPAN", "DIV"]);
  for (const el of [...root.querySelectorAll("*")].reverse()) {
    if (!ALLOWED.has(el.tagName)) { el.replaceWith(...el.childNodes); continue; }
    for (const a of [...el.attributes]) {
      const keep = (el.tagName === "A" && a.name === "href") || (el.tagName === "IMG" && (a.name === "src" || a.name === "alt")) || ((el.tagName === "TD" || el.tagName === "TH") && (a.name === "colspan" || a.name === "rowspan"));
      if (!keep) el.removeAttribute(a.name);
    }
    if (el.tagName === "A") {
      const href = safeHref(el.getAttribute("href"));
      if (href) { el.setAttribute("href", href); el.setAttribute("target", "_blank"); el.setAttribute("rel", "noopener noreferrer"); } else el.removeAttribute("href");
    }
    if (el.tagName === "IMG") {
      const src = safeImageSrc(el.getAttribute("src"));
      if (src) el.setAttribute("src", src); else el.remove();
    }
  }
  return root.innerHTML;
}

/** The kind of a downloaded file: the type the caller gave, unless it was generic; then the download's own type and name. */
function kindOf(file: ViewerFile, d: DownloadedFile) {
  const generic = !file.mimeType || file.mimeType === "application/octet-stream";
  const mime = generic && d.blob.type && d.blob.type !== "application/octet-stream" ? d.blob.type : file.mimeType;
  const name = generic && d.filename ? d.filename : file.name;
  return documentKind(mime, name, d.blob.size || file.size);
}

/** The zoom a document opens at (owner 2026-12-09: 75%). */
export const DEFAULT_ZOOM = 0.75;

export default function DocumentViewer({ file, fetchFile, onClose, canDownload = true }: {
  file: ViewerFile;
  fetchFile: () => Promise<DownloadedFile>;
  onClose: () => void;
  canDownload?: boolean;
}) {
  const box = useRef<HTMLDivElement>(null);
  const closeBtn = useRef<HTMLButtonElement>(null);
  const [data, setData] = useState<DownloadedFile | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [html, setHtml] = useState<string | null>(null);
  const [text, setText] = useState<string | null>(null);
  // Owner 2026-12-09: documents open at 75% (looks better for every reader); zoom in or out from there.
  const [zoom, setZoom] = useState(DEFAULT_ZOOM);
  const [rotation, setRotation] = useState(0);
  const [full, setFull] = useState(false);
  // Hotfix 2026-11-29: a caller may not know the type (the question paper and the marking guide are passed as
  // application/octet-stream without an extension): once downloaded, the file's REAL type and name decide.
  const kind = data ? kindOf(file, data) : documentKind(file.mimeType, file.name, file.size);
  const url = useMemo(() => (data && kind === "image" ? URL.createObjectURL(data.blob) : null), [data, kind]);

  // Fetch once (through the API, with the viewer's permissions); convert what needs converting.
  useEffect(() => {
    let live = true;
    (async () => {
      try {
        const d = await fetchFile();
        if (!live) return;
        setData(d);
        const k = kindOf(file, d);
        if (k === "text") setText(await d.blob.text());
        if (k === "docx") {
          const mammoth = await import("mammoth");
          const r = await mammoth.convertToHtml({ arrayBuffer: await d.blob.arrayBuffer() });
          if (live) setHtml(cleanHtml(r.value));
        }
      } catch (e) {
        if (live) setError(errorMessage(e, "Couldn't open this file."));
      }
    })();
    return () => { live = false; };
  }, [fetchFile, kind]);
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);

  // A dialog over the page: Escape closes, focus moves in and comes back, the page behind does not scroll.
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    closeBtn.current?.focus();
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape" && !document.fullscreenElement) onClose(); };
    const sync = () => setFull(document.fullscreenElement === box.current);
    document.addEventListener("keydown", onKey);
    document.addEventListener("fullscreenchange", sync);
    return () => {
      document.body.style.overflow = overflow;
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("fullscreenchange", sync);
      if (document.fullscreenElement) void document.exitFullscreen?.();
      before?.focus?.();
    };
  }, [onClose]);

  const download = async () => {
    try { saveFile({ ...(data ?? (await fetchFile())), filename: (data?.filename || file.name) }); }
    catch (e) { setError(errorMessage(e, "Couldn't download this file.")); }
  };
  const toggleFull = () => {
    if (document.fullscreenElement) void document.exitFullscreen?.();
    else void box.current?.requestFullscreen?.().catch(() => undefined);
  };

  let body: ReactNode;
  if (error) body = <p className="m-auto max-w-md rounded-lg bg-white px-4 py-3 text-sm text-red-700" role="alert" data-testid="document-viewer-error">{error}</p>;
  else if (!data || (kind === "docx" && html === null) || (kind === "text" && text === null)) {
    body = <div className="m-auto flex items-center gap-2 text-sm text-white" role="status"><Spinner className="h-5 w-5" /> Opening {file.name}…</div>;
  } else if (kind === "pdf") {
    body = <div className="min-w-0 flex-1 rounded-lg bg-slate-800/60 p-2"><PdfPages blob={data.blob} zoom={zoom} rotation={rotation} label={file.name} testId="document-viewer-pdf" /></div>;
  } else if (kind === "image" && url) {
    body = (
      <div className="flex-1 overflow-auto rounded-lg bg-slate-900/40 p-2" data-testid="document-viewer-image">
        {/* eslint-disable-next-line @next/next/no-img-element -- a private in-memory object, not a static asset */}
        <img src={url} alt={file.name} className="mx-auto max-w-none origin-center transition-transform"
          style={{ transform: `rotate(${rotation}deg)`, width: `${zoom * 100}%`, maxWidth: zoom === 1 ? "100%" : undefined }} />
      </div>
    );
  } else if (kind === "text") {
    body = <pre className="flex-1 overflow-auto whitespace-pre-wrap rounded-lg bg-white p-4 text-sm text-slate-900" data-testid="document-viewer-text">{text}</pre>;
  } else if (kind === "docx") {
    body = (
      <article className="flex-1 overflow-auto rounded-lg bg-white p-5 text-sm leading-6 text-slate-900 [&_h1]:text-xl [&_h1]:font-bold [&_h2]:text-lg [&_h2]:font-bold [&_ol]:list-decimal [&_ol]:pl-6 [&_p]:my-2 [&_table]:border-collapse [&_td]:border [&_td]:border-slate-300 [&_td]:px-2 [&_ul]:list-disc [&_ul]:pl-6"
        style={{ fontSize: `${zoom * 100}%` }} data-testid="document-viewer-docx" dangerouslySetInnerHTML={{ __html: html ?? "" }} />
    );
  } else {
    body = (
      <div className="m-auto max-w-md space-y-3 rounded-xl bg-white p-5 text-center" data-testid="document-viewer-download-only">
        <p className="text-sm text-slate-800">{downloadReason(file.mimeType, file.name, file.size)}</p>
        {canDownload && <button type="button" onClick={download} className="inline-flex items-center gap-2 rounded-full bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-dark"><Download className="h-4 w-4" aria-hidden="true" /> Download</button>}
      </div>
    );
  }

  const zoomable = kind === "image" || kind === "docx" || kind === "pdf";
  return (
    <div className="fixed inset-0 z-[70] flex bg-slate-950/80" role="dialog" aria-modal="true" aria-label={`Document: ${file.name}`} data-testid="document-viewer"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div ref={box} className="m-0 flex h-full w-full flex-col gap-2 bg-slate-900 p-2 sm:m-4 sm:rounded-2xl sm:p-3" style={{ paddingTop: "max(0.5rem, env(safe-area-inset-top))" }}>
        <div className="flex flex-wrap items-center gap-2 px-1 text-white">
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold" title={file.name} data-testid="document-viewer-name">{file.name}</p>
            <p className="text-[11px] text-white/70">{formatFileSize(file.size)}</p>
          </div>
          {zoomable && (
            <>
              <button type="button" className={btn} onClick={() => setZoom((z) => Math.max(0.5, +(z - 0.25).toFixed(2)))} aria-label="Zoom out"><ZoomOut className="h-4 w-4" aria-hidden="true" /></button>
              <span className="w-12 text-center text-xs tabular-nums" aria-live="polite">{Math.round(zoom * 100)}%</span>
              <button type="button" className={btn} onClick={() => setZoom((z) => Math.min(3, +(z + 0.25).toFixed(2)))} aria-label="Zoom in"><ZoomIn className="h-4 w-4" aria-hidden="true" /></button>
            </>
          )}
          {(kind === "image" || kind === "pdf") && <button type="button" className={btn} onClick={() => setRotation((r) => (r + 90) % 360)} aria-label="Rotate"><RotateCw className="h-4 w-4" aria-hidden="true" /></button>}
          <button type="button" className={btn} onClick={toggleFull} aria-label={full ? "Leave full screen" : "Full screen"}>{full ? <Minimize className="h-4 w-4" aria-hidden="true" /> : <Maximize className="h-4 w-4" aria-hidden="true" />}</button>
          {canDownload && <button type="button" className={btn} onClick={download} data-testid="document-viewer-download"><Download className="h-4 w-4" aria-hidden="true" /> Download</button>}
          <button ref={closeBtn} type="button" className={btn} onClick={onClose} data-testid="document-viewer-close"><X className="h-4 w-4" aria-hidden="true" /> Close</button>
        </div>
        <div className="flex min-h-0 flex-1">{body}</div>
      </div>
    </div>
  );
}
