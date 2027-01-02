import type { GalleryCategory } from "@/lib/api/gallery";
/**
 * The Gallery (owner 2027-01-02): the rules the pages share — the photo counts, moving through the viewer, and what an
 * Administrator must give for a photo (the backend checks all of it again).
 */
export const GALLERY_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
export const GALLERY_MAX_BYTES = 10 * 1024 * 1024;
export const GALLERY_MIN_YEAR = 2000;
export const GALLERY_MAX_YEAR = 2100;

/** "1 photo", "3 photos". */
export const photoCount = (n: number) => `${n} ${n === 1 ? "photo" : "photos"}`;

/** Photos per page (owner 2027-01-02: "you cannot put all the pics on one page"; then "go next instead of showing more"). */
export const GALLERY_PAGE = 12;
/** How many pages the photos fill (at least 1). */
export const pageCount = (total: number) => Math.max(1, Math.ceil(total / GALLERY_PAGE));
/** A page number kept within 0 … last page (e.g. after a photo is removed). */
export const clampPage = (page: number, total: number) => Math.min(Math.max(0, page), pageCount(total) - 1);
/** Where a page starts in the whole list, and its photos. */
export const pageStart = (page: number, total: number) => clampPage(page, total) * GALLERY_PAGE;
export const pageOf = <T>(photos: T[], page: number): T[] => { const s = pageStart(page, photos.length); return photos.slice(s, s + GALLERY_PAGE); };
/** "Photos 13–24 of 30". */
export const pageRange = (page: number, total: number) => { const s = pageStart(page, total); return `Photos ${s + 1}–${Math.min(total, s + GALLERY_PAGE)} of ${total}`; };

/** The viewer's next (+1) or previous (-1) photo, wrapping around. */
export function stepIndex(current: number, delta: number, length: number): number {
  if (length <= 0) return 0;
  return (((current + delta) % length) + length) % length;
}

export interface GalleryForm { title: string; year: string; place: string; caption: string; sortOrder: string; category: GalleryCategory }

/** What a photo is of, in the order the choice and the filter show them (owner 2027-01-02). */
export const GALLERY_CATEGORIES: ReadonlyArray<{ value: GalleryCategory; label: string }> = [
  { value: "DECEMBER_CAMP", label: "December Camp" },
  { value: "SUMMER_CAMP", label: "Summer Camp" },
  { value: "JANUARY_CAMP", label: "January Camp" },
  { value: "COMPETITIONS", label: "Competitions" },
  { value: "OTHER", label: "Other" },
];
export const categoryLabel = (c: GalleryCategory | undefined) => GALLERY_CATEGORIES.find((x) => x.value === (c ?? "OTHER"))?.label ?? "Other";

/** The categories a year's photos have, in the usual order: the filter only offers these (plus "All"). */
export function categoriesIn(photos: ReadonlyArray<{ category?: GalleryCategory }>): GalleryCategory[] {
  const have = new Set(photos.map((p) => p.category ?? "OTHER"));
  return GALLERY_CATEGORIES.map((c) => c.value).filter((v) => have.has(v));
}

/** A year's photos for the chosen category; "ALL" (the default) shows every photo. */
export function inCategory<T extends { category?: GalleryCategory }>(photos: T[], chosen: GalleryCategory | "ALL"): T[] {
  return chosen === "ALL" ? photos : photos.filter((p) => (p.category ?? "OTHER") === chosen);
}
export type GalleryFormErrors = Partial<Record<keyof GalleryForm | "file", string>>;

/** What is wrong with a photo's details (and its file, when adding); empty: ready. */
export function galleryFormProblems(f: GalleryForm, file?: { type: string; size: number } | null, needFile = false): GalleryFormErrors {
  const out: GalleryFormErrors = {};
  const title = f.title.trim();
  if (title.length < 2 || title.length > 120) out.title = "Give the photo a title (2 to 120 characters).";
  const year = Number(f.year);
  if (!Number.isInteger(year) || year < GALLERY_MIN_YEAR || year > GALLERY_MAX_YEAR) out.year = `Give the year the photo was taken (${GALLERY_MIN_YEAR} to ${GALLERY_MAX_YEAR}).`;
  if (f.place.trim().length > 120) out.place = "The place is at most 120 characters.";
  if (f.caption.trim().length > 500) out.caption = "The caption is at most 500 characters.";
  if (f.sortOrder.trim() && !/^\d{1,5}$/.test(f.sortOrder.trim())) out.sortOrder = "The order is a whole number (0 first).";
  if (needFile && !file) out.file = "Choose a photo.";
  if (file && !(GALLERY_IMAGE_TYPES as readonly string[]).includes(file.type)) out.file = "Choose a JPEG, PNG or WebP photo.";
  else if (file && file.size > GALLERY_MAX_BYTES) out.file = "The photo is larger than 10 MB. Choose a smaller one.";
  return out;
}

/** At most this many photos chosen at once (owner 2027-01-02: "add many pictures at the same time"). */
export const GALLERY_BATCH_MAX = 50;

/** A starting title from a file name: "uch_7934-camp.JPG" → "Uch 7934 camp" (at most 120 characters; "Photo" when empty). */
export function titleFromFileName(name: string): string {
  const base = name.replace(/\.[^.]+$/, "").replace(/[_\-.]+/g, " ").replace(/\s+/g, " ").trim();
  const t = base ? base.charAt(0).toUpperCase() + base.slice(1) : "Photo";
  return (t.length < 2 ? `Photo ${t}` : t).slice(0, 120);
}

/** Photos are shrunk in the browser before upload (owner 2027-01-02: camera photos of 10–15 MB): longest side at most this. */
export const GALLERY_MAX_SIDE = 2560;
/** A photo larger than this (or wider than GALLERY_MAX_SIDE) is shrunk; smaller ones go as they are. */
export const GALLERY_SHRINK_ABOVE_BYTES = 3 * 1024 * 1024;

/** The size a photo is drawn at: its longest side at most `max`, never enlarged. */
export function shrinkSize(width: number, height: number, max = GALLERY_MAX_SIDE): { width: number; height: number } {
  const scale = Math.min(1, max / Math.max(width, height, 1));
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

/** Whether a photo should be shrunk before upload. */
export const needsShrink = (bytes: number, width: number, height: number) =>
  bytes > GALLERY_SHRINK_ABOVE_BYTES || Math.max(width, height) > GALLERY_MAX_SIDE;

/** The card frame's default centre (owner 2027-01-02): the middle across, 30% from the top (faces sit in the upper part). */
export const GALLERY_FOCUS_DEFAULT = { x: 50, y: 30 } as const;

/** CSS object-position for a photo's card frame. */
export const focusPosition = (p: { focusX?: number | null; focusY?: number | null }) =>
  `${p.focusX ?? GALLERY_FOCUS_DEFAULT.x}% ${p.focusY ?? GALLERY_FOCUS_DEFAULT.y}%`;

/**
 * Dragging a photo inside its frame (owner 2027-01-02: "position the pictures to make them look good"): moving it by
 * `dragPx` moves the frame's centre the other way, in proportion to how much of the photo lies outside the frame
 * (`overflowPx`, 0 when the photo fits that way). Kept within 0–100, whole numbers.
 */
export function dragFocus(focus: number, dragPx: number, overflowPx: number): number {
  if (overflowPx <= 0) return Math.round(Math.min(100, Math.max(0, focus)));
  return Math.round(Math.min(100, Math.max(0, focus - (dragPx / overflowPx) * 100)));
}

/** How much of a photo lies outside a frame it covers, across and down (object-fit: cover). */
export function coverOverflow(photoW: number, photoH: number, frameW: number, frameH: number): { x: number; y: number } {
  if (!photoW || !photoH || !frameW || !frameH) return { x: 0, y: 0 };
  const scale = Math.max(frameW / photoW, frameH / photoH);
  return { x: Math.max(0, photoW * scale - frameW), y: Math.max(0, photoH * scale - frameH) };
}
