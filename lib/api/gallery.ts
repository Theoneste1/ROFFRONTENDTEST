import { api } from "./client";

/** What a photo is of (owner 2027-01-02). */
export type GalleryCategory = "DECEMBER_CAMP" | "SUMMER_CAMP" | "JANUARY_CAMP" | "COMPETITIONS" | "OTHER";

/** A Gallery photo (owner 2027-01-02): `url` is the image, served by the backend without a sign-in (through /api). */
export interface GalleryPhoto {
  id: string;
  title: string;
  year: number;
  place: string | null;
  caption: string | null;
  url: string;
  /** Administrators only. */
  sortOrder?: number;
  /** Where the card frame is centred, percent from the left / top (owner 2027-01-02; older servers leave them out). */
  focusX?: number;
  focusY?: number;
  /** What the photo is of (owner 2027-01-02; older servers leave it out). */
  category?: GalleryCategory;
}

export interface GalleryYear { year: number; photos: GalleryPhoto[] }
export interface GalleryList { years: GalleryYear[]; total: number; max?: number }

export interface GalleryPhotoInput { title: string; year: number; place?: string; caption?: string; sortOrder?: number; focusX?: number; focusY?: number; category?: GalleryCategory }

const enc = encodeURIComponent;

export const galleryApi = {
  /** The public Gallery, by year (newest first). No sign-in. */
  publicList: () => api<GalleryList>("/public/gallery", { auth: false }),
  /** Administrators (settings.manage). */
  adminList: () => api<GalleryList>("/admin/gallery"),
  add: (file: File, f: GalleryPhotoInput) => {
    const form = new FormData();
    form.append("title", f.title);
    form.append("year", String(f.year));
    if (f.place) form.append("place", f.place);
    if (f.caption) form.append("caption", f.caption);
    if (f.sortOrder !== undefined) form.append("sortOrder", String(f.sortOrder));
    if (f.category) form.append("category", f.category);
    form.append("file", file);
    return api<GalleryPhoto>("/admin/gallery", { method: "POST", body: form });
  },
  update: (id: string, f: Partial<GalleryPhotoInput>) => api<GalleryPhoto>(`/admin/gallery/${enc(id)}`, { method: "PATCH", body: f }),
  remove: (id: string) => api<{ removed: true }>(`/admin/gallery/${enc(id)}`, { method: "DELETE" }),
};
