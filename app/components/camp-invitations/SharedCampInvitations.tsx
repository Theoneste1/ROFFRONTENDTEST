"use client";

/**
 * What an administrator shared with me in a camp notice (owner 2026-12-11): Teachers, Coaches, Head Coaches, ROF Staff
 * and Administrators chosen as recipients see those students — school, Olympiad, camp and whether they have answered —
 * and their letters, until the notice is withdrawn. Read only; never parents' contacts (the backend decides what is
 * shown and refuses any other letter).
 */
import Pagination from "@/app/components/ui/Pagination";
import { usePagedRows } from "@/app/components/ui/usePagedRows";
import { useMemo, useState } from "react";
import { Download, Eye } from "lucide-react";
import { saveFile, type DownloadedFile } from "@/lib/api/client";
import { errorMessage } from "@/lib/api/errors";
import { campInvitationsApi, type SharedCampInvitation } from "@/lib/api/camp-invitations";
import { hasFeature } from "@/lib/api/capabilities";
import { RESPONSE_LABEL } from "@/lib/camp-invitations/rules";
import { formatDateTime } from "@/lib/format";
import { useBackendCapabilities } from "@/lib/queries/capabilities";
import { useSharedCampInvitations } from "@/lib/queries/camp-invitations";
import PdfPages from "@/app/components/ui/PdfPages";
import { PageFrame } from "@/app/components/ui/PageFrame";
import { Alert, EmptyState, ErrorState, LoadingBlock } from "@/app/components/ui/feedback";

const th = "px-3 py-2.5 text-left text-xs font-semibold uppercase tracking-wide text-slate-600";
const td = "px-3 py-3 align-top text-sm text-slate-800";
const btn = "inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60";
const ANSWER_CLS: Record<SharedCampInvitation["response"], string> = {
  PENDING: "bg-slate-100 text-slate-700", ATTENDING: "bg-emerald-50 text-emerald-800", DECLINED: "bg-amber-50 text-amber-800",
};

/** The shared students (nothing when none): a section of a page. */
export function SharedCampList({ heading = true }: { heading?: boolean }) {
  const { detection } = useBackendCapabilities();
  const data = useSharedCampInvitations(hasFeature(detection, "campManagement"));
  const [search, setSearch] = useState("");
  const [letter, setLetter] = useState<{ name: string; file: DownloadedFile } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (data.data?.invitations ?? []).filter((i) => !q || [i.studentName, i.schoolName, i.district, i.subject, i.campName].some((x) => x?.toLowerCase().includes(q)));
  }, [data.data, search]);
  const { pageRows, pager } = usePagedRows(rows, search.trim().toLowerCase());
  if (data.isPending) return heading ? null : <LoadingBlock />;
  if (data.isError) return <ErrorState error={data.error} title="Couldn't load the shared camp invitations" onRetry={() => data.refetch()} />;
  if (!data.data.invitations.length) return heading ? null : <EmptyState title="Nothing shared with you" description="When the Rwanda Olympiad Foundation shares camp invitations with you, the students and their letters appear here." />;

  async function open(i: SharedCampInvitation, download: boolean) {
    setError(null);
    try {
      const file = await campInvitationsApi.sharedLetter(i.id);
      if (download) saveFile(file); else setLetter({ name: i.studentName, file });
    } catch (e) { setError(errorMessage(e)); }
  }

  const latest = data.data.notices[0];
  return (
    <section className="space-y-3" aria-label="Shared with you" data-testid="shared-camp-invitations">
      {heading && <h2 className="text-lg font-bold text-slate-900">Shared with you</h2>}
      <p className="text-sm text-slate-600">
        The Rwanda Olympiad Foundation shared {rows.length === data.data.invitations.length ? data.data.invitations.length : `${rows.length} of ${data.data.invitations.length}`} invited student{data.data.invitations.length === 1 ? "" : "s"} with you
        {latest ? ` (latest on ${formatDateTime(latest.createdAt)})` : ""}.
      </p>
      {data.data.notices.filter((n) => n.message).slice(0, 1).map((n) => <Alert key={n.id} tone="info">{n.message}</Alert>)}
      {error && <Alert tone="error">{error}</Alert>}
      <label className="block max-w-sm text-sm font-semibold text-slate-700">Search
        <input className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Student, school, Olympiad or camp" />
      </label>
      <div className="overflow-x-auto rounded-2xl bg-white shadow-sm ring-1 ring-slate-200">
        <table className="min-w-full divide-y divide-slate-100">
          <thead className="bg-slate-50">
            <tr><th className={th}>Student</th><th className={th}>Olympiad and camp</th><th className={th}>Answer</th><th className={th}><span className="sr-only">Letter</span></th></tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.length === 0 ? <tr><td className={td} colSpan={4}>No student matches.</td></tr> : pageRows.map((i) => (
              <tr key={i.id}>
                <td className={td}><div className="font-semibold text-slate-900">{i.studentName}</div><div className="text-xs text-slate-500">{[i.schoolName, i.district].filter(Boolean).join(", ") || "—"}</div></td>
                <td className={td}>{i.subject}<div className="text-xs text-slate-500">{i.campName} · {i.campDates}</div></td>
                <td className={td}>
                  <span className={`inline-block rounded-full px-2.5 py-1 text-xs font-semibold ${ANSWER_CLS[i.response]}`}>{RESPONSE_LABEL[i.response]}</span>
                  {i.respondedAt && <div className="mt-1 text-xs text-slate-500">{formatDateTime(i.respondedAt)}</div>}
                </td>
                <td className={`${td} whitespace-nowrap text-right`}>
                  <div className="flex justify-end gap-2">
                    <button type="button" className={btn} onClick={() => open(i, false)}><Eye className="h-3.5 w-3.5" aria-hidden="true" /> Letter</button>
                    <button type="button" className={btn} onClick={() => open(i, true)} aria-label={`Download ${i.studentName}'s letter`}><Download className="h-3.5 w-3.5" aria-hidden="true" /></button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Pagination {...pager} />
      {letter && (
        <section className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200" aria-label={`Letter of ${letter.name}`}>
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-base font-bold text-slate-900">Letter of {letter.name}</h3>
            <div className="flex gap-2">
              <button type="button" className={btn} onClick={() => saveFile(letter.file)}><Download className="h-3.5 w-3.5" aria-hidden="true" /> Download PDF</button>
              <button type="button" className={btn} onClick={() => setLetter(null)}>Close</button>
            </div>
          </div>
          <div className="mt-3 max-h-[80vh] overflow-auto rounded-xl border border-slate-200 bg-slate-50 p-2"><PdfPages blob={letter.file.blob} label={`Letter of ${letter.name}`} /></div>
        </section>
      )}
    </section>
  );
}

/** The coach portal page (Coaches, Head Coaches, ROF Staff). */
export default function SharedCampInvitationsPage() {
  const { detection } = useBackendCapabilities();
  return (
    <PageFrame title="Shared camp invitations" description="Students invited to the Rwanda Olympiad camps that the foundation shared with you: their school, Olympiad, camp, answer and letter.">
      {!detection ? <LoadingBlock /> : !hasFeature(detection, "campManagement") ? <EmptyState title="Not available yet" /> : <SharedCampList heading={false} />}
    </PageFrame>
  );
}
