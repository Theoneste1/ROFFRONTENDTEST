/**
 * Newsletters (owner 2026-12-10): the Super Administrator's newsletter drafts (/admin/newsletters), written section by
 * section with a live preview. Types and API calls mirror the backend (src/newsletters); the pure helpers here are
 * tested in tests/newsletters.test.mjs.
 *
 * The preview is the backend's HTML. The LMS's Content-Security-Policy blocks inline styles in any frame of the page,
 * so the page lifts the styles out of the markup (stylesFromHtml) and applies them through the CSSOM, which the policy
 * allows; photos (named rof-image:… by the backend) become same-origin addresses.
 */
import { api, apiBlob } from "@/lib/api/client";
import { hasFeature, type BackendDetection } from "@/lib/api/capabilities";

// ── Types (backend src/newsletters/newsletter-content.ts) ───────────────────────────────────────────────────────────

export const BUILT_IN_IMAGES = [
  { key: "pamo-stage", label: "PAMO stage" },
  { key: "pamo-flags", label: "Team with the flag" },
  { key: "pamo-team", label: "Team photo" },
  { key: "exam-hall", label: "Exam hall" },
  { key: "students-solving", label: "Students solving problems" },
  { key: "teacher-explaining", label: "Coach explaining" },
  { key: "teachers-workshop", label: "Teachers' workshop" },
] as const;
export type BuiltInImage = (typeof BUILT_IN_IMAGES)[number]["key"];

export type ImageRef = { kind: "builtin"; key: BuiltInImage } | { kind: "file"; id: string } | null;
export interface Stat { value: string; label: string }

export interface SectionMap {
  hero: { kicker: string; title: string; text: string; image: ImageRef };
  text: { heading: string; body: string; align: "left" | "center" };
  callout: { badge: string; title: string; text: string; buttonLabel: string; buttonUrl: string };
  stats: { kicker: string; title: string; tone: "blue" | "light"; intro: string; items: Stat[]; note: string };
  feature: { badge: string; title: string; text: string; image: ImageRef; items: Stat[]; note: string; buttonLabel: string; buttonUrl: string };
  article: { kicker: string; title: string; image: ImageRef; body: string };
  cards: { kicker: string; title: string; intro: string; image: ImageRef; items: Array<{ title: string; subtitle: string; text: string }>; quote: string; quoteBy: string };
  gallery: { kicker: string; title: string; intro: string; items: Array<{ image: ImageRef; label: string; title: string; text: string }> };
  bars: { kicker: string; title: string; intro: string; items: Array<{ label: string; value: number; detail: string }>; note: string };
  people: { kicker: string; title: string; intro: string; items: Array<{ image: ImageRef; name: string; detail: string; label: string; highlight: string; sub: string }> };
  logos: { kicker: string; title: string; intro: string; items: Array<{ image: ImageRef; name: string; text: string }>; note: string };
}
export type SectionType = keyof SectionMap;
export type Section = { [T in SectionType]: { id: string; type: T } & SectionMap[T] }[SectionType];

export interface NewsletterContent {
  subject: string;
  preheader: string;
  issueLabel: string;
  sections: Section[];
}

export interface NewsletterSummary {
  id: string; title: string; status: "DRAFT"; subject: string; sections: number; images: number; createdAt: string; updatedAt: string;
}
export interface NewsletterImage { id: string; name: string; size: number; createdAt: string }
export interface Newsletter {
  id: string; title: string; status: "DRAFT"; content: NewsletterContent; createdAt: string; updatedAt: string; images: NewsletterImage[];
}
export type TemplateKey = "year-2026" | "blank";

// ── API ─────────────────────────────────────────────────────────────────────────────────────────────────────────────

const N = "/admin/newsletters";
const id = (v: string) => encodeURIComponent(v);

export const newslettersApi = {
  list: () => api<NewsletterSummary[]>(N),
  create: (title: string, template: TemplateKey) => api<Newsletter>(N, { method: "POST", body: { title, template } }),
  get: (nid: string) => api<Newsletter>(`${N}/${id(nid)}`),
  save: (nid: string, body: { title: string; content: NewsletterContent; expectedUpdatedAt: string }) =>
    api<Newsletter>(`${N}/${id(nid)}`, { method: "PUT", body }),
  remove: (nid: string) => api<{ deleted: true }>(`${N}/${id(nid)}`, { method: "DELETE" }),
  preview: (nid: string, content: NewsletterContent) => api<{ html: string; text: string }>(`${N}/${id(nid)}/preview`, { method: "POST", body: { content } }),
  uploadImage: (nid: string, file: File) => {
    const form = new FormData();
    form.append("file", file);
    return api<{ id: string; name: string; size: number }>(`${N}/${id(nid)}/images`, { method: "POST", body: form });
  },
  image: (nid: string, fileId: string) => apiBlob(`${N}/${id(nid)}/images/${id(fileId)}`),
};

/** The menu entry: Super Administrators only, with a backend advertising newsletters. */
export function newslettersNavVisible(detection: BackendDetection | null | undefined, role: string | null | undefined): boolean {
  return role === "SUPER_ADMIN" && hasFeature(detection, "newsletters");
}

// ── The form: each section type's fields ────────────────────────────────────────────────────────────────────────────

export type FieldKind = "text" | "textarea" | "url" | "image" | "number" | "select";
export interface Field {
  key: string; label: string; kind: FieldKind; hint?: string; options?: ReadonlyArray<{ value: string; label: string }>;
  /** A logo: uploaded in its own colours, transparency kept (PNG), never cropped or tinted. */
  logo?: boolean;
}

export interface SectionSpec {
  label: string;
  description: string;
  fields: Field[];
  /** The section's list (cards, photos, numbers…), if any. */
  items?: { label: string; add: string; fields: Field[]; max: number; blank: () => Record<string, unknown> };
}

const T = (key: string, label: string, hint?: string): Field => ({ key, label, kind: "text", hint });
const A = (key: string, label: string, hint?: string): Field => ({ key, label, kind: "textarea", hint });
const IMG = (key = "image", label = "Photo"): Field => ({ key, label, kind: "image" });
const STAT_ITEMS = (max: number) => ({ label: "Numbers", add: "Add a number", max, fields: [T("value", "Number", "e.g. 247 or 52,348"), T("label", "Label")], blank: () => ({ value: "", label: "" }) });

export const SECTION_SPECS: Readonly<Record<SectionType, SectionSpec>> = {
  hero: { label: "Opening photo", description: "Large photo with the title over it.", fields: [T("kicker", "Small heading"), T("title", "Title"), A("text", "Introduction"), IMG()] },
  text: {
    label: "Text", description: "A letter, a message or the closing words.",
    fields: [T("heading", "Heading (optional)"), A("body", "Text"), { key: "align", label: "Alignment", kind: "select", options: [{ value: "left", label: "Left" }, { value: "center", label: "Centred" }] }],
  },
  callout: { label: "Highlighted box", description: "A box with a badge and a button (e.g. registration is open).", fields: [T("badge", "Badge"), T("title", "Title"), A("text", "Text"), T("buttonLabel", "Button text"), { key: "buttonUrl", label: "Button link", kind: "url" }] },
  stats: {
    label: "Numbers", description: "Key figures, on ROF blue or on a light background.",
    fields: [T("kicker", "Small heading"), T("title", "Title"), A("intro", "Text above (optional)"), A("note", "Text below (optional)"),
      { key: "tone", label: "Background", kind: "select", options: [{ value: "blue", label: "ROF blue" }, { value: "light", label: "Light" }] }],
    items: STAT_ITEMS(12),
  },
  feature: {
    label: "Photo band", description: "A full-width photo with a title, big numbers and an optional button.",
    fields: [T("badge", "Badge"), T("title", "Title"), A("text", "Text"), IMG(), A("note", "Text below (optional)"), T("buttonLabel", "Button text (optional)"), { key: "buttonUrl", label: "Button link", kind: "url" }],
    items: STAT_ITEMS(4),
  },
  article: { label: "Story", description: "A heading, a photo and text.", fields: [T("kicker", "Small heading"), T("title", "Title"), IMG(), A("body", "Text")] },
  cards: {
    label: "Cards", description: "Cards two by two (e.g. the Olympiads), with a photo and a quote.",
    fields: [T("kicker", "Small heading"), T("title", "Title"), A("intro", "Introduction"), IMG("image", "Photo (optional)"), A("quote", "Quote (optional)"), T("quoteBy", "Quote by")],
    items: { label: "Cards", add: "Add a card", max: 12, fields: [T("title", "Title"), T("subtitle", "Subtitle"), A("text", "Text")], blank: () => ({ title: "", subtitle: "", text: "" }) },
  },
  gallery: {
    label: "Photo cards", description: "Photos two by two, each with a label, title and text (e.g. the camps).",
    fields: [T("kicker", "Small heading"), T("title", "Title"), A("intro", "Introduction")],
    items: { label: "Photo cards", add: "Add a photo card", max: 12, fields: [IMG(), T("label", "Label"), T("title", "Title"), A("text", "Text")], blank: () => ({ image: null, label: "", title: "", text: "" }) },
  },
  bars: {
    label: "Bars", description: "A bar for each value, longest for the largest (e.g. students per subject).",
    fields: [T("kicker", "Small heading"), T("title", "Title"), A("intro", "Introduction"), A("note", "Text below (optional)")],
    items: { label: "Bars", add: "Add a bar", max: 12, fields: [T("label", "Label"), { key: "value", label: "Value", kind: "number" }, T("detail", "Detail")], blank: () => ({ label: "", value: 0, detail: "" }) },
  },
  people: {
    label: "People", description: "Round photos with names (e.g. alumni and their universities).",
    fields: [T("kicker", "Small heading"), T("title", "Title"), A("intro", "Introduction")],
    items: {
      label: "People", add: "Add a person", max: 12,
      fields: [IMG("image", "Photo (square)"), T("name", "Name"), T("detail", "Detail"), T("label", "Small label", "e.g. Joining"), T("highlight", "Highlight", "e.g. MIT"), T("sub", "Below")],
      blank: () => ({ image: null, name: "", detail: "", label: "Joining", highlight: "", sub: "" }),
    },
  },
  logos: {
    label: "Logos", description: "Organisations with their logos (e.g. funders and partners), three per row.",
    fields: [T("kicker", "Small heading"), T("title", "Title"), A("intro", "Introduction"), A("note", "Text below (optional)")],
    items: {
      label: "Organisations", add: "Add an organisation", max: 12,
      fields: [{ key: "image", label: "Logo", kind: "image", logo: true }, T("name", "Name"), T("text", "Line below", "e.g. what they supported")],
      blank: () => ({ image: null, name: "", text: "" }),
    },
  },
};

export const SECTION_ORDER: readonly SectionType[] = ["hero", "text", "callout", "stats", "feature", "article", "cards", "gallery", "bars", "people", "logos"];

/** A new, empty section of this type with a fresh id. */
export function newSection(type: SectionType, existingIds: ReadonlySet<string>): Section {
  let n = 1;
  while (existingIds.has(`${type}-${n}`)) n++;
  const sid = `${type}-${n}`;
  const spec = SECTION_SPECS[type];
  const s: Record<string, unknown> = { id: sid, type };
  for (const f of spec.fields) s[f.key] = f.kind === "image" ? null : f.kind === "select" ? f.options![0].value : "";
  if (spec.items) s.items = [spec.items.blank()];
  return s as unknown as Section;
}

/** The short name of a section in the list: its title, heading or first words. */
export function sectionSummary(s: Section): string {
  const r = s as unknown as Record<string, unknown>;
  for (const k of ["title", "heading", "body", "text"]) {
    const v = typeof r[k] === "string" ? (r[k] as string).replace(/\*\*/g, "").trim() : "";
    if (v) return v.length > 60 ? `${v.slice(0, 57)}…` : v;
  }
  return "(empty)";
}

/** Move an element of a list one place up (-1) or down (+1); unchanged at the ends. */
export function moved<T>(list: readonly T[], index: number, by: -1 | 1): T[] {
  const to = index + by;
  if (to < 0 || to >= list.length) return [...list];
  const out = [...list];
  [out[index], out[to]] = [out[to], out[index]];
  return out;
}

/** How many [placeholders] are still in the newsletter (texts only). */
export function placeholderCount(c: NewsletterContent): number {
  const texts: string[] = [c.subject, c.preheader, c.issueLabel];
  const walk = (v: unknown) => {
    if (typeof v === "string") texts.push(v);
    else if (Array.isArray(v)) v.forEach(walk);
    else if (v && typeof v === "object") Object.values(v).forEach(walk);
  };
  c.sections.forEach(walk);
  return texts.reduce((n, t) => n + (t.match(/\[[^\]\n]{1,120}\]/g)?.length ?? 0), 0);
}

// ── The preview ─────────────────────────────────────────────────────────────────────────────────────────────────────

const ENTITIES: Record<string, string> = { "&amp;": "&", "&quot;": '"', "&#39;": "'", "&lt;": "<", "&gt;": ">" };
const unescape = (s: string) => s.replace(/&(amp|quot|#39|lt|gt);/g, (m) => ENTITIES[m]);

/**
 * The preview HTML without inline styles (which the page's security policy would block): every style="…" becomes
 * data-nl-style="<index>" (its text in `styles`), <style> blocks are collected in `css`, and scripts and on…="…"
 * handlers are dropped (the backend never writes them; belt and braces).
 */
export function stylesFromHtml(html: string): { html: string; styles: string[]; css: string } {
  const styles: string[] = [];
  const cssParts: string[] = [];
  let out = html
    .replace(/<script\b[\s\S]*?<\/script>/gi, "")
    .replace(/<style\b[^>]*>([\s\S]*?)<\/style>/gi, (_m, css: string) => { cssParts.push(css); return ""; })
    .replace(/\s(on[a-z]+)\s*=\s*("[^"]*"|'[^']*')/gi, "");
  out = out.replace(/\sstyle="([^"]*)"/gi, (_m, v: string) => { styles.push(unescape(v)); return ` data-nl-style="${styles.length - 1}"`; });
  return { html: out, styles, css: cssParts.join("\n") };
}

/** The address of a photo named by the backend (rof-image:…), or null when it is not loaded yet. */
export function previewImageSrc(name: string, files: ReadonlyMap<string, string>): string | null {
  if (name === "rof-image:logo") return "/logo.png";
  const b = /^rof-image:builtin:([a-z-]+)$/.exec(name);
  if (b) return BUILT_IN_IMAGES.some((i) => i.key === b[1]) ? `/newsletter/${b[1]}.jpg` : null;
  const f = /^rof-image:file:([0-9a-f-]{36})$/i.exec(name);
  return f ? files.get(f[1]) ?? null : null;
}

/** Every uploaded photo the preview names. */
export function previewFileIds(html: string): string[] {
  return [...new Set([...html.matchAll(/rof-image:file:([0-9a-f-]{36})/gi)].map((m) => m[1]))];
}

/** Replace the rof-image:… names in a text (src, background, url('…')). */
export function withImageSrcs(text: string, files: ReadonlyMap<string, string>): string {
  return text.replace(/rof-image:[a-z]+(?::[A-Za-z0-9-]+)?/g, (m) => previewImageSrc(m, files) ?? "");
}

// ── Photos: resized and tinted in the browser before uploading ──────────────────────────────────────────────────────

/** The ROF-blue tint (the same as the built-in photos): grey, multiplied by a light ROF blue, then a ROF-blue veil. */
export const TINT = { multiply: "#3D7CC9", veil: "rgba(0,66,140,0.38)" } as const;

/**
 * Resize (longest side `max`, square crop when asked) and optionally tint; a JPEG File ready to upload. A logo stays a
 * PNG (transparent background kept), in its own colours.
 */
export async function preparePhoto(file: File, opts: { tint: boolean; square: boolean; max?: number; logo?: boolean }): Promise<File> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const max = opts.max ?? (opts.logo ? 600 : opts.square ? 480 : 1200);
    let sx = 0, sy = 0, sw = img.naturalWidth, sh = img.naturalHeight;
    if (opts.square) {
      const side = Math.min(sw, sh);
      sx = Math.round((sw - side) / 2); sy = Math.round((sh - side) / 3);   // a little above the middle: faces
      sw = side; sh = side;
    }
    const scale = Math.min(1, max / Math.max(sw, sh));
    const w = Math.max(1, Math.round(sw * scale)), h = Math.max(1, Math.round(sh * scale));
    const canvas = document.createElement("canvas");
    canvas.width = w; canvas.height = h;
    const x = canvas.getContext("2d")!;
    const tint = opts.tint && !opts.logo;
    if (tint) x.filter = "grayscale(1) contrast(1.05) brightness(1.05)";
    x.drawImage(img, sx, sy, sw, sh, 0, 0, w, h);
    if (tint) {
      x.filter = "none";
      x.globalCompositeOperation = "multiply"; x.fillStyle = TINT.multiply; x.fillRect(0, 0, w, h);
      x.globalCompositeOperation = "source-over"; x.fillStyle = TINT.veil; x.fillRect(0, 0, w, h);
    }
    const type = opts.logo ? "image/png" : "image/jpeg";
    const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Could not prepare the photo."))), type, 0.85));
    const base = file.name.replace(/\.[^.]+$/, "") || "photo";
    return new File([blob], `${base}.${opts.logo ? "png" : "jpg"}`, { type });
  } finally {
    URL.revokeObjectURL(url);
  }
}
