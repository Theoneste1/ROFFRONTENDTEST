"use client";

/**
 * Admin → Gallery (owner 2027-01-02: "admins upload them"): add a photo with its title, year, place and caption; change
 * its words, year or order; remove it. What is here is what the public Gallery page shows (settings.manage).
 */
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ExternalLink, ImagePlus, Move, Pencil, RotateCcw, Trash2 } from "lucide-react";
import { galleryApi, type GalleryPhoto } from "@/lib/api/gallery";
import { shrinkPhoto } from "@/lib/gallery/shrink";
import { GALLERY_BATCH_MAX, GALLERY_CATEGORIES, GALLERY_PAGE, moreLabel, showMore, categoryLabel, GALLERY_FOCUS_DEFAULT, GALLERY_IMAGE_TYPES, coverOverflow, dragFocus, focusPosition, galleryFormProblems, photoCount, titleFromFileName, type GalleryForm, type GalleryFormErrors } from "@/lib/gallery/rules";
import { errorMessage } from "@/lib/api/errors";
import { Alert, ErrorState, LoadingBlock } from "@/app/components/ui/feedback";
import { AdminPage, Card, ConfirmDialog, RequirePermission, btnPrimary, btnSecondary } from "../components/adminUi";

const KEY = ["admin-gallery"];
const field = "mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm font-normal focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20";
const label = "block text-sm font-semibold text-gray-700";
const blank = (): GalleryForm => ({ title: "", year: String(new Date().getFullYear()), place: "", caption: "", sortOrder: "", category: "DECEMBER_CAMP" });
const asInput = (f: GalleryForm) => ({ title: f.title.trim(), year: Number(f.year), place: f.place.trim(), caption: f.caption.trim(), category: f.category, ...(f.sortOrder.trim() && { sortOrder: Number(f.sortOrder) }) });

export default function GalleryAdmin() {
  return (
    <RequirePermission permission="settings.manage" title="Gallery">
      <GalleryManager />
    </RequirePermission>
  );
}

function GalleryManager() {
  const list = useQuery({ queryKey: KEY, queryFn: () => galleryApi.adminList() });
  const [msg, setMsg] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  return (
    <AdminPage title="Gallery" description="The photos on the public Gallery page, by year. Add, change or remove them here."
      actions={<a href="/gallery" target="_blank" rel="noopener noreferrer" className={btnSecondary}><ExternalLink className="h-4 w-4" aria-hidden="true" /> View the Gallery</a>}>
      <div className="space-y-6">
        {msg && <Alert tone={msg.tone}>{msg.text}</Alert>}
        <AddPhoto onDone={(text) => setMsg({ tone: "success", text })} />
        {list.isPending ? <LoadingBlock /> : list.isError ? <ErrorState error={list.error} onRetry={() => list.refetch()} /> : list.data.total === 0 ? (
          <Card className="p-6 text-center text-sm text-gray-600">No photo yet. Add the first one above: the Gallery shows &ldquo;Photos coming soon&rdquo; until then.</Card>
        ) : (
          list.data.years.map((y) => <YearSection key={y.year} year={y.year} photos={y.photos} onDone={(text) => setMsg({ tone: "success", text })} />)
        )}
      </div>
    </AdminPage>
  );
}

/** One year's photos, a few at a time (owner 2027-01-02), with "Show more". */
function YearSection({ year, photos, onDone }: { year: number; photos: GalleryPhoto[]; onDone: (text: string) => void }) {
  const [limit, setLimit] = useState(GALLERY_PAGE);
  return (
    <section aria-labelledby={`year-${year}`}>
      <h2 id={`year-${year}`} className="mb-3 text-lg font-bold text-gray-900">{year} <span className="text-sm font-semibold text-gray-500">· {photoCount(photos.length)}</span></h2>
      <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {photos.slice(0, limit).map((p) => <PhotoCard key={`${p.id}:${p.title}:${p.year}:${p.sortOrder}:${p.category}`} p={p} onDone={onDone} />)}
      </ul>
      {photos.length > limit && (
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button type="button" className={btnSecondary} onClick={() => setLimit((n) => showMore(n, photos.length))}>{moreLabel(limit, photos.length)}</button>
          <span className="text-sm text-gray-600">Showing {limit} of {photoCount(photos.length)}</span>
        </div>
      )}
    </section>
  );
}

function Fields({ f, set, errors, shared = false }: { f: GalleryForm; set: (k: keyof GalleryForm, v: string) => void; errors: GalleryFormErrors; shared?: boolean }) {
  const err = (k: keyof GalleryForm) => errors[k] && <span className="mt-1 block text-xs font-normal text-red-700">{errors[k]}</span>;
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {!shared && <label className={`${label} sm:col-span-2`}>Title<input className={field} value={f.title} maxLength={120} onChange={(e) => set("title", e.target.value)} placeholder="e.g. December Camp 2026 full cohort" />{err("title")}</label>}
      <label className={`${label} sm:col-span-2`}>What is it for?
        <select className={field} value={f.category} onChange={(e) => set("category", e.target.value)} data-testid="gallery-category">
          {GALLERY_CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
        </select>
      </label>
      <label className={label}>Year<input className={field} inputMode="numeric" value={f.year} onChange={(e) => set("year", e.target.value)} />{err("year")}</label>
      <label className={label}>Place (optional)<input className={field} value={f.place} maxLength={120} onChange={(e) => set("place", e.target.value)} placeholder="e.g. Kigali" />{err("place")}</label>
      <label className={`${label} sm:col-span-2`}>Caption (optional)<textarea className={field} rows={2} value={f.caption} maxLength={500} onChange={(e) => set("caption", e.target.value)} placeholder="What is happening in the photo" />{err("caption")}</label>
      <label className={label}>Order in its year (optional)<input className={field} inputMode="numeric" value={f.sortOrder} onChange={(e) => set("sortOrder", e.target.value)} placeholder="0 first" />{err("sortOrder")}</label>
    </div>
  );
}

/** One chosen photo in a batch, with its own title and what happened to it. */
/** "preparing": being shrunk in the browser (owner 2027-01-02: camera photos over 10 MB); `before`: its size as chosen. */
interface Chosen { key: string; file: File; title: string; state: "preparing" | "waiting" | "uploading" | "done" | "failed"; error?: string; before?: number }

/**
 * Add photos (owner 2027-01-02: "add many pictures at the same time"): choose one or many (up to GALLERY_BATCH_MAX); each
 * starts with a title from its file name (editable); the year, place, caption and order are given once for all of them.
 * They upload one after another, with progress; one that fails does not stop the others and says why.
 */
function AddPhoto({ onDone }: { onDone: (text: string) => void }) {
  const qc = useQueryClient();
  const [f, setF] = useState<GalleryForm>(blank);
  const [chosen, setChosen] = useState<Chosen[]>([]);
  const [errors, setErrors] = useState<GalleryFormErrors>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const waiting = chosen.filter((c) => c.state !== "done");

  const choose = (files: FileList | null) => {
    setError(null);
    const list = Array.from(files ?? []);
    const room = GALLERY_BATCH_MAX - waiting.length;
    if (list.length > room) setError(`At most ${GALLERY_BATCH_MAX} photos at a time: the first ${Math.max(0, room)} were added to the list.`);
    const added = list.slice(0, Math.max(0, room)).map((file, i) => ({ key: `${Date.now()}-${i}-${file.name}`, file, title: titleFromFileName(file.name), state: "preparing" as const, before: file.size }));
    setChosen((c) => [...c.filter((x) => x.state !== "done"), ...added]);
    // Big camera photos are shrunk here (longest side 2,560 px, JPEG), one after another, before anything is uploaded.
    void (async () => {
      for (const a of added) {
        const small = await shrinkPhoto(a.file);
        setChosen((c) => c.map((x) => (x.key === a.key ? { ...x, file: small, state: "waiting" } : x)));
      }
    })();
    if (input.current) input.current.value = "";
  };
  const setTitle = (key: string, title: string) => setChosen((c) => c.map((x) => (x.key === key ? { ...x, title } : x)));
  const drop = (key: string) => setChosen((c) => c.filter((x) => x.key !== key));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const todo = chosen.filter((c) => c.state === "waiting" || c.state === "failed");
    const shared = galleryFormProblems({ ...f, title: "ok title" });
    const perFile = todo.map((c) => ({ c, problems: galleryFormProblems({ ...f, title: c.title }, c.file, true) }));
    setErrors({ ...shared, ...(todo.length === 0 && { file: "Choose one or more photos." }) });
    if (Object.keys(shared).length || todo.length === 0) return;
    const bad = perFile.filter((x) => x.problems.title || x.problems.file);
    if (bad.length) {
      setChosen((c) => c.map((x) => { const b = bad.find((y) => y.c.key === x.key); return b ? { ...x, state: "failed", error: b.problems.file ?? b.problems.title } : x; }));
      setError(`${bad.length} of the photos need a change first (see the list).`);
      return;
    }
    setBusy(true);
    let ok = 0;
    for (const c of todo) {
      setChosen((list) => list.map((x) => (x.key === c.key ? { ...x, state: "uploading", error: undefined } : x)));
      try {
        await galleryApi.add(c.file, asInput({ ...f, title: c.title }));
        ok++;
        setChosen((list) => list.map((x) => (x.key === c.key ? { ...x, state: "done" } : x)));
      } catch (err) {
        setChosen((list) => list.map((x) => (x.key === c.key ? { ...x, state: "failed", error: errorMessage(err) } : x)));
      }
    }
    setBusy(false);
    await qc.invalidateQueries({ queryKey: KEY });
    const failed = todo.length - ok;
    if (ok) onDone(`${photoCount(ok)} added to ${f.year} on the Gallery.${failed ? ` ${failed} could not be added: see the list.` : ""}`);
    if (!failed) { setChosen([]); setF((x) => ({ ...blank(), year: x.year, place: x.place, category: x.category })); setErrors({}); }
    else setError(`${failed} ${failed === 1 ? "photo" : "photos"} could not be added: see why in the list, then try again.`);
  };

  const done = chosen.filter((c) => c.state === "done").length;
  const uploading = chosen.findIndex((c) => c.state === "uploading");
  return (
    <Card className="p-4 sm:p-6">
      <form onSubmit={submit} className="space-y-4" data-testid="gallery-add">
        <div>
          <h2 className="text-base font-bold text-gray-900">Add photos</h2>
          <p className="mt-0.5 text-sm text-gray-600">Choose one photo or many at once (up to {GALLERY_BATCH_MAX}). Each gets its own title; what it is for, the year, place and caption below are for all of them.</p>
        </div>
        <label className={label}>Photos (JPEG, PNG or WebP; big camera photos are made smaller automatically)
          <input ref={input} type="file" multiple accept={GALLERY_IMAGE_TYPES.join(",")} disabled={busy}
            className={`${field} file:mr-3 file:rounded-md file:border-0 file:bg-brand-light file:px-3 file:py-1.5 file:font-semibold file:text-brand`}
            onChange={(e) => choose(e.target.files)} data-testid="gallery-file" />
          {errors.file && <span className="mt-1 block text-xs font-normal text-red-700">{errors.file}</span>}
        </label>
        {chosen.length > 0 && (
          <ul className="divide-y divide-gray-100 rounded-xl border border-gray-200" data-testid="gallery-chosen">
            {chosen.map((c) => (
              <li key={c.key} className="flex flex-col gap-2 p-3 sm:flex-row sm:items-center">
                <Thumb file={c.file} />
                <div className="min-w-0 flex-1">
                  <input className={`${field} !mt-0`} value={c.title} maxLength={120} disabled={busy || c.state === "done"} aria-label={`Title of ${c.file.name}`} onChange={(e) => setTitle(c.key, e.target.value)} />
                  <p className="mt-1 truncate text-xs text-gray-500">{c.file.name} · {c.before && c.before !== c.file.size && c.state !== "preparing" ? `${(c.before / (1024 * 1024)).toFixed(1)} MB → ${(c.file.size / (1024 * 1024)).toFixed(1)} MB (made smaller for the web)` : `${(c.file.size / (1024 * 1024)).toFixed(1)} MB`}</p>
                  {c.state === "failed" && c.error && <p className="mt-1 text-xs text-red-700">{c.error}</p>}
                </div>
                <div className="flex items-center gap-2 sm:w-32 sm:justify-end">
                  {c.state === "preparing" && <span className="text-xs font-semibold text-gray-500">Preparing…</span>}
                  {c.state === "uploading" && <span className="text-xs font-semibold text-brand">Uploading…</span>}
                  {c.state === "done" && <span className="text-xs font-semibold text-emerald-700">Added</span>}
                  {(c.state === "waiting" || c.state === "failed") && (
                    <button type="button" className={`${btnSecondary} !px-2.5 !py-1 text-xs`} disabled={busy} onClick={() => drop(c.key)}>Remove</button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
        <Fields f={f} set={(k, v) => setF((x) => ({ ...x, [k]: v }))} errors={errors} shared />
        {error && <Alert tone="error">{error}</Alert>}
        <div className="flex flex-wrap items-center gap-3">
          <button type="submit" className={btnPrimary} disabled={busy || waiting.length === 0 || chosen.some((c) => c.state === "preparing")}>
            <ImagePlus className="h-4 w-4" aria-hidden="true" />
            {busy ? `Uploading ${Math.min(uploading + 1, chosen.length)} of ${chosen.length}…` : waiting.length > 1 ? `Add ${waiting.length} photos to the Gallery` : "Add to the Gallery"}
          </button>
          {busy && <span className="text-sm text-gray-600">{done} of {chosen.length} added</span>}
        </div>
      </form>
    </Card>
  );
}

/** A chosen photo's small preview (an object URL, released when it leaves the list). */
function Thumb({ file }: { file: File }) {
  const url = useMemo(() => URL.createObjectURL(file), [file]);
  useEffect(() => () => URL.revokeObjectURL(url), [url]);
  // eslint-disable-next-line @next/next/no-img-element -- a local preview of a chosen file
  return <img src={url} alt="" className="h-14 w-20 flex-none rounded-md bg-gray-100 object-cover" />;
}

function PhotoCard({ p, onDone }: { p: GalleryPhoto; onDone: (text: string) => void }) {
  const qc = useQueryClient();
  const [editing, setEditing] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [positioning, setPositioning] = useState(false);
  const [f, setF] = useState<GalleryForm>({ title: p.title, year: String(p.year), place: p.place ?? "", caption: p.caption ?? "", sortOrder: String(p.sortOrder ?? 0), category: p.category ?? "OTHER" });
  const [errors, setErrors] = useState<GalleryFormErrors>({});
  const [error, setError] = useState<string | null>(null);
  const save = useMutation({ mutationFn: () => galleryApi.update(p.id, asInput(f)), onSuccess: () => qc.invalidateQueries({ queryKey: KEY }) });
  const remove = useMutation({ mutationFn: () => galleryApi.remove(p.id), onSuccess: () => qc.invalidateQueries({ queryKey: KEY }) });
  return (
    <li className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
      {positioning ? (
        <Positioner p={p} onDone={(text) => { setPositioning(false); if (text) onDone(text); }} />
      ) : (
        // eslint-disable-next-line @next/next/no-img-element -- a public photo served by the backend through the /api proxy
        <img src={p.url} alt={p.title} loading="lazy" style={{ objectPosition: focusPosition(p) }} className="aspect-[4/3] w-full bg-gray-100 object-cover" />
      )}
      {editing ? (
        <form className="space-y-3 p-4" onSubmit={async (e) => {
          e.preventDefault(); setError(null);
          const found = galleryFormProblems(f); setErrors(found);
          if (Object.keys(found).length) return;
          try { await save.mutateAsync(); setEditing(false); onDone(`"${f.title.trim()}" was saved.`); } catch (err) { setError(errorMessage(err)); }
        }}>
          <Fields f={f} set={(k, v) => setF((x) => ({ ...x, [k]: v }))} errors={errors} />
          {error && <Alert tone="error">{error}</Alert>}
          <div className="flex flex-wrap gap-2">
            <button type="submit" className={btnPrimary} disabled={save.isPending}>Save</button>
            <button type="button" className={btnSecondary} onClick={() => setEditing(false)}>Cancel</button>
          </div>
        </form>
      ) : (
        <div className="p-4">
          <p className="font-bold text-gray-900">{p.title}</p>
          <p className="text-sm text-gray-600">{[categoryLabel(p.category), String(p.year), p.place].filter(Boolean).join(" · ")}{` · order ${p.sortOrder ?? 0}`}</p>
          {p.caption && <p className="mt-1 line-clamp-2 text-sm text-gray-700">{p.caption}</p>}
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" className={btnSecondary} onClick={() => setEditing(true)}><Pencil className="h-4 w-4" aria-hidden="true" /> Edit</button>
            <button type="button" className={btnSecondary} onClick={() => setPositioning(true)} disabled={positioning} data-testid="gallery-position"><Move className="h-4 w-4" aria-hidden="true" /> Position</button>
            <button type="button" className={`${btnSecondary} !text-red-700`} onClick={() => setRemoving(true)}><Trash2 className="h-4 w-4" aria-hidden="true" /> Remove</button>
          </div>
        </div>
      )}
      {removing && (
        <ConfirmDialog title="Remove this photo?" body={`"${p.title}" will no longer be on the Gallery.`} confirmLabel="Remove" tone="danger"
          onClose={() => setRemoving(false)} onConfirm={async () => { await remove.mutateAsync(); onDone(`"${p.title}" was removed from the Gallery.`); }} />
      )}
    </li>
  );
}

/**
 * Position a photo in its card frame (owner 2027-01-02: "position the pictures to make them look good"): drag the photo
 * inside the frame (or use the arrow keys) until it looks right, then Save. The frame is the card's, so the public
 * Gallery shows exactly this; the viewer still shows the whole photo.
 */
function Positioner({ p, onDone }: { p: GalleryPhoto; onDone: (text: string | null) => void }) {
  const qc = useQueryClient();
  const frame = useRef<HTMLDivElement>(null);
  const natural = useRef({ w: 0, h: 0 });
  const drag = useRef<{ x: number; y: number; fx: number; fy: number } | null>(null);
  const [focus, setFocus] = useState({ x: p.focusX ?? GALLERY_FOCUS_DEFAULT.x, y: p.focusY ?? GALLERY_FOCUS_DEFAULT.y });
  const [error, setError] = useState<string | null>(null);
  const save = useMutation({ mutationFn: () => galleryApi.update(p.id, { focusX: focus.x, focusY: focus.y }), onSuccess: () => qc.invalidateQueries({ queryKey: KEY }) });
  const overflow = () => coverOverflow(natural.current.w, natural.current.h, frame.current?.clientWidth ?? 0, frame.current?.clientHeight ?? 0);
  const move = (dx: number, dy: number, from = focus) => {
    const o = overflow();
    setFocus({ x: dragFocus(from.x, dx, o.x), y: dragFocus(from.y, dy, o.y) });
  };
  return (
    <div>
      <div ref={frame} className="relative aspect-[4/3] w-full cursor-grab touch-none select-none overflow-hidden bg-gray-100 outline-none focus-visible:ring-2 focus-visible:ring-brand active:cursor-grabbing"
        tabIndex={0} role="application" aria-label={`Position ${p.title}: drag the photo, or use the arrow keys`} data-testid="gallery-positioner"
        onPointerDown={(e) => { (e.target as HTMLElement).setPointerCapture?.(e.pointerId); drag.current = { x: e.clientX, y: e.clientY, fx: focus.x, fy: focus.y }; }}
        onPointerMove={(e) => { const d = drag.current; if (d) move(e.clientX - d.x, e.clientY - d.y, { x: d.fx, y: d.fy }); }}
        onPointerUp={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }}
        onKeyDown={(e) => {
          const step = e.shiftKey ? 10 : 2;
          const k = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
          if (!k) return;
          e.preventDefault();
          // The arrow moves the frame's centre (what you see moves the other way, as when dragging).
          setFocus((f) => ({ x: Math.min(100, Math.max(0, f.x + k[0] * step)), y: Math.min(100, Math.max(0, f.y + k[1] * step)) }));
        }}>
        {/* eslint-disable-next-line @next/next/no-img-element -- a public photo served by the backend through the /api proxy */}
        <img src={p.url} alt="" draggable={false} onLoad={(e) => { natural.current = { w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight }; }}
          style={{ objectPosition: `${focus.x}% ${focus.y}%` }} className="pointer-events-none h-full w-full object-cover" />
        <span className="pointer-events-none absolute inset-x-0 top-2 mx-auto w-fit rounded-full bg-brand-950/75 px-3 py-1 text-xs font-semibold text-white">
          <Move className="mr-1 inline h-3.5 w-3.5 align-[-2px]" aria-hidden="true" />Drag the photo to frame it
        </span>
      </div>
      <div className="space-y-2 p-4">
        <p className="text-xs text-gray-600">This is how the card looks on the Gallery. Opening the photo always shows all of it.</p>
        {error && <Alert tone="error">{error}</Alert>}
        <div className="flex flex-wrap gap-2">
          <button type="button" className={btnPrimary} disabled={save.isPending} data-testid="gallery-position-save"
            onClick={async () => { setError(null); try { await save.mutateAsync(); onDone(`"${p.title}" is framed as you set it.`); } catch (err) { setError(errorMessage(err)); } }}>
            {save.isPending ? "Saving…" : "Save position"}
          </button>
          <button type="button" className={btnSecondary} onClick={() => setFocus({ ...GALLERY_FOCUS_DEFAULT })}><RotateCcw className="h-4 w-4" aria-hidden="true" /> Reset</button>
          <button type="button" className={btnSecondary} onClick={() => onDone(null)}>Cancel</button>
        </div>
      </div>
    </div>
  );
}
