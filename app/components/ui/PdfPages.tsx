"use client";

/**
 * A PDF drawn by the app itself (pdf.js), page under page, so it shows on every device. Phones have no PDF viewer
 * inside a page: an <iframe> with a PDF showed "This content is blocked" on Android (owner report 2026-12-01).
 * The worker is served from our own site (/pdf.worker.min.mjs, the copy of pdfjs-dist's legacy worker; see
 * tests/pdf-worker.test.mjs), no eval is used, and nothing leaves the browser.
 */
import { useEffect, useRef, useState } from "react";
import { Spinner } from "./feedback";

type PdfJs = typeof import("pdfjs-dist/legacy/build/pdf.mjs");
let pdfjsPromise: Promise<PdfJs> | null = null;
function loadPdfJs(): Promise<PdfJs> {
  pdfjsPromise ??= import("pdfjs-dist/legacy/build/pdf.mjs").then((m) => {
    m.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
    return m;
  });
  return pdfjsPromise;
}

/** Largest canvas we draw (pixels): phones refuse bigger canvases or run out of memory. */
const MAX_PIXELS = 12_000_000;

export default function PdfPages({ blob, zoom = 1, rotation = 0, label, testId = "pdf-pages" }: {
  blob: Blob;
  /** 1 = the width of the box. */
  zoom?: number;
  rotation?: number;
  label: string;
  testId?: string;
}) {
  const box = useRef<HTMLDivElement>(null);
  const pagesBox = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<{ status: "loading" | "ready" | "error"; pages: number }>({ status: "loading", pages: 0 });
  const [width, setWidth] = useState(0);

  // Redraw when the box changes width (rotation of the phone, full screen, panel collapsed).
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const measure = () => setWidth(Math.max(0, Math.floor(el.clientWidth - 16)));
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    if (!width) return;
    let cancelled = false;
    let destroy: (() => void) | null = null;
    (async () => {
      try {
        const pdfjs = await loadPdfJs();
        const task = pdfjs.getDocument({ data: new Uint8Array(await blob.arrayBuffer()), isEvalSupported: false });
        destroy = () => { void task.destroy(); };
        setState((s) => ({ ...s, status: "loading" }));
        const doc = await task.promise;
        if (cancelled) return;
        setState({ status: "loading", pages: doc.numPages });
        const holder = pagesBox.current;
        if (!holder) return;
        // First drawing: pages appear one by one. Redrawing (zoom, rotate, new width): the old pages stay on screen until
        // the new ones are ready, then swap at once (no blank flash).
        const progressive = holder.childElementCount === 0;
        const drawn: HTMLCanvasElement[] = [];
        const ratio = Math.min(window.devicePixelRatio || 1, 2);
        for (let n = 1; n <= doc.numPages; n++) {
          if (cancelled) return;
          const page = await doc.getPage(n);
          const base = page.getViewport({ scale: 1, rotation: (page.rotate + rotation) % 360 });
          const cssScale = (width * zoom) / base.width;
          let scale = cssScale * ratio;
          const pixels = base.width * base.height * scale * scale;
          if (pixels > MAX_PIXELS) scale *= Math.sqrt(MAX_PIXELS / pixels);
          const viewport = page.getViewport({ scale, rotation: (page.rotate + rotation) % 360 });
          const canvas = document.createElement("canvas");
          canvas.width = Math.floor(viewport.width);
          canvas.height = Math.floor(viewport.height);
          canvas.style.width = `${Math.floor(base.width * cssScale)}px`;
          canvas.style.height = `${Math.floor(base.height * cssScale)}px`;
          canvas.className = "mx-auto block max-w-none rounded-md bg-white shadow-md";
          canvas.setAttribute("role", "img");
          canvas.setAttribute("aria-label", `${label} — page ${n} of ${doc.numPages}`);
          canvas.dataset.testid = `${testId}-page`;
          if (progressive) holder.appendChild(canvas);
          drawn.push(canvas);
          await page.render({ canvasContext: canvas.getContext("2d")!, viewport }).promise;
          page.cleanup();
        }
        if (cancelled) return;
        if (!progressive) holder.replaceChildren(...drawn);
        setState({ status: "ready", pages: doc.numPages });
      } catch {
        if (!cancelled) setState({ status: "error", pages: 0 });
      }
    })();
    return () => { cancelled = true; destroy?.(); };
  }, [blob, width, zoom, rotation, label, testId]);

  return (
    <div ref={box} className="h-full w-full overflow-auto" data-testid={testId} data-status={state.status}>
      {state.status === "error" && (
        <p className="m-4 rounded-lg bg-white px-4 py-3 text-center text-sm text-red-700" role="alert">
          This PDF couldn&apos;t be shown here. Use the download button to open it on your device.
        </p>
      )}
      {state.status === "loading" && state.pages === 0 && (
        <div className="flex items-center justify-center gap-2 p-4 text-sm text-slate-600" role="status"><Spinner className="h-5 w-5" /> Opening the PDF…</div>
      )}
      <div ref={pagesBox} className="space-y-3 py-1" />
    </div>
  );
}
