'use client';

/**
 * One newsletter (owner 2026-12-10, Super Administrators): a form per section on the left, the newsletter as it will
 * look on the right (computer or phone width), updated a moment after each change. Save draft (or Ctrl+S) saves the
 * whole newsletter; leaving with unsaved changes asks first. Photos are resized, and tinted in ROF blue unless the
 * box is unticked, in the browser before they are uploaded.
 */
import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowDown, ArrowLeft, ArrowUp, ChevronDown, ChevronRight, ImagePlus, Monitor, Plus, Save, Smartphone, Trash2 } from "lucide-react";
import { useSession } from "@/lib/auth/session";
import { errorMessage, isApiError } from "@/lib/api/errors";
import {
  BUILT_IN_IMAGES, SECTION_ORDER, SECTION_SPECS, moved, newSection, newslettersApi, placeholderCount, preparePhoto, previewFileIds, sectionSummary,
  type Field, type ImageRef, type Newsletter, type NewsletterContent, type Section, type SectionType,
} from "@/lib/admin/newsletters";
import { PageFrame } from "@/app/components/ui/PageFrame";
import { Alert, ErrorState, LoadingBlock, Spinner } from "@/app/components/ui/feedback";
import { ConfirmDialog, btnPrimary, btnSecondary } from "@/app/admin/components/adminUi";
import PreviewFrame from "./PreviewFrame";

const input = "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand-200";
const iconBtn = "inline-flex h-8 w-8 items-center justify-center rounded-md border border-gray-300 bg-white text-gray-700 hover:bg-gray-50 disabled:opacity-40";
type Rec = Record<string, unknown>;

export default function NewsletterEditor({ id }: { id: string }) {
  const { role } = useSession();
  const q = useQuery({ queryKey: ["admin", "newsletters", id], queryFn: () => newslettersApi.get(id), enabled: role === "SUPER_ADMIN", refetchOnWindowFocus: false });
  if (role && role !== "SUPER_ADMIN") {
    return <PageFrame title="Newsletter"><Alert tone="info">Only a Super Administrator writes newsletters.</Alert></PageFrame>;
  }
  if (q.isPending) return <PageFrame title="Newsletter"><LoadingBlock label="Opening the newsletter…" /></PageFrame>;
  if (q.isError) return <PageFrame title="Newsletter"><ErrorState error={q.error} title="Couldn't open the newsletter" onRetry={() => q.refetch()} /></PageFrame>;
  return <Editor key={q.data.id} initial={q.data} reload={async () => (await q.refetch()).data} />;
}

// ── Photos of this newsletter, fetched with the sign-in ─────────────────────────────────────────────────────────────

function useFileUrls(newsletterId: string, ids: readonly string[]) {
  const [urls, setUrls] = useState<ReadonlyMap<string, string>>(new Map());
  const asked = useRef(new Set<string>());
  const all = useRef(new Map<string, string>());
  const key = [...new Set(ids)].sort().join(",");
  useEffect(() => {
    for (const fid of key ? key.split(",") : []) {
      if (asked.current.has(fid)) continue;
      asked.current.add(fid);
      newslettersApi.image(newsletterId, fid)
        .then(({ blob }) => { all.current.set(fid, URL.createObjectURL(blob)); setUrls(new Map(all.current)); })
        .catch(() => asked.current.delete(fid));
    }
  }, [key, newsletterId]);
  useEffect(() => () => { for (const u of all.current.values()) URL.revokeObjectURL(u); }, []);
  return urls;
}

/** Every uploaded photo the sections use (for the thumbnails). */
function usedFiles(c: NewsletterContent): string[] {
  const ids: string[] = [];
  const add = (r: unknown) => { const ref = r as ImageRef; if (ref?.kind === "file") ids.push(ref.id); };
  for (const s of c.sections as unknown as Rec[]) {
    add(s.image);
    if (Array.isArray(s.items)) (s.items as Rec[]).forEach((i) => add(i.image));
  }
  return ids;
}

// ── The editor ──────────────────────────────────────────────────────────────────────────────────────────────────────

function Editor({ initial, reload }: { initial: Newsletter; reload: () => Promise<Newsletter | undefined> }) {
  const qc = useQueryClient();
  const [saved, setSaved] = useState({ title: initial.title, content: initial.content, updatedAt: initial.updatedAt });
  const [title, setTitle] = useState(initial.title);
  const [content, setContent] = useState<NewsletterContent>(initial.content);
  const [open, setOpen] = useState<string | null>(initial.content.sections[0]?.id ?? null);
  const [device, setDevice] = useState<"computer" | "phone">("computer");
  const [notice, setNotice] = useState<string | null>(null);
  const [removing, setRemoving] = useState<Section | null>(null);
  const dirty = title !== saved.title || JSON.stringify(content) !== JSON.stringify(saved.content);

  // The preview follows the form a moment after each change.
  const [debounced, setDebounced] = useState(content);
  useEffect(() => { const t = window.setTimeout(() => setDebounced(content), 600); return () => window.clearTimeout(t); }, [content]);
  const preview = useQuery({
    queryKey: ["admin", "newsletters", initial.id, "preview", JSON.stringify(debounced)],
    queryFn: () => newslettersApi.preview(initial.id, debounced),
    placeholderData: keepPreviousData,
    staleTime: Infinity,
    retry: false,
  });
  const fileUrls = useFileUrls(initial.id, [...usedFiles(content), ...previewFileIds(preview.data?.html ?? "")]);

  const save = useMutation({
    mutationFn: () => newslettersApi.save(initial.id, { title: title.trim() || saved.title, content, expectedUpdatedAt: saved.updatedAt }),
    onSuccess: (n) => {
      setSaved({ title: n.title, content: n.content, updatedAt: n.updatedAt });
      setTitle(n.title);
      setContent(n.content);
      qc.setQueryData(["admin", "newsletters", n.id], n);
      void qc.invalidateQueries({ queryKey: ["admin", "newsletters"], exact: true });
      setNotice(`Draft saved at ${new Date(n.updatedAt).toLocaleTimeString()}.`);
    },
  });
  const doSave = useCallback(() => { if (!save.isPending) { setNotice(null); save.mutate(); } }, [save]);
  const stale = isApiError(save.error) && save.error.code === "NEWSLETTER_CHANGED";

  // Ctrl+S / ⌘S saves; leaving with unsaved changes asks first.
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") { e.preventDefault(); if (dirty) doSave(); } };
    const leave = (e: BeforeUnloadEvent) => { if (dirty) e.preventDefault(); };
    window.addEventListener("keydown", key);
    window.addEventListener("beforeunload", leave);
    return () => { window.removeEventListener("keydown", key); window.removeEventListener("beforeunload", leave); };
  }, [dirty, doSave]);

  const setField = (k: keyof NewsletterContent, v: string) => setContent((c) => ({ ...c, [k]: v }));
  const setSection = (sid: string, patch: Rec) =>
    setContent((c) => ({ ...c, sections: c.sections.map((s) => (s.id === sid ? ({ ...s, ...patch } as Section) : s)) }));
  const moveSection = (i: number, by: -1 | 1) => setContent((c) => ({ ...c, sections: moved(c.sections, i, by) }));
  const addSection = (type: SectionType) => {
    const s = newSection(type, new Set(content.sections.map((x) => x.id)));
    setContent((c) => ({ ...c, sections: [...c.sections, s] }));
    setOpen(s.id);
  };
  const todo = placeholderCount(content);

  return (
    <PageFrame
      title={saved.title}
      description={<Link href="/admin/newsletters" className="inline-flex items-center gap-1 text-brand hover:underline"><ArrowLeft className="h-4 w-4" aria-hidden="true" /> All newsletters</Link>}
      actions={
        <>
          {todo > 0 && <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-800" title="Texts in [square brackets], highlighted in yellow in the preview">{todo} to fill in</span>}
          <span className="text-xs text-gray-600" aria-live="polite">{save.isPending ? "Saving…" : dirty ? "Unsaved changes" : "All changes saved"}</span>
          <button type="button" className={btnPrimary} onClick={doSave} disabled={!dirty || save.isPending}>
            {save.isPending ? <Spinner className="h-4 w-4" /> : <Save className="h-4 w-4" aria-hidden="true" />} Save draft
          </button>
        </>
      }
    >
      {notice && !dirty && <div className="mb-4"><Alert tone="success">{notice}</Alert></div>}
      {save.isError && (
        <div className="mb-4">
          <Alert tone="error">
            {errorMessage(save.error, "Couldn't save the newsletter.")}
            {stale && (
              <button type="button" className="ml-2 font-semibold underline" onClick={async () => {
                const n = await reload();
                if (n) { setSaved({ title: n.title, content: n.content, updatedAt: n.updatedAt }); setTitle(n.title); setContent(n.content); save.reset(); }
              }}>Load the latest version (your changes here are dropped)</button>
            )}
          </Alert>
        </div>
      )}

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        {/* ── The form ── */}
        <div className="space-y-4">
          <section className="rounded-xl border border-gray-200 bg-white p-4">
            <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-gray-600">Newsletter</h2>
            <div className="grid gap-3">
              <TextInput label="Name (only you see it)" value={title} onChange={setTitle} max={120} />
              <TextInput label="E-mail subject" value={content.subject} onChange={(v) => setField("subject", v)} max={200} />
              <TextInput label="Preview line (shown next to the subject in the inbox)" value={content.preheader} onChange={(v) => setField("preheader", v)} max={200} />
              <TextInput label="Label at the top right" value={content.issueLabel} onChange={(v) => setField("issueLabel", v)} max={80} hint="e.g. Newsletter · December 2026" />
            </div>
          </section>

          {content.sections.map((s, i) => {
            const spec = SECTION_SPECS[s.type];
            const expanded = open === s.id;
            return (
              <section key={s.id} className={`rounded-xl border bg-white ${expanded ? "border-brand shadow-sm" : "border-gray-200"}`}>
                <div className="flex items-center gap-2 p-3">
                  <button type="button" className="flex min-w-0 flex-1 items-center gap-2 text-left" onClick={() => setOpen(expanded ? null : s.id)} aria-expanded={expanded}>
                    {expanded ? <ChevronDown className="h-4 w-4 shrink-0" aria-hidden="true" /> : <ChevronRight className="h-4 w-4 shrink-0" aria-hidden="true" />}
                    <span className="shrink-0 rounded bg-brand-50 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-brand">{spec.label}</span>
                    <span className="truncate text-sm font-medium text-gray-900">{sectionSummary(s)}</span>
                  </button>
                  <button type="button" className={iconBtn} onClick={() => moveSection(i, -1)} disabled={i === 0} aria-label="Move up"><ArrowUp className="h-4 w-4" /></button>
                  <button type="button" className={iconBtn} onClick={() => moveSection(i, 1)} disabled={i === content.sections.length - 1} aria-label="Move down"><ArrowDown className="h-4 w-4" /></button>
                  <button type="button" className={iconBtn} onClick={() => setRemoving(s)} aria-label="Remove section"><Trash2 className="h-4 w-4" /></button>
                </div>
                {expanded && (
                  <div className="space-y-3 border-t border-gray-100 p-4">
                    <p className="text-xs text-gray-600">{spec.description}</p>
                    {spec.fields.map((f) => (
                      <FieldInput key={f.key} field={f} value={(s as unknown as Rec)[f.key]} onChange={(v) => setSection(s.id, { [f.key]: v })}
                        newsletterId={initial.id} fileUrls={fileUrls} square={false} />
                    ))}
                    {spec.items && (
                      <ItemsEditor section={s} newsletterId={initial.id} fileUrls={fileUrls} onChange={(items) => setSection(s.id, { items })} />
                    )}
                  </div>
                )}
              </section>
            );
          })}

          <AddSection onAdd={addSection} disabled={content.sections.length >= 30} />
          <p className="text-xs text-gray-600">Tips: write <code>**text**</code> for <strong>bold</strong>; a blank line starts a new paragraph; anything in [square brackets] is highlighted in yellow in the preview until you replace it.</p>
        </div>

        {/* ── The preview ── */}
        <div className="xl:sticky xl:top-4 xl:self-start">
          <div className="overflow-hidden rounded-xl border border-gray-300 bg-white">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-200 bg-gray-50 px-3 py-2">
              <p className="min-w-0 truncate text-sm text-gray-900"><span className="font-semibold">Subject: </span>{content.subject || "—"}</p>
              <div className="flex items-center gap-2">
                {(preview.isFetching || content !== debounced) && <span className="inline-flex items-center gap-1 text-xs text-gray-600"><Spinner className="h-3.5 w-3.5" /> Updating…</span>}
                <div className="inline-flex rounded-lg border border-gray-300 p-0.5" role="group" aria-label="Preview width">
                  {([["computer", Monitor, "Computer"], ["phone", Smartphone, "Phone"]] as const).map(([d, Icon, label]) => (
                    <button key={d} type="button" onClick={() => setDevice(d)} aria-pressed={device === d}
                      className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium ${device === d ? "bg-brand text-white" : "text-gray-700 hover:bg-gray-100"}`}>
                      <Icon className="h-3.5 w-3.5" aria-hidden="true" /> {label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
            <div className="max-h-[calc(100vh-9rem)] overflow-auto bg-[#E6EEF7]">
              {preview.isError ? (
                <div className="p-3"><Alert tone="error">{errorMessage(preview.error, "Couldn't show the preview.")}</Alert></div>
              ) : preview.data ? (
                <PreviewFrame html={preview.data.html} files={fileUrls} width={device === "phone" ? 390 : 700} />
              ) : (
                <LoadingBlock label="Preparing the preview…" />
              )}
            </div>
          </div>
          <p className="mt-2 text-xs text-gray-600">Drafts are not sent. Yellow marks texts still to fill in (they are not highlighted in the e-mail itself).</p>
        </div>
      </div>

      {removing && (
        <ConfirmDialog
          title="Remove this section?"
          body={<p>“{sectionSummary(removing)}” ({SECTION_SPECS[removing.type].label}) leaves the newsletter when you save. Until then you can close the page without saving to keep it.</p>}
          confirmLabel="Remove"
          tone="danger"
          onClose={() => setRemoving(null)}
          onConfirm={async () => { setContent((c) => ({ ...c, sections: c.sections.filter((x) => x.id !== removing.id) })); setRemoving(null); }}
        />
      )}
    </PageFrame>
  );
}

// ── Inputs ──────────────────────────────────────────────────────────────────────────────────────────────────────────

function TextInput({ label, value, onChange, max, hint, multiline }: { label: string; value: string; onChange: (v: string) => void; max: number; hint?: string; multiline?: boolean }) {
  const fid = useId();
  return (
    <div>
      <label htmlFor={fid} className="block text-sm font-medium text-gray-800">{label}</label>
      {multiline ? (
        <textarea id={fid} className={`${input} mt-1 min-h-24`} rows={Math.min(10, Math.max(3, value.split("\n").length + 1))} value={value} maxLength={max} onChange={(e) => onChange(e.target.value)} />
      ) : (
        <input id={fid} className={`${input} mt-1`} value={value} maxLength={max} onChange={(e) => onChange(e.target.value)} />
      )}
      {hint && <p className="mt-1 text-xs text-gray-600">{hint}</p>}
    </div>
  );
}

function FieldInput({ field, value, onChange, newsletterId, fileUrls, square }: {
  field: Field; value: unknown; onChange: (v: unknown) => void; newsletterId: string; fileUrls: ReadonlyMap<string, string>; square: boolean;
}) {
  const fid = useId();
  switch (field.kind) {
    case "image":
      return <ImageInput label={field.label} value={(value ?? null) as ImageRef} onChange={onChange} newsletterId={newsletterId} fileUrls={fileUrls} square={square} logo={!!field.logo} />;
    case "select":
      return (
        <div>
          <label htmlFor={fid} className="block text-sm font-medium text-gray-800">{field.label}</label>
          <select id={fid} className={`${input} mt-1`} value={String(value ?? "")} onChange={(e) => onChange(e.target.value)}>
            {field.options!.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        </div>
      );
    case "number":
      return (
        <div>
          <label htmlFor={fid} className="block text-sm font-medium text-gray-800">{field.label}</label>
          <input id={fid} type="number" min={0} className={`${input} mt-1`} value={Number(value ?? 0)} onChange={(e) => onChange(Math.max(0, Number(e.target.value) || 0))} />
        </div>
      );
    case "url":
      return <TextInput label={field.label} value={String(value ?? "")} onChange={onChange} max={500} hint={field.hint ?? "Starts with https:// (or mailto: for an e-mail address)."} />;
    case "textarea":
      return <TextInput label={field.label} value={String(value ?? "")} onChange={onChange} max={4000} hint={field.hint} multiline />;
    default:
      return <TextInput label={field.label} value={String(value ?? "")} onChange={onChange} max={field.key === "value" ? 40 : field.key === "badge" ? 40 : 200} hint={field.hint} />;
  }
}

function ImageInput({ label, value, onChange, newsletterId, fileUrls, square, logo }: {
  label: string; value: ImageRef; onChange: (v: ImageRef) => void; newsletterId: string; fileUrls: ReadonlyMap<string, string>; square: boolean; logo: boolean;
}) {
  const fid = useId();
  const fileInput = useRef<HTMLInputElement>(null);
  const [tint, setTint] = useState(true);
  const upload = useMutation({
    mutationFn: async (file: File) => newslettersApi.uploadImage(newsletterId, await preparePhoto(file, { tint: tint && !logo, square, logo })),
    onSuccess: (r) => onChange({ kind: "file", id: r.id }),
  });
  const src = value?.kind === "builtin" ? `/newsletter/${value.key}.jpg` : value?.kind === "file" ? fileUrls.get(value.id) : undefined;
  return (
    <div>
      <p className="block text-sm font-medium text-gray-800">{label}</p>
      <div className="mt-1 flex flex-wrap items-start gap-3">
        <div className={`flex shrink-0 items-center justify-center overflow-hidden border border-gray-300 bg-gray-100 ${square ? "h-20 w-20 rounded-full" : "h-20 w-32 rounded-lg"}`}>
          {/* eslint-disable-next-line @next/next/no-img-element -- a blob: or local photo */}
          {src ? <img src={src} alt="" className={`h-full w-full ${logo ? "bg-white object-contain p-1" : "object-cover"}`} /> : <span className="text-[11px] text-gray-500">{value ? "Loading…" : logo ? "No logo" : "No photo"}</span>}
        </div>
        <div className="min-w-0 flex-1 space-y-2">
          <label htmlFor={fid} className="sr-only">ROF photo</label>
          {!logo && <select id={fid} className={input} value={value?.kind === "builtin" ? value.key : value?.kind === "file" ? "__file" : ""}
            onChange={(e) => {
              const v = e.target.value;
              if (v === "") onChange(null);
              else if (v !== "__file") onChange({ kind: "builtin", key: v as (typeof BUILT_IN_IMAGES)[number]["key"] });
            }}>
            <option value="">No photo</option>
            {value?.kind === "file" && <option value="__file">Uploaded photo</option>}
            {BUILT_IN_IMAGES.map((b) => <option key={b.key} value={b.key}>ROF photo: {b.label}</option>)}
          </select>}
          <div className="flex flex-wrap items-center gap-3">
            <button type="button" className={btnSecondary} onClick={() => fileInput.current?.click()} disabled={upload.isPending}>
              {upload.isPending ? <Spinner className="h-4 w-4" /> : <ImagePlus className="h-4 w-4" aria-hidden="true" />} {upload.isPending ? "Uploading…" : logo ? "Upload the logo" : "Upload a photo"}
            </button>
            {logo ? (
              value && <button type="button" className="text-xs font-medium text-red-700 hover:underline" onClick={() => onChange(null)}>Remove the logo</button>
            ) : (
              <label className="inline-flex items-center gap-1.5 text-xs text-gray-700">
                <input type="checkbox" checked={tint} onChange={(e) => setTint(e.target.checked)} /> Tint in ROF blue
              </label>
            )}
          </div>
          {logo && <p className="text-xs text-gray-600">Kept in its own colours; a PNG with a transparent background works best.</p>}
          <input ref={fileInput} type="file" accept="image/jpeg,image/png,image/webp" className="hidden"
            onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) upload.mutate(f); }} />
          {upload.isError && <p className="text-xs text-red-700">{errorMessage(upload.error, "Couldn't upload the photo.")}</p>}
        </div>
      </div>
    </div>
  );
}

function ItemsEditor({ section, newsletterId, fileUrls, onChange }: {
  section: Section; newsletterId: string; fileUrls: ReadonlyMap<string, string>; onChange: (items: Rec[]) => void;
}) {
  const spec = SECTION_SPECS[section.type].items!;
  const items = ((section as unknown as Rec).items ?? []) as Rec[];
  const set = (i: number, patch: Rec) => onChange(items.map((it, j) => (j === i ? { ...it, ...patch } : it)));
  return (
    <div className="space-y-3">
      <p className="text-sm font-semibold text-gray-800">{spec.label}</p>
      {items.map((it, i) => (
        <div key={i} className="rounded-lg border border-gray-200 bg-gray-50 p-3">
          <div className="mb-2 flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-gray-600">{i + 1}</span>
            <div className="flex gap-1">
              <button type="button" className={iconBtn} onClick={() => onChange(moved(items, i, -1))} disabled={i === 0} aria-label="Move up"><ArrowUp className="h-4 w-4" /></button>
              <button type="button" className={iconBtn} onClick={() => onChange(moved(items, i, 1))} disabled={i === items.length - 1} aria-label="Move down"><ArrowDown className="h-4 w-4" /></button>
              <button type="button" className={iconBtn} onClick={() => onChange(items.filter((_, j) => j !== i))} aria-label="Remove"><Trash2 className="h-4 w-4" /></button>
            </div>
          </div>
          <div className="grid gap-3">
            {spec.fields.map((f) => (
              <FieldInput key={f.key} field={f} value={it[f.key]} onChange={(v) => set(i, { [f.key]: v })}
                newsletterId={newsletterId} fileUrls={fileUrls} square={section.type === "people"} />
            ))}
          </div>
        </div>
      ))}
      <button type="button" className={btnSecondary} onClick={() => onChange([...items, spec.blank()])} disabled={items.length >= spec.max}>
        <Plus className="h-4 w-4" aria-hidden="true" /> {spec.add}
      </button>
    </div>
  );
}

function AddSection({ onAdd, disabled }: { onAdd: (t: SectionType) => void; disabled: boolean }) {
  const fid = useId();
  const [type, setType] = useState<SectionType>("text");
  const options = useMemo(() => SECTION_ORDER.map((t) => ({ t, ...SECTION_SPECS[t] })), []);
  return (
    <div className="flex flex-wrap items-end gap-2 rounded-xl border border-dashed border-gray-300 bg-white p-4">
      <div className="min-w-0 flex-1">
        <label htmlFor={fid} className="block text-sm font-medium text-gray-800">Add a section</label>
        <select id={fid} className={`${input} mt-1`} value={type} onChange={(e) => setType(e.target.value as SectionType)}>
          {options.map((o) => <option key={o.t} value={o.t}>{o.label}: {o.description}</option>)}
        </select>
      </div>
      <button type="button" className={btnPrimary} onClick={() => onAdd(type)} disabled={disabled}><Plus className="h-4 w-4" aria-hidden="true" /> Add</button>
    </div>
  );
}
