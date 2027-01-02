"use client";

/**
 * The public Gallery (owner 2027-01-02, from the owner's design): photos of ROF camps, Olympiad rounds and workshops, by
 * year (newest first). A photo opens a viewer: the whole photo, its caption, "2 of 9", ← / → keys and swipes, Esc to close.
 * The years come from the photos themselves; no photos yet: "Photos coming soon".
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, Expand, ImageOff, X } from "lucide-react";
import HomeNav from "@/app/components/home/HomeNav";
import HomeFooter from "@/app/components/home/HomeFooter";
import { galleryApi, type GalleryCategory, type GalleryPhoto } from "@/lib/api/gallery";
import { GALLERY_PAGE, categoriesIn, categoryLabel, focusPosition, inCategory, moreLabel, photoCount, showMore, stepIndex } from "@/lib/gallery/rules";
import { errorMessage } from "@/lib/api/errors";

export default function GalleryPage() {
  const list = useQuery({ queryKey: ["public-gallery"], queryFn: () => galleryApi.publicList() });
  const years = list.data?.years ?? [];
  const [chosen, setChosen] = useState<number | null>(null);
  const year = years.find((y) => y.year === chosen) ?? years[0];
  const [open, setOpen] = useState<number | null>(null);
  // Within a year, one category or all of them (owner 2027-01-02: "by default they should be all").
  const [kind, setKind] = useState<GalleryCategory | "ALL">("ALL");
  const yearPhotos = year?.photos ?? [];
  const kinds = categoriesIn(yearPhotos);
  const shown = kinds.includes(kind as GalleryCategory) ? kind : "ALL";
  const photos = inCategory(yearPhotos, shown);
  // A few at a time (owner 2027-01-02); the viewer still moves through every photo of the year and category.
  const [limit, setLimit] = useState(GALLERY_PAGE);
  const visible = photos.slice(0, limit);

  return (
    <div className="home-page bg-slate-50 text-slate-900 antialiased">
      <HomeNav />
      <section className="bg-brand-950 pb-14 pt-28 text-white md:pb-16 md:pt-36" aria-labelledby="gallery-title">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <p className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-bold tracking-wider text-amber-300">
            <span className="h-2 w-2 rounded-full bg-amber-300" aria-hidden="true" /> ROF GALLERY
          </p>
          <h1 id="gallery-title" className="mt-4 max-w-3xl text-4xl font-extrabold tracking-tight sm:text-5xl">
            ROF moments <span className="italic text-amber-300">through the years</span>
          </h1>
          <p className="mt-4 max-w-2xl text-base text-blue-100 sm:text-lg">
            Photos from our December camps, national Olympiad rounds and problem-solving workshops, starting with the latest.
          </p>
        </div>
      </section>

      <main id="main" className="mx-auto max-w-7xl px-4 py-10 sm:px-6 md:py-14 lg:px-8">
        {list.isPending ? (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true">
            {[0, 1, 2].map((i) => <div key={i} className="aspect-[4/3] animate-pulse rounded-2xl bg-slate-200" />)}
          </div>
        ) : list.isError ? (
          <p className="rounded-xl border border-slate-200 bg-white p-6 text-center text-slate-700" role="alert">
            {errorMessage(list.error, "The Gallery could not load. Refresh the page to try again.")}
          </p>
        ) : years.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center" data-testid="gallery-empty">
            <ImageOff className="mx-auto h-10 w-10 text-brand" aria-hidden="true" />
            <p className="mt-3 text-lg font-bold text-slate-900">Photos coming soon</p>
            <p className="mt-1 text-sm text-slate-600">Come back soon to see ROF camps, Olympiad rounds and workshops.</p>
          </div>
        ) : (
          <>
            <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-5">
              <div>
                <h2 className="text-2xl font-bold text-slate-900">Browse by year</h2>
                <p className="mt-1 text-sm text-slate-600" data-testid="gallery-summary">
                  Showing {shown === "ALL" ? "" : `${categoryLabel(shown)}, `}{year.year}{year.year === years[0].year ? " (latest)" : ""} · {photoCount(photos.length)}
                </p>
              </div>
              <div role="tablist" aria-label="Years" className="inline-flex flex-wrap gap-1 rounded-full bg-brand-light p-1">
                {years.map((y) => {
                  const on = y.year === year.year;
                  return (
                    <button key={y.year} type="button" role="tab" aria-selected={on} onClick={() => { setChosen(y.year); setKind("ALL"); setLimit(GALLERY_PAGE); setOpen(null); }}
                      className={`rounded-full px-4 py-1.5 text-sm font-bold tabular-nums transition-colors ${on ? "bg-brand text-white shadow-sm" : "text-brand hover:bg-white"}`}
                      data-testid={`gallery-year-${y.year}`}>
                      {y.year}
                    </button>
                  );
                })}
              </div>
            </div>
            {kinds.length > 1 && (
              <div className="mt-5 flex flex-wrap items-center gap-2" role="group" aria-label={`Show photos from ${year.year}`} data-testid="gallery-categories">
                {(["ALL", ...kinds] as const).map((k) => {
                  const on = k === shown;
                  const n = k === "ALL" ? yearPhotos.length : inCategory(yearPhotos, k).length;
                  return (
                    <button key={k} type="button" aria-pressed={on} onClick={() => { setKind(k); setLimit(GALLERY_PAGE); setOpen(null); }} data-testid={`gallery-category-${k}`}
                      className={`rounded-full border px-3.5 py-1.5 text-sm font-semibold transition-colors ${on ? "border-brand bg-brand text-white" : "border-slate-300 bg-white text-slate-700 hover:border-brand hover:text-brand"}`}>
                      {k === "ALL" ? "All" : categoryLabel(k)} <span className={`ml-1 tabular-nums ${on ? "text-blue-100" : "text-slate-500"}`}>{n}</span>
                    </button>
                  );
                })}
              </div>
            )}
            <ul className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3" data-testid="gallery-grid">
              {visible.map((p, i) => (
                <li key={p.id}>
                  <button type="button" onClick={() => setOpen(i)} aria-label={`Open ${p.title}`}
                    className="group block w-full overflow-hidden rounded-2xl border border-slate-200 bg-white text-left shadow-sm transition hover:border-brand/40 hover:shadow-md focus:outline-none focus-visible:ring-2 focus-visible:ring-brand">
                    <span className="relative block aspect-[4/3] overflow-hidden bg-slate-100">
                      {/* eslint-disable-next-line @next/next/no-img-element -- a public photo served by the backend through the /api proxy */}
                      <img src={p.url} alt={p.title} loading="lazy" style={{ objectPosition: focusPosition(p) }} className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]" />
                    </span>
                    <span className="flex items-start justify-between gap-3 p-4">
                      <span className="min-w-0">
                        <span className="block font-bold text-slate-900">{p.title}</span>
                        <span className="mt-0.5 block text-sm text-slate-600">{[categoryLabel(p.category), String(p.year), p.place].filter(Boolean).join(" · ")}</span>
                      </span>
                      <Expand className="mt-0.5 h-5 w-5 flex-none text-slate-400 transition-colors group-hover:text-brand" aria-hidden="true" />
                    </span>
                  </button>
                </li>
              ))}
            </ul>
            {photos.length > visible.length && (
              <div className="mt-8 flex flex-col items-center gap-2" data-testid="gallery-more">
                <p className="text-sm text-slate-600">Showing {visible.length} of {photoCount(photos.length)}</p>
                <button type="button" onClick={() => setLimit((n) => showMore(n, photos.length))}
                  className="rounded-full border border-brand bg-white px-5 py-2.5 text-sm font-bold text-brand shadow-sm transition-colors hover:bg-brand hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2">
                  {moreLabel(visible.length, photos.length)}
                </button>
              </div>
            )}
          </>
        )}
      </main>
      <HomeFooter />
      {open !== null && photos[open] && <Viewer photos={photos} index={open} onIndex={setOpen} onClose={() => setOpen(null)} />}
    </div>
  );
}

/** The photo viewer: the whole photo, title, place and caption, "2 of 9", previous / next, ← / → keys, swipes, Esc. */
function Viewer({ photos, index, onIndex, onClose }: { photos: GalleryPhoto[]; index: number; onIndex: (i: number) => void; onClose: () => void }) {
  const p = photos[index];
  const step = useCallback((d: number) => onIndex(stepIndex(index, d, photos.length)), [index, photos.length, onIndex]);
  const closeRef = useRef<HTMLButtonElement>(null);
  const touch = useRef<number | null>(null);
  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowRight") step(1);
      if (e.key === "ArrowLeft") step(-1);
    };
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => { window.removeEventListener("keydown", onKey); document.body.style.overflow = overflow; };
  }, [onClose, step]);
  const many = photos.length > 1;
  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-brand-950/90 p-3 sm:p-6" role="dialog" aria-modal="true" aria-labelledby="viewer-title"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }} data-testid="gallery-viewer">
      <div className="flex max-h-full w-full max-w-5xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-4 py-3 sm:px-5">
          <div className="min-w-0">
            <h2 id="viewer-title" className="font-bold text-slate-900">{p.title}</h2>
            <p className="text-sm text-slate-600">{[categoryLabel(p.category), String(p.year), p.place].filter(Boolean).join(" · ")}{many ? ` · ${index + 1} of ${photos.length}` : ""}</p>
          </div>
          <button ref={closeRef} type="button" onClick={onClose} aria-label="Close" className="inline-flex h-10 w-10 flex-none items-center justify-center rounded-full border border-slate-200 text-slate-700 hover:bg-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand">
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
        <div className="relative flex min-h-0 flex-1 items-center justify-center bg-slate-950"
          onTouchStart={(e) => { touch.current = e.touches[0]?.clientX ?? null; }}
          onTouchEnd={(e) => { const x = e.changedTouches[0]?.clientX; if (touch.current !== null && x !== undefined && Math.abs(x - touch.current) > 40) step(x < touch.current ? 1 : -1); touch.current = null; }}>
          {/* eslint-disable-next-line @next/next/no-img-element -- a public photo served by the backend through the /api proxy */}
          <img src={p.url} alt={p.title} className="max-h-[68vh] w-auto max-w-full object-contain" />
          {many && (
            <>
              <button type="button" onClick={() => step(-1)} aria-label="Previous photo" className="absolute left-2 top-1/2 inline-flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-brand shadow hover:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300">
                <ChevronLeft className="h-6 w-6" aria-hidden="true" />
              </button>
              <button type="button" onClick={() => step(1)} aria-label="Next photo" className="absolute right-2 top-1/2 inline-flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-brand shadow hover:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300">
                <ChevronRight className="h-6 w-6" aria-hidden="true" />
              </button>
            </>
          )}
        </div>
        {p.caption && <p className="border-t border-slate-200 px-4 py-3 text-sm text-slate-700 sm:px-5">{p.caption}</p>}
      </div>
    </div>
  );
}
