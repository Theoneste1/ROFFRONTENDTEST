"use client";

/**
 * Admin → Gallery (owner 2027-01-02: "admins upload them"): add a photo with its title, year, place and caption; change
 * its words, year or order; remove it. What is here is what the public Gallery page shows (settings.manage).
 */
import { useRef, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ExternalLink, ImagePlus, Pencil, Trash2 } from "lucide-react";
import { galleryApi, type GalleryPhoto } from "@/lib/api/gallery";
import { GALLERY_IMAGE_TYPES, galleryFormProblems, photoCount, type GalleryForm, type GalleryFormErrors } from "@/lib/gallery/rules";
import { errorMessage } from "@/lib/api/errors";
import { Alert, ErrorState, LoadingBlock } from "@/app/components/ui/feedback";
import { AdminPage, Card, ConfirmDialog, RequirePermission, btnPrimary, btnSecondary } from "../components/adminUi";

const KEY = ["admin-gallery"];
const field = "mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm font-normal focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20";
const label = "block text-sm font-semibold text-gray-700";
const blank = (): GalleryForm => ({ title: "", year: String(new Date().getFullYear()), place: "", caption: "", sortOrder: "" });
const asInput = (f: GalleryForm) => ({ title: f.title.trim(), year: Number(f.year), place: f.place.trim(), caption: f.caption.trim(), ...(f.sortOrder.trim() && { sortOrder: Number(f.sortOrder) }) });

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
          list.data.years.map((y) => (
            <section key={y.year} aria-labelledby={`year-${y.year}`}>
              <h2 id={`year-${y.year}`} className="mb-3 text-lg font-bold text-gray-900">{y.year} <span className="text-sm font-semibold text-gray-500">· {photoCount(y.photos.length)}</span></h2>
              <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {y.photos.map((p) => <PhotoCard key={`${p.id}:${p.title}:${p.year}:${p.sortOrder}`} p={p} onDone={(text) => setMsg({ tone: "success", text })} />)}
              </ul>
            </section>
          ))
        )}
      </div>
    </AdminPage>
  );
}

function Fields({ f, set, errors }: { f: GalleryForm; set: (k: keyof GalleryForm, v: string) => void; errors: GalleryFormErrors }) {
  const err = (k: keyof GalleryForm) => errors[k] && <span className="mt-1 block text-xs font-normal text-red-700">{errors[k]}</span>;
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <label className={`${label} sm:col-span-2`}>Title<input className={field} value={f.title} maxLength={120} onChange={(e) => set("title", e.target.value)} placeholder="e.g. December Camp 2026 full cohort" />{err("title")}</label>
      <label className={label}>Year<input className={field} inputMode="numeric" value={f.year} onChange={(e) => set("year", e.target.value)} />{err("year")}</label>
      <label className={label}>Place (optional)<input className={field} value={f.place} maxLength={120} onChange={(e) => set("place", e.target.value)} placeholder="e.g. Kigali" />{err("place")}</label>
      <label className={`${label} sm:col-span-2`}>Caption (optional)<textarea className={field} rows={2} value={f.caption} maxLength={500} onChange={(e) => set("caption", e.target.value)} placeholder="What is happening in the photo" />{err("caption")}</label>
      <label className={label}>Order in its year (optional)<input className={field} inputMode="numeric" value={f.sortOrder} onChange={(e) => set("sortOrder", e.target.value)} placeholder="0 first" />{err("sortOrder")}</label>
    </div>
  );
}

function AddPhoto({ onDone }: { onDone: (text: string) => void }) {
  const qc = useQueryClient();
  const [f, setF] = useState<GalleryForm>(blank);
  const [file, setFile] = useState<File | null>(null);
  const [errors, setErrors] = useState<GalleryFormErrors>({});
  const [error, setError] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const add = useMutation({ mutationFn: () => galleryApi.add(file!, asInput(f)), onSuccess: () => qc.invalidateQueries({ queryKey: KEY }) });
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const found = galleryFormProblems(f, file, true);
    setErrors(found);
    if (Object.keys(found).length) return;
    try {
      const p = await add.mutateAsync();
      onDone(`"${p.title}" was added to ${p.year} on the Gallery.`);
      setF(blank()); setFile(null); setErrors({});
      if (input.current) input.current.value = "";
    } catch (err) { setError(errorMessage(err)); }
  };
  return (
    <Card className="p-4 sm:p-6">
      <form onSubmit={submit} className="space-y-4" data-testid="gallery-add">
        <h2 className="text-base font-bold text-gray-900">Add a photo</h2>
        <label className={label}>Photo (JPEG, PNG or WebP, at most 10 MB)
          <input ref={input} type="file" accept={GALLERY_IMAGE_TYPES.join(",")} className={`${field} file:mr-3 file:rounded-md file:border-0 file:bg-brand-light file:px-3 file:py-1.5 file:font-semibold file:text-brand`}
            onChange={(e) => setFile(e.target.files?.[0] ?? null)} data-testid="gallery-file" />
          {errors.file && <span className="mt-1 block text-xs font-normal text-red-700">{errors.file}</span>}
        </label>
        <Fields f={f} set={(k, v) => setF((x) => ({ ...x, [k]: v }))} errors={errors} />
        {error && <Alert tone="error">{error}</Alert>}
        <button type="submit" className={btnPrimary} disabled={add.isPending}><ImagePlus className="h-4 w-4" aria-hidden="true" /> {add.isPending ? "Uploading…" : "Add to the Gallery"}</button>
      </form>
    </Card>
  );
}

function PhotoCard({ p, onDone }: { p: GalleryPhoto; onDone: (text: string) => void }) {
  const qc = useQueryClient();
  const [editing, setEditing] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [f, setF] = useState<GalleryForm>({ title: p.title, year: String(p.year), place: p.place ?? "", caption: p.caption ?? "", sortOrder: String(p.sortOrder ?? 0) });
  const [errors, setErrors] = useState<GalleryFormErrors>({});
  const [error, setError] = useState<string | null>(null);
  const save = useMutation({ mutationFn: () => galleryApi.update(p.id, asInput(f)), onSuccess: () => qc.invalidateQueries({ queryKey: KEY }) });
  const remove = useMutation({ mutationFn: () => galleryApi.remove(p.id), onSuccess: () => qc.invalidateQueries({ queryKey: KEY }) });
  return (
    <li className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
      {/* eslint-disable-next-line @next/next/no-img-element -- a public photo served by the backend through the /api proxy */}
      <img src={p.url} alt={p.title} loading="lazy" className="aspect-[4/3] w-full bg-gray-100 object-cover" />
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
          <p className="text-sm text-gray-600">{[String(p.year), p.place].filter(Boolean).join(" · ")}{` · order ${p.sortOrder ?? 0}`}</p>
          {p.caption && <p className="mt-1 line-clamp-2 text-sm text-gray-700">{p.caption}</p>}
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" className={btnSecondary} onClick={() => setEditing(true)}><Pencil className="h-4 w-4" aria-hidden="true" /> Edit</button>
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
