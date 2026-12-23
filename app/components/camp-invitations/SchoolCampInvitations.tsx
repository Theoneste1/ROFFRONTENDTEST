"use client";

/**
 * The school representatives' camp page (owner 2026-12-11, §6) — Teachers of the school: their school's selected
 * students, each student's camp and subject, the official letters (view or download), the attendance confirmations and
 * expected arrivals, who has not answered, and a reminder to those students. Read only: a school never changes an
 * assignment, a letter or an answer, and never sees another school's students (the backend checks it).
 */
import { useMemo, useState } from "react";
import { Bell, Download, Eye } from "lucide-react";
import { saveFile, type DownloadedFile } from "@/lib/api/client";
import { errorMessage } from "@/lib/api/errors";
import { campInvitationsApi, type SchoolInvitation } from "@/lib/api/camp-invitations";
import { hasFeature } from "@/lib/api/capabilities";
import { arrivalOf } from "@/lib/camp-invitations/rules";
import { formatDateTime } from "@/lib/format";
import { useBackendCapabilities } from "@/lib/queries/capabilities";
import { useSchoolCampInvitations, useSchoolCampRemind, useSharedCampInvitations } from "@/lib/queries/camp-invitations";
import { SharedCampList } from "@/app/components/camp-invitations/SharedCampInvitations";
import PdfPages from "@/app/components/ui/PdfPages";
import Pagination from "@/app/components/ui/Pagination";
import { usePagedRows } from "@/app/components/ui/usePagedRows";
import { PageFrame, FilterPills } from "@/app/components/ui/PageFrame";
import { Alert, EmptyState, ErrorState, LoadingBlock } from "@/app/components/ui/feedback";

type Show = "all" | "pending" | "attending" | "declined";
const th = "px-3 py-2.5 text-left text-xs font-semibold uppercase tracking-wide text-slate-600";
const td = "px-3 py-3 align-top text-sm text-slate-800";
const btn = "inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60";

function answerOf(i: SchoolInvitation): { text: string; cls: string } {
  if (i.answer?.response === "ATTENDING") return { text: "Will attend", cls: "bg-emerald-50 text-emerald-800" };
  if (i.answer?.response === "DECLINED") return { text: "Will not attend", cls: "bg-amber-50 text-amber-800" };
  return { text: "No answer yet", cls: "bg-slate-100 text-slate-700" };
}

export default function SchoolCampInvitations() {
  const { detection } = useBackendCapabilities();
  const supported = hasFeature(detection, "campManagement");
  const data = useSchoolCampInvitations(supported);
  const remind = useSchoolCampRemind();
  // Students an administrator shared with this teacher in a notice (owner 2026-12-11), below their school's.
  const shared = useSharedCampInvitations(supported);
  const hasShared = (shared.data?.invitations.length ?? 0) > 0;
  const [campId, setCampId] = useState<string>("");
  const [show, setShow] = useState<Show>("all");
  const [letter, setLetter] = useState<{ name: string; file: DownloadedFile } | null>(null);
  const [msg, setMsg] = useState<{ tone: "success" | "error" | "info"; text: string } | null>(null);

  const camps = data.data?.camps ?? [];
  const current = camps.find((c) => c.id === campId) ?? null;
  const rows = useMemo(() => (data.data?.invitations ?? []).filter((i) => (!campId || i.camp.id === campId) && (
    show === "all" || (show === "pending" && !i.answer) || (show === "attending" && i.answer?.response === "ATTENDING") || (show === "declined" && i.answer?.response === "DECLINED")
  )), [data.data, campId, show]);
  const { pageRows, pager } = usePagedRows(rows, `${campId}|${show}`);
  const all = (data.data?.invitations ?? []).filter((i) => !campId || i.camp.id === campId);
  const count = (f: (i: SchoolInvitation) => boolean) => all.filter(f).length;

  async function open(i: SchoolInvitation, download: boolean) {
    try {
      const file = await campInvitationsApi.schoolLetter(i.id);
      if (download) saveFile(file); else setLetter({ name: i.studentName, file });
    } catch (e) { setMsg({ tone: "error", text: errorMessage(e) }); }
  }

  return (
    <PageFrame title="Camp invitations" description="Your school's students selected for the Rwanda Olympiad camps: their letters, their camp and whether they have confirmed their attendance and arrival.">
      {!detection ? <LoadingBlock /> : !supported ? <EmptyState title="Not available yet" /> : data.isPending ? <LoadingBlock /> : data.isError ? (
        <ErrorState error={data.error} title="Couldn't load your school's camp invitations" onRetry={() => data.refetch()} />
      ) : !data.data.schools.length ? (hasShared ? null :
        <EmptyState title="No school assigned to you" description="This page shows the camp invitations of the schools you represent." />
      ) : !data.data.invitations.length ? (hasShared ? null :
        <EmptyState title="No student selected yet" description={`When students of ${data.data.schools.map((s) => s.name).join(", ")} are selected for a camp, they appear here.`} />
      ) : (
        <div className="space-y-4">
          {msg && <Alert tone={msg.tone}>{msg.text}</Alert>}
          <div className="flex flex-wrap items-end gap-3">
            {camps.length > 1 && (
              <label className="text-sm font-semibold text-slate-700">Camp
                <select className="mt-1 block rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm" value={campId} onChange={(e) => setCampId(e.target.value)}>
                  <option value="">All camps</option>
                  {camps.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </label>
            )}
            <FilterPills label="Show" value={show} onChange={setShow} options={[
              { value: "all", label: "All", count: all.length },
              { value: "pending", label: "No answer yet", count: count((i) => !i.answer) },
              { value: "attending", label: "Will attend", count: count((i) => i.answer?.response === "ATTENDING") },
              { value: "declined", label: "Will not attend", count: count((i) => i.answer?.response === "DECLINED") },
            ]} />
            <span className="flex-1" />
            {(current ? [current] : camps).filter((c) => c.open).map((c) => (
              <button key={c.id} type="button" className={btn} disabled={remind.isPending || !all.some((i) => i.camp.id === c.id && !i.answer)} onClick={async () => {
                setMsg(null);
                try {
                  const r = await remind.mutateAsync(c.id);
                  setMsg({ tone: r.reminded ? "success" : "info", text: r.reminded ? `${r.reminded} student${r.reminded === 1 ? "" : "s"} of ${c.name} reminded by e-mail.` : "No student to remind (each student is reminded at most once a day)." });
                } catch (e) { setMsg({ tone: "error", text: errorMessage(e) }); }
              }}><Bell className="h-3.5 w-3.5" aria-hidden="true" /> Remind students who have not answered{camps.length > 1 ? ` (${c.name})` : ""}</button>
            ))}
          </div>
          <div className="overflow-x-auto rounded-2xl bg-white shadow-sm ring-1 ring-slate-200">
            <table className="min-w-full divide-y divide-slate-100" data-testid="school-camp-invitations">
              <thead className="bg-slate-50">
                <tr><th className={th}>Student</th><th className={th}>Camp</th><th className={th}>Answer</th><th className={th}>Expected arrival</th><th className={th}><span className="sr-only">Letter</span></th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.length === 0 ? <tr><td className={td} colSpan={5}>No student here.</td></tr> : pageRows.map((i) => {
                  const a = answerOf(i);
                  return (
                    <tr key={i.id}>
                      <td className={td}><div className="font-semibold text-slate-900">{i.studentName}</div><div className="text-xs text-slate-500">{i.schoolName}{i.referenceNumber ? ` · ${i.referenceNumber}` : ""}</div></td>
                      <td className={td}>{i.camp.name}<div className="text-xs text-slate-500">{i.subject} · confirm by {i.deadlineText}</div></td>
                      <td className={td}>
                        <span className={`inline-block rounded-full px-2.5 py-1 text-xs font-semibold ${a.cls}`}>{a.text}</span>
                        {i.answer?.respondedAt && <div className="mt-1 text-xs text-slate-500">{formatDateTime(i.answer.respondedAt)}</div>}
                        {i.answer?.declineReason && <div className="mt-1 text-xs text-slate-600">“{i.answer.declineReason}”</div>}
                        {i.parentalForm && (i.parentalForm.uploaded ? (
                          <div className="mt-1 text-xs text-emerald-700">Parental form received{" · "}
                            <button type="button" className="font-semibold text-brand hover:underline" onClick={async () => {
                              setMsg(null);
                              try { saveFile(await campInvitationsApi.schoolParentalForm(i.id)); } catch (e) { setMsg({ tone: "error", text: errorMessage(e) }); }
                            }}>Open</button>
                          </div>
                        ) : <div className="mt-1 text-xs text-amber-700">Parental form not uploaded yet</div>)}
                      </td>
                      <td className={td}>{i.answer?.response === "ATTENDING" ? arrivalOf(i.answer) : "—"}</td>
                      <td className={`${td} whitespace-nowrap text-right`}>
                        <div className="flex justify-end gap-2">
                          <button type="button" className={btn} onClick={() => open(i, false)}><Eye className="h-3.5 w-3.5" aria-hidden="true" /> Letter</button>
                          <button type="button" className={btn} onClick={() => open(i, true)} aria-label={`Download ${i.studentName}'s letter`}><Download className="h-3.5 w-3.5" aria-hidden="true" /></button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <Pagination {...pager} />
          {letter && (
            <section className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200" aria-label={`Letter of ${letter.name}`}>
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-bold text-slate-900">Letter of {letter.name}</h2>
                <div className="flex gap-2">
                  <button type="button" className={btn} onClick={() => saveFile(letter.file)}><Download className="h-3.5 w-3.5" aria-hidden="true" /> Download PDF</button>
                  <button type="button" className={btn} onClick={() => setLetter(null)}>Close</button>
                </div>
              </div>
              <div className="mt-3 max-h-[80vh] overflow-auto rounded-xl border border-slate-200 bg-slate-50 p-2"><PdfPages blob={letter.file.blob} label={`Letter of ${letter.name}`} /></div>
            </section>
          )}
        </div>
      )}
      {supported && <div className="mt-6"><SharedCampList /></div>}
    </PageFrame>
  );
}
