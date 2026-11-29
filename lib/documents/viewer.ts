/**
 * The in-LMS document viewer (owner 2026-11-29: "all documents open inside the system by default, instead of a new tab or
 * a forced download; a shared platform-wide capability"). Pure rules: how a stored file is shown, and why a type cannot
 * be (then it is offered as a download, as before). Files are always fetched through the signed-in API with the
 * viewer's own permissions; nothing here creates a link anyone else could open.
 */

export type DocumentKind = "pdf" | "image" | "text" | "docx" | "download";

const IMAGE_SHOWN = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);
const DOCX = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

/** Text shown inline at most this big (larger: downloaded). Word files at most this big are converted in the browser. */
export const MAX_TEXT_BYTES = 2 * 1024 * 1024;
export const MAX_DOCX_BYTES = 15 * 1024 * 1024;

const ext = (name: string) => (name.toLowerCase().match(/\.([a-z0-9]+)$/)?.[1] ?? "");

export function documentKind(mimeType: string, name = "", size = 0): DocumentKind {
  const m = (mimeType || "").toLowerCase();
  const e = ext(name);
  if (m === "application/pdf" || e === "pdf") return "pdf";
  if (IMAGE_SHOWN.has(m) || ["jpg", "jpeg", "png", "webp", "gif"].includes(e)) return "image";
  if ((m === "text/plain" || e === "txt") && size <= MAX_TEXT_BYTES) return "text";
  if ((m === DOCX || e === "docx") && size <= MAX_DOCX_BYTES) return "docx";
  return "download";
}

/** Why a file is not shown inside the LMS, in plain words (with what to do). */
export function downloadReason(mimeType: string, name = "", size = 0): string {
  const m = (mimeType || "").toLowerCase();
  const e = ext(name);
  if (m === "image/heic" || m === "image/heif" || e === "heic" || e === "heif") return "This is an iPhone photo (HEIC), which most browsers cannot show. Download it to open it.";
  if (e === "pptx" || e === "ppt" || m.includes("presentation") || m.includes("powerpoint")) return "PowerPoint presentations cannot be shown inside the LMS. Download it to open it in PowerPoint or a similar app.";
  if (e === "doc" || m === "application/msword") return "Older Word documents (.doc) cannot be shown inside the LMS. Download it to open it in Word or a similar app.";
  if (e === "docx" || m === DOCX) return "This Word document is too large to show inside the LMS. Download it to open it.";
  if (e === "txt" || m === "text/plain") return size > MAX_TEXT_BYTES ? "This text file is too large to show inside the LMS. Download it to open it." : "Download it to open it.";
  if (e === "zip" || m.includes("zip")) return "A ZIP archive holds several files. Download it and open it on your device.";
  if (e === "epub" || m.includes("epub")) return "E-books (EPUB) cannot be shown inside the LMS. Download it to open it in an e-book reader.";
  return "This kind of file cannot be shown inside the LMS. Download it to open it.";
}

/** Links kept in a converted Word document: web and e-mail addresses only (never javascript: or data:). */
export function safeHref(href: string | null | undefined): string | null {
  if (!href) return null;
  const h = href.trim();
  return /^(https?:\/\/|mailto:)/i.test(h) ? h : null;
}

/** Images kept in a converted Word document: embedded raster images only. */
export function safeImageSrc(src: string | null | undefined): string | null {
  if (!src) return null;
  return /^data:image\/(png|jpe?g|gif|webp);base64,/i.test(src.trim()) ? src.trim() : null;
}
