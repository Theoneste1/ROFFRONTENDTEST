"use client";

/**
 * Competition resources in the administrators' and coaches' portals: with competitions.resources.manage, the manager
 * (every status: create, edit, replace files, publish / unpublish / archive / restore, versions); with only
 * competitions.resources.view, the published library (category tabs in ?category=).
 */
import { LIST_PAGE_SIZE } from "@/lib/list-page-size";
import { useState, type ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import { Plus } from "lucide-react";
import { useSession } from "@/lib/auth/session";
import type { CompetitionCategory, CompetitionResource, CompetitionResourceStatus, EditionRef, FileInfo } from "@/lib/api/competitions";
import { competitionResourcesAdminApi } from "@/lib/api/competitions";
import { errorMessage } from "@/lib/api/errors";
import {
  CATEGORIES, CATEGORY_LABEL, RESOURCES_MANAGE, RESOURCES_VIEW, RESOURCE_LANGUAGES, RESOURCE_LANGUAGE_LABEL, RESOURCE_STATUS_LABEL, RESOURCE_TYPES, RESOURCE_TYPE_LABEL, SUBJECTS, SUBJECT_LABEL,
  categoryFromSlug, formatDateTime, slugOf,
} from "@/lib/competitions/rules";
import { RESOURCE_FILE_RULES, emptyResourceDraft, resourceFormData, validateResource, withEdition, type ResourceDraft, type ResourceField } from "@/lib/competitions/resources";
import { useAdminResource, useAdminResources, useCreateResource, useEditions, useResourceAction, useResourceFile, useUpdateResource } from "@/lib/queries/competitions";
import { AdminPage, Badge, ConfirmDialog, Modal, Notice, SearchInput, SelectFilter, TableCard, TableMessage, btnDanger, btnPrimary, btnSecondary, td, th } from "@/app/admin/components/adminUi";
import { Alert, ErrorState, LoadingBlock, Spinner } from "@/app/components/ui/feedback";
import FileButton from "@/app/components/ui/FileButton";
import FilePicker from "@/app/components/ui/FilePicker";
import Pagination from "@/app/components/ui/Pagination";
import CompetitionsGate from "./CompetitionsGate";
import CompetitionResourceLibrary from "./CompetitionResourceLibrary";

const LIMIT = LIST_PAGE_SIZE;
const STATUS_BADGE: Record<CompetitionResourceStatus, string> = { DRAFT: "bg-slate-100 text-slate-700", PUBLISHED: "bg-emerald-50 text-emerald-700", ARCHIVED: "bg-gray-100 text-gray-600" };
const currentYear = () => new Date().getFullYear();

export default function ResourcesStaffPage({ portal }: { portal: "/admin" | "/mentor" }) {
  return (
    <CompetitionsGate anyOf={[RESOURCES_VIEW, RESOURCES_MANAGE]} title="Competition resources">
      <Choose portal={portal} />
    </CompetitionsGate>
  );
}

function Choose({ portal }: { portal: "/admin" | "/mentor" }) {
  const { can } = useSession();
  const category = categoryFromSlug(useSearchParams().get("category"));
  if (can(RESOURCES_MANAGE)) return <Manager initialCategory={category} />;
  return <CompetitionResourceLibrary category={category ?? "PRIMARY"} hrefFor={(c) => `${portal}/competitions/resources?category=${slugOf(c)}`} />;
}

const opt = (all: string) => [{ value: "", label: all }];

function Manager({ initialCategory }: { initialCategory: CompetitionCategory | null }) {
  const [category, setCategory] = useState<string>(initialCategory ?? "");
  const [subject, setSubject] = useState("");
  const [type, setType] = useState("");
  const [year, setYear] = useState("");
  const [status, setStatus] = useState("");
  const [editionId, setEditionId] = useState("");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [creating, setCreating] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const editions = useEditions(true);
  const list = useAdminResources({ category: category as CompetitionCategory | "", subject, type, academicYear: year, status, editionId, q, page, limit: LIMIT }, true);
  const set = (fn: (v: string) => void) => (v: string) => {
    fn(v);
    setPage(1);
  };
  const years = Array.from({ length: currentYear() + 2 - 2015 }, (_, i) => currentYear() + 1 - i);

  return (
    <AdminPage
      title="Competition resources"
      description="Model questions, past papers and other resources for each category. Students and teachers see published resources only."
      actions={
        <button type="button" className={btnPrimary} onClick={() => setCreating(true)}>
          <Plus className="h-4 w-4" aria-hidden="true" /> New resource
        </button>
      }
    >
      {notice && <Notice onClose={() => setNotice(null)}>{notice}</Notice>}
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <SearchInput value={q} onChange={set(setQ)} placeholder="Search titles" label="Search resources" />
        <SelectFilter label="Category" value={category} onChange={set(setCategory)} options={[...opt("All"), ...CATEGORIES.map((c) => ({ value: c, label: CATEGORY_LABEL[c] }))]} />
        <SelectFilter label="Subject" value={subject} onChange={set(setSubject)} options={[...opt("All"), ...SUBJECTS.map((s) => ({ value: s, label: SUBJECT_LABEL[s] }))]} />
        <SelectFilter label="Type" value={type} onChange={set(setType)} options={[...opt("All"), ...RESOURCE_TYPES.map((t) => ({ value: t, label: RESOURCE_TYPE_LABEL[t] }))]} />
        <SelectFilter label="Year" value={year} onChange={set(setYear)} options={[...opt("All"), ...years.map((y) => ({ value: String(y), label: String(y) }))]} />
        {editions.data && editions.data.length > 0 && (
          <SelectFilter label="Edition" value={editionId} onChange={set(setEditionId)} options={[...opt("All"), ...editions.data.map((e) => ({ value: e.id, label: e.name }))]} />
        )}
        <SelectFilter label="Status" value={status} onChange={set(setStatus)} options={[...opt("All"), ...(["DRAFT", "PUBLISHED", "ARCHIVED"] as const).map((s) => ({ value: s, label: RESOURCE_STATUS_LABEL[s] }))]} />
      </div>
      {list.isError ? (
        <ErrorState error={list.error} title="Couldn't load the resources" onRetry={() => void list.refetch()} />
      ) : (
        <TableCard footer={<Pagination page={page} totalPages={list.data?.meta.totalPages ?? 1} total={list.data?.meta.total} pageSize={LIMIT} onPage={setPage} disabled={list.isFetching} />}>
          <thead>
            <tr>
              <th className={th}>Title</th>
              <th className={th}>Category</th>
              <th className={th}>Subject</th>
              <th className={th}>Type</th>
              <th className={th}>Language</th>
              <th className={th}>Year</th>
              <th className={th}>Marking guide</th>
              <th className={th}>Status</th>
              <th className={th}>Updated</th>
              <th className={th}><span className="sr-only">Actions</span></th>
            </tr>
          </thead>
          <tbody>
            {list.isPending ? (
              <TableMessage colSpan={9}>Loading…</TableMessage>
            ) : list.data.data.length === 0 ? (
              <TableMessage colSpan={9}>No resource matches these filters.</TableMessage>
            ) : (
              list.data.data.map((r) => (
                <tr key={r.id} className="border-b border-gray-200 hover:bg-gray-50">
                  <td className={td}>
                    <div className="font-medium">{r.title}</div>
                    {r.edition && <div className="text-xs text-gray-600">{r.edition.name}</div>}
                  </td>
                  <td className={`${td} whitespace-nowrap`}>{CATEGORY_LABEL[r.category] ?? r.category}</td>
                  <td className={td}>{SUBJECT_LABEL[r.subject] ?? r.subject}</td>
                  <td className={td}>{RESOURCE_TYPE_LABEL[r.type] ?? r.type}</td>
                  <td className={td}>{RESOURCE_LANGUAGE_LABEL[r.language ?? "ENGLISH"]}</td>
                  <td className={td}>{r.academicYear}</td>
                  <td className={td}>{r.markingGuide ? "Yes" : "No"}</td>
                  <td className={td}><Badge className={STATUS_BADGE[r.status] ?? "bg-gray-100"}>{RESOURCE_STATUS_LABEL[r.status] ?? r.status}</Badge></td>
                  <td className={`${td} whitespace-nowrap text-xs`}>{formatDateTime(r.updatedAt)}</td>
                  <td className={td}>
                    <button type="button" className={btnSecondary} onClick={() => setOpenId(r.id)}>Open</button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </TableCard>
      )}
      {creating && (
        <CreateDialog
          editions={editions.data ?? []}
          initialCategory={initialCategory}
          onClose={() => setCreating(false)}
          onCreated={(r) => {
            setNotice(`${r.title} was saved as ${RESOURCE_STATUS_LABEL[r.status]?.toLowerCase() ?? r.status}.`);
            setOpenId(r.id);
          }}
        />
      )}
      {openId && <ResourceDialog id={openId} editions={editions.data ?? []} onClose={() => setOpenId(null)} onNotice={setNotice} />}
    </AdminPage>
  );
}

// ─── Metadata fields (create and edit) ──────────────────────────────────────

const input = "mt-1 w-full min-h-10 rounded-lg border bg-white px-3 py-2 text-sm text-gray-800 focus:outline-none focus:ring-2 focus:ring-brand/20";

function MetadataFields({ d, setD, errors, editions }: { d: ResourceDraft; setD: (d: ResourceDraft) => void; errors: Partial<Record<ResourceField, string>>; editions: EditionRef[] }) {
  const cls = (k: ResourceField) => `${input} ${errors[k] ? "border-red-400" : "border-gray-300"}`;
  const err = (k: ResourceField) => errors[k] && <span className="mt-1 block text-[11px] text-red-600">{errors[k]}</span>;
  const label = "block text-xs font-semibold text-gray-600";
  const select = (k: "category" | "subject" | "type", options: { value: string; label: string }[], text: string) => (
    <label className={label}>
      {text} <span className="text-red-500">*</span>
      <select className={cls(k)} value={d[k]} onChange={(e) => setD({ ...d, [k]: e.target.value })} aria-invalid={!!errors[k] || undefined}>
        <option value="">Choose</option>
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
      {err(k)}
    </label>
  );
  const locked = !!d.editionId;
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <label className={`${label} sm:col-span-2`}>
        Title <span className="text-red-500">*</span>
        <input className={cls("title")} value={d.title} onChange={(e) => setD({ ...d, title: e.target.value })} maxLength={150} aria-invalid={!!errors.title || undefined} />
        {err("title")}
      </label>
      <label className={`${label} sm:col-span-2`}>
        Description <span className="font-normal text-gray-500">(optional)</span>
        <textarea className={cls("description")} rows={3} value={d.description} onChange={(e) => setD({ ...d, description: e.target.value })} maxLength={2100} />
        {err("description")}
      </label>
      {select("category", CATEGORIES.map((c) => ({ value: c, label: CATEGORY_LABEL[c] })), "Category")}
      {select("subject", SUBJECTS.map((s) => ({ value: s, label: SUBJECT_LABEL[s] })), "Subject")}
      {select("type", RESOURCE_TYPES.map((t) => ({ value: t, label: RESOURCE_TYPE_LABEL[t] })), "Type")}
      <label className={label}>
        Language <span className="text-red-500">*</span>
        <select className={`${input} border-gray-300`} value={d.language} onChange={(e) => setD({ ...d, language: e.target.value as ResourceDraft["language"] })} data-testid="resource-language-input">
          {RESOURCE_LANGUAGES.map((l) => <option key={l} value={l}>{RESOURCE_LANGUAGE_LABEL[l]}</option>)}
        </select>
      </label>
      {editions.length > 0 && (
        <label className={label}>
          Competition edition <span className="font-normal text-gray-500">(optional)</span>
          <select className={`${input} border-gray-300`} value={d.editionId} onChange={(e) => setD(withEdition(d, editions.find((x) => x.id === e.target.value)))}>
            <option value="">None</option>
            {editions.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
          </select>
        </label>
      )}
      <label className={label}>
        Academic year <span className="text-red-500">*</span>
        <input className={cls("academicYear")} inputMode="numeric" value={d.academicYear} onChange={(e) => setD({ ...d, academicYear: e.target.value })} maxLength={4} disabled={locked} aria-invalid={!!errors.academicYear || undefined} />
        {locked ? <span className="mt-1 block text-[11px] text-gray-500">Set by the edition.</span> : err("academicYear")}
      </label>
    </div>
  );
}

function yearError(e: unknown): Partial<Record<ResourceField, string>> {
  const code = (e as { code?: string })?.code;
  return code === "YEAR_EDITION_MISMATCH" ? { academicYear: errorMessage(e) } : {};
}

function CreateDialog({ editions, initialCategory, onClose, onCreated }: { editions: EditionRef[]; initialCategory: CompetitionCategory | null; onClose: () => void; onCreated: (r: CompetitionResource) => void }) {
  const [d, setD] = useState<ResourceDraft>(() => ({ ...emptyResourceDraft(currentYear()), category: initialCategory ?? "" }));
  const [paper, setPaper] = useState<File[]>([]);
  const [guide, setGuide] = useState<File[]>([]);
  const [shown, setShown] = useState(false);
  const [server, setServer] = useState<Partial<Record<ResourceField, string>>>({});
  const [error, setError] = useState<string | null>(null);
  const create = useCreateResource();
  const problems = validateResource(d, currentYear(), { needsQuestionPaper: true, hasQuestionPaper: paper.length > 0 });
  const errors = { ...(shown ? problems : {}), ...server };

  async function save() {
    setShown(true);
    setError(null);
    setServer({});
    if (Object.keys(problems).length) return;
    try {
      const r = await create.mutateAsync(resourceFormData(d, paper[0], guide[0] ?? null));
      onCreated(r);
      onClose();
    } catch (e) {
      setServer(yearError(e));
      setError(errorMessage(e));
    }
  }

  return (
    <Modal title="New competition resource" onClose={create.isPending ? () => undefined : onClose} wide>
      <div className="space-y-5">
        <MetadataFields d={d} setD={setD} errors={errors} editions={editions} />
        <FileField title="Question paper" required files={paper} onChange={setPaper} error={errors.questionPaper} disabled={create.isPending} />
        <FileField title="Marking guide" files={guide} onChange={setGuide} disabled={create.isPending} />
        <fieldset>
          <legend className="text-xs font-semibold text-gray-600">Save as</legend>
          <div className="mt-2 flex flex-wrap gap-4 text-sm">
            {(["DRAFT", "PUBLISHED"] as const).map((s) => (
              <label key={s} className="inline-flex min-h-10 items-center gap-2">
                <input type="radio" name="resource-status" checked={d.status === s} onChange={() => setD({ ...d, status: s })} />
                {s === "DRAFT" ? "Draft (preview before publishing)" : "Published (students and teachers see it at once)"}
              </label>
            ))}
          </div>
        </fieldset>
        {error && <Alert tone="error">{error}</Alert>}
        <div className="flex justify-end gap-3">
          <button type="button" className={btnSecondary} onClick={onClose} disabled={create.isPending}>Cancel</button>
          <button type="button" className={btnPrimary} onClick={() => void save()} disabled={create.isPending}>
            {create.isPending && <Spinner className="h-3.5 w-3.5 !text-white" />} {create.isPending ? "Uploading…" : "Save resource"}
          </button>
        </div>
      </div>
    </Modal>
  );
}

function FileField({ title, required, files, onChange, error, disabled }: { title: string; required?: boolean; files: File[]; onChange: (f: File[]) => void; error?: string; disabled?: boolean }) {
  return (
    <div>
      <p className="mb-2 text-xs font-semibold text-gray-600">
        {title} {required ? <span className="text-red-500">*</span> : <span className="font-normal text-gray-500">(optional)</span>}
      </p>
      <FilePicker files={files} onChange={onChange} rules={RESOURCE_FILE_RULES} title={`Drop the ${title.toLowerCase()} here, or click to browse`} disabled={disabled} />
      {error && <p className="mt-1 text-[11px] text-red-600">{error}</p>}
    </div>
  );
}

// ─── One resource: preview, edit, files, status, versions ───────────────────

const fileRef = (f: FileInfo, id: string) => ({ id, originalName: f.name, mimeType: f.mimeType, size: f.size });

function ResourceDialog({ id, editions, onClose, onNotice }: { id: string; editions: EditionRef[]; onClose: () => void; onNotice: (s: string) => void }) {
  const q = useAdminResource(id);
  const [editing, setEditing] = useState(false);
  const [confirm, setConfirm] = useState<null | "publish" | "unpublish" | "archive" | "restore" | "removeGuide">(null);
  const [error, setError] = useState<string | null>(null);
  const action = useResourceAction(id);
  const files = useResourceFile(id);

  async function replace(kind: "questionPaper" | "markingGuide", file: File | undefined) {
    if (!file) return;
    setError(null);
    try {
      await files.mutateAsync({ kind, file });
      onNotice(kind === "questionPaper" ? "Question paper replaced (the previous file is kept in the history)." : "Marking guide saved.");
    } catch (e) {
      setError(errorMessage(e));
    }
  }

  let content: ReactNode;
  if (q.isPending) content = <LoadingBlock />;
  else if (q.isError) content = <ErrorState error={q.error} onRetry={() => void q.refetch()} />;
  else {
    const r = q.data;
    content = editing ? (
      <EditForm resource={r} editions={editions} onDone={() => { setEditing(false); onNotice("Details saved."); }} onCancel={() => setEditing(false)} />
    ) : (
      <div className="space-y-5">
        <div className="flex flex-wrap items-center gap-2">
          <Badge className={STATUS_BADGE[r.status] ?? "bg-gray-100"}>{RESOURCE_STATUS_LABEL[r.status] ?? r.status}</Badge>
          <span className="text-xs text-gray-600">
            {CATEGORY_LABEL[r.category]} · {SUBJECT_LABEL[r.subject]} · {RESOURCE_TYPE_LABEL[r.type]} · {RESOURCE_LANGUAGE_LABEL[r.language ?? "ENGLISH"]} · {r.academicYear}
            {r.edition ? ` · ${r.edition.name}` : ""}
          </span>
        </div>
        {r.description ? <p className="whitespace-pre-line text-sm text-gray-800">{r.description}</p> : <p className="text-sm text-gray-500">No description.</p>}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <p className="mb-2 text-xs font-semibold text-gray-600">Question paper</p>
            {r.questionPaper ? <FileButton file={fileRef(r.questionPaper, `${r.id}-qp`)} fetchFile={() => competitionResourcesAdminApi.questionPaper(r.id)} /> : <p className="text-sm text-red-600">Missing — add one before publishing.</p>}
            <ReplaceButton label={r.questionPaper ? "Replace question paper" : "Add question paper"} busy={files.isPending} onFile={(f) => void replace("questionPaper", f)} />
          </div>
          <div>
            <p className="mb-2 text-xs font-semibold text-gray-600">Marking guide</p>
            {r.markingGuide ? <FileButton file={fileRef(r.markingGuide, `${r.id}-mg`)} fetchFile={() => competitionResourcesAdminApi.markingGuide(r.id)} /> : <p className="text-sm text-gray-600">No marking guide.</p>}
            <div className="flex flex-wrap gap-2">
              <ReplaceButton label={r.markingGuide ? "Replace marking guide" : "Add marking guide"} busy={files.isPending} onFile={(f) => void replace("markingGuide", f)} />
              {r.markingGuide && (
                <button type="button" className={`${btnSecondary} mt-2`} onClick={() => setConfirm("removeGuide")} disabled={files.isPending}>Remove</button>
              )}
            </div>
          </div>
        </div>
        <p className="text-xs text-gray-600">
          Created {formatDateTime(r.createdAt)}{r.createdBy ? ` by ${r.createdBy.name}` : ""} · updated {formatDateTime(r.updatedAt)}{r.updatedBy ? ` by ${r.updatedBy.name}` : ""}
          {r.publishedAt ? ` · published ${formatDateTime(r.publishedAt)}` : ""}
        </p>
        {r.versions && r.versions.length > 0 && (
          <div>
            <p className="mb-2 text-xs font-semibold text-gray-600">Earlier files</p>
            <ul className="space-y-1 text-xs text-gray-700">
              {r.versions.map((v, i) => (
                <li key={v.id ?? i}>
                  {v.kind === "QUESTION_PAPER" ? "Question paper" : "Marking guide"}: {v.file?.name ?? v.name ?? "file"} — replaced {formatDateTime(v.replacedAt)}{v.replacedBy ? ` by ${v.replacedBy.name}` : ""}
                </li>
              ))}
            </ul>
          </div>
        )}
        {error && <Alert tone="error">{error}</Alert>}
        <div className="flex flex-wrap justify-end gap-2 border-t border-gray-200 pt-4">
          <button type="button" className={btnSecondary} onClick={() => setEditing(true)}>Edit details</button>
          {r.status === "DRAFT" && <button type="button" className={btnPrimary} onClick={() => setConfirm("publish")} disabled={!r.questionPaper}>Publish</button>}
          {r.status === "PUBLISHED" && <button type="button" className={btnSecondary} onClick={() => setConfirm("unpublish")}>Unpublish</button>}
          {r.status !== "ARCHIVED" && <button type="button" className={btnDanger} onClick={() => setConfirm("archive")}>Archive</button>}
          {r.status === "ARCHIVED" && <button type="button" className={btnSecondary} onClick={() => setConfirm("restore")}>Restore as draft</button>}
        </div>
      </div>
    );
  }

  const CONFIRM = {
    publish: { title: "Publish this resource?", body: "Students, teachers and coaches will see it and can download its files.", label: "Publish", tone: "primary" as const, done: "Published." },
    unpublish: { title: "Unpublish this resource?", body: "It goes back to draft: students and teachers no longer see it.", label: "Unpublish", tone: "primary" as const, done: "Unpublished (now a draft)." },
    archive: { title: "Archive this resource?", body: "It is hidden from everyone but kept; you can restore it later.", label: "Archive", tone: "danger" as const, done: "Archived." },
    restore: { title: "Restore this resource?", body: "It comes back as a draft; publish it again when ready.", label: "Restore", tone: "primary" as const, done: "Restored as a draft." },
    removeGuide: { title: "Remove the marking guide?", body: "The card will say “No marking guide”. The file is kept in the history.", label: "Remove", tone: "danger" as const, done: "Marking guide removed." },
  };
  const c = confirm ? CONFIRM[confirm] : null;
  return (
    <>
      <Modal title={q.data?.title ?? "Resource"} onClose={onClose} wide>
        {content}
      </Modal>
      {confirm && c && (
        <ConfirmDialog
          title={c.title}
          body={c.body}
          confirmLabel={c.label}
          tone={c.tone}
          onConfirm={async () => {
            if (confirm === "removeGuide") await files.mutateAsync({ kind: "markingGuide", file: null });
            else await action.mutateAsync(confirm);
            onNotice(c.done);
          }}
          onClose={() => setConfirm(null)}
        />
      )}
    </>
  );
}

function ReplaceButton({ label, busy, onFile }: { label: string; busy: boolean; onFile: (f: File | undefined) => void }) {
  return (
    <label className={`${btnSecondary} mt-2 cursor-pointer ${busy ? "pointer-events-none opacity-50" : ""}`}>
      {busy && <Spinner className="h-3.5 w-3.5" />}
      {label}
      <input
        type="file"
        accept={RESOURCE_FILE_RULES.accept}
        className="sr-only"
        disabled={busy}
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (f && f.size > RESOURCE_FILE_RULES.maxFileBytes) return alertTooLarge();
          onFile(f);
        }}
      />
    </label>
  );
}

function alertTooLarge() {
  window.alert("This file is larger than 25 MB.");
}

function EditForm({ resource: r, editions, onDone, onCancel }: { resource: CompetitionResource; editions: EditionRef[]; onDone: () => void; onCancel: () => void }) {
  const [d, setD] = useState<ResourceDraft>({
    title: r.title, description: r.description ?? "", category: r.category, subject: r.subject, type: r.type,
    language: r.language ?? "ENGLISH", academicYear: String(r.academicYear), editionId: r.edition?.id ?? "", status: r.status === "PUBLISHED" ? "PUBLISHED" : "DRAFT",
  });
  const [shown, setShown] = useState(false);
  const [server, setServer] = useState<Partial<Record<ResourceField, string>>>({});
  const [error, setError] = useState<string | null>(null);
  const update = useUpdateResource(r.id);
  const problems = validateResource(d, currentYear(), { needsQuestionPaper: false, hasQuestionPaper: true });
  async function save() {
    setShown(true);
    setError(null);
    setServer({});
    if (Object.keys(problems).length) return;
    try {
      await update.mutateAsync({
        title: d.title.trim(), description: d.description.trim(), category: d.category as CompetitionCategory, subject: d.subject as CompetitionResource["subject"],
        type: d.type as CompetitionResource["type"], language: d.language, academicYear: Number(d.academicYear), editionId: d.editionId || null,
      });
      onDone();
    } catch (e) {
      setServer(yearError(e));
      setError(errorMessage(e));
    }
  }
  return (
    <div className="space-y-4">
      <MetadataFields d={d} setD={setD} errors={{ ...(shown ? problems : {}), ...server }} editions={editions} />
      {error && <Alert tone="error">{error}</Alert>}
      <div className="flex justify-end gap-3">
        <button type="button" className={btnSecondary} onClick={onCancel} disabled={update.isPending}>Cancel</button>
        <button type="button" className={btnPrimary} onClick={() => void save()} disabled={update.isPending}>
          {update.isPending && <Spinner className="h-3.5 w-3.5 !text-white" />} Save details
        </button>
      </div>
    </div>
  );
}
