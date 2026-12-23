'use client';

/**
 * Newsletters (owner 2026-12-10, Super Administrators): the drafts, newest change first. "New newsletter" starts one
 * from the 2026 year-end letter or an empty one and opens it in the editor. Nothing is sent from here.
 */
import Pagination from "@/app/components/ui/Pagination";
import { usePagedRows } from "@/app/components/ui/usePagedRows";
import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Newspaper, Plus, Trash2 } from "lucide-react";
import { useSession } from "@/lib/auth/session";
import { errorMessage } from "@/lib/api/errors";
import { newslettersApi, type NewsletterSummary, type TemplateKey } from "@/lib/admin/newsletters";
import { PageFrame } from "@/app/components/ui/PageFrame";
import { Alert, EmptyState, ErrorState, LoadingBlock } from "@/app/components/ui/feedback";
import { ConfirmDialog, Modal, Notice, TableCard, btnPrimary, btnSecondary, td, th } from "@/app/admin/components/adminUi";

const KEY = ["admin", "newsletters"] as const;
const input = "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand-200";

export default function NewslettersClient() {
  const { role } = useSession();
  const list = useQuery({ queryKey: KEY, queryFn: newslettersApi.list, enabled: role === "SUPER_ADMIN" });
  const [creating, setCreating] = useState(false);
  const [deleting, setDeleting] = useState<NewsletterSummary | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const qc = useQueryClient();
  const { pageRows, pager } = usePagedRows(list.data ?? []);

  const title = "Newsletters";
  const description = "Write newsletters section by section, with a live preview. They stay drafts: nothing is sent from here yet.";
  if (role && role !== "SUPER_ADMIN") {
    return <PageFrame title={title}><Alert tone="info">Only a Super Administrator writes newsletters.</Alert></PageFrame>;
  }
  return (
    <PageFrame
      title={title}
      description={description}
      actions={<button type="button" className={btnPrimary} onClick={() => setCreating(true)}><Plus className="h-4 w-4" aria-hidden="true" /> New newsletter</button>}
    >
      {notice && <div className="mb-4"><Notice onClose={() => setNotice(null)}>{notice}</Notice></div>}
      {list.isPending ? (
        <LoadingBlock label="Loading the newsletters…" />
      ) : list.isError ? (
        <ErrorState error={list.error} title="Couldn't load the newsletters" onRetry={() => list.refetch()} />
      ) : list.data.length === 0 ? (
        <EmptyState title="No newsletters yet" description="Click New newsletter to start one, for example from the 2026 year-end letter."
          action={<button type="button" className={btnPrimary} onClick={() => setCreating(true)}><Plus className="h-4 w-4" aria-hidden="true" /> New newsletter</button>} />
      ) : (
        <TableCard footer={<Pagination {...pager} />}>
          <thead>
            <tr>
              <th className={`${th} text-left`}>Newsletter</th>
              <th className={`${th} text-left`}>Subject</th>
              <th className={`${th} text-left`}>Sections</th>
              <th className={`${th} text-left`}>Last saved</th>
              <th className={`${th} text-right`}><span className="sr-only">Actions</span></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200">
            {pageRows.map((n) => (
              <tr key={n.id}>
                <td className={td}>
                  <Link href={`/admin/newsletters/${n.id}`} className="inline-flex items-center gap-2 font-medium text-brand hover:underline">
                    <Newspaper className="h-4 w-4 shrink-0" aria-hidden="true" /> {n.title}
                  </Link>
                  <span className="ml-2 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800">Draft</span>
                </td>
                <td className={`${td} max-w-xs truncate`}>{n.subject || "—"}</td>
                <td className={td}>{n.sections}</td>
                <td className={`${td} whitespace-nowrap`}>{new Date(n.updatedAt).toLocaleString()}</td>
                <td className={`${td} text-right`}>
                  <div className="flex justify-end gap-2">
                    <Link href={`/admin/newsletters/${n.id}`} className={btnSecondary}>Open</Link>
                    <button type="button" className={btnSecondary} onClick={() => setDeleting(n)} aria-label={`Delete ${n.title}`}>
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </TableCard>
      )}
      {creating && <CreateDialog onClose={() => setCreating(false)} />}
      {deleting && (
        <ConfirmDialog
          title="Delete this newsletter?"
          body={<p>“{deleting.title}” and its photos will be deleted. This cannot be undone.</p>}
          confirmLabel="Delete"
          tone="danger"
          onClose={() => setDeleting(null)}
          onConfirm={async () => {
            await newslettersApi.remove(deleting.id);
            await qc.invalidateQueries({ queryKey: KEY });
            setNotice(`“${deleting.title}” was deleted.`);
            setDeleting(null);
          }}
        />
      )}
    </PageFrame>
  );
}

function CreateDialog({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const qc = useQueryClient();
  const [name, setName] = useState("Year in review 2026");
  const [template, setTemplate] = useState<TemplateKey>("year-2026");
  const create = useMutation({
    mutationFn: () => newslettersApi.create(name.trim(), template),
    onSuccess: async (n) => {
      qc.setQueryData(["admin", "newsletters", n.id], n);
      await qc.invalidateQueries({ queryKey: KEY });
      router.push(`/admin/newsletters/${n.id}`);
    },
  });
  const submit = (e: FormEvent) => { e.preventDefault(); if (name.trim()) create.mutate(); };
  return (
    <Modal title="New newsletter" onClose={create.isPending ? () => {} : onClose}>
      <form onSubmit={submit} className="space-y-4">
        <label className="block text-sm font-medium text-gray-800">
          Name (only you see it)
          <input className={`${input} mt-1`} value={name} maxLength={120} onChange={(e) => setName(e.target.value)} autoFocus required />
        </label>
        <fieldset>
          <legend className="text-sm font-medium text-gray-800">Start from</legend>
          <div className="mt-2 space-y-2">
            {([
              ["year-2026", "The 2026 year-end letter", "Competitions, the Pan-African Informatics Olympiad, PAMO, EAMO, EGMO, IMO, the camps, the selection tests, alumni and 2027 registration, with the figures known so far."],
              ["blank", "An empty newsletter", "An opening photo and a letter; add the sections you need."],
            ] as const).map(([value, label, hint]) => (
              <label key={value} className={`flex cursor-pointer gap-3 rounded-lg border p-3 ${template === value ? "border-brand bg-brand-50" : "border-gray-300"}`}>
                <input type="radio" name="template" value={value} checked={template === value} onChange={() => setTemplate(value)} className="mt-1" />
                <span><span className="block text-sm font-semibold text-gray-900">{label}</span><span className="block text-xs text-gray-600">{hint}</span></span>
              </label>
            ))}
          </div>
        </fieldset>
        {create.isError && <Alert tone="error">{errorMessage(create.error, "Couldn't create the newsletter.")}</Alert>}
        <div className="flex justify-end gap-2">
          <button type="button" className={btnSecondary} onClick={onClose} disabled={create.isPending}>Cancel</button>
          <button type="submit" className={btnPrimary} disabled={create.isPending || !name.trim()}>{create.isPending ? "Creating…" : "Create and open"}</button>
        </div>
      </form>
    </Modal>
  );
}
