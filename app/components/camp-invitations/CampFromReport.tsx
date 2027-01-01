"use client";

/**
 * "Add students from a report" (owner 2027-01-01: "I want to invite the students by selecting their report"): choose a
 * saved report of students, see how many it lists today, add them to the camp as drafts (nothing is sent until the camp
 * is published under Review & publish).
 */
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { FileText, UserPlus } from "lucide-react";
import { customReportsApi } from "@/lib/reports/custom-reports";
import { useAssignFromReport } from "@/lib/queries/camp-invitations";
import { errorMessage } from "@/lib/api/errors";
import { Alert } from "@/app/components/ui/feedback";
import { btnPrimary } from "@/app/admin/components/adminUi";

/** Reports that list people (students among them). */
const PEOPLE_SOURCES = ["STUDENTS", "USERS"];

export function CampFromReport({ campId, campName, subjectId, canPublish }: { campId: string; campName: string; subjectId?: string; canPublish: boolean }) {
  const reports = useQuery({ queryKey: ["custom-reports", "list"], queryFn: () => customReportsApi.list() });
  const [reportId, setReportId] = useState("");
  const count = useQuery({ queryKey: ["custom-reports", "students", reportId], queryFn: () => customReportsApi.students(reportId), enabled: !!reportId });
  const add = useAssignFromReport();
  const [msg, setMsg] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const choices = (reports.data ?? []).filter((r) => PEOPLE_SOURCES.includes(r.source));
  const n = count.data?.students ?? 0;
  return (
    <section className="rounded-2xl border border-gray-100 bg-white p-4 shadow-sm sm:p-5" data-testid="camp-from-report">
      <div className="flex items-start gap-3">
        <span className="flex h-9 w-9 flex-none items-center justify-center rounded-full bg-brand-light text-brand"><FileText className="h-4 w-4" aria-hidden="true" /></span>
        <div className="min-w-0">
          <h2 className="text-base font-bold text-gray-900">Add students from a report</h2>
          <p className="mt-0.5 text-sm text-gray-600">Choose a saved Students report: everyone it lists today is added to this camp. You can still remove anyone before publishing.</p>
        </div>
      </div>
      <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-end">
        <label className="block flex-1 text-sm font-semibold text-gray-700">Report
          <select className="mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm font-normal focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
            value={reportId} onChange={(e) => { setReportId(e.target.value); setMsg(null); }} disabled={reports.isPending} data-testid="camp-report-choice">
            <option value="">{reports.isPending ? "Loading your reports…" : choices.length ? "Choose a report…" : "No Students report yet (create one in Reports)"}</option>
            {choices.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
          </select>
        </label>
        <button type="button" className={`${btnPrimary} justify-center`} disabled={!reportId || count.isPending || n === 0 || add.isPending} data-testid="camp-report-add"
          onClick={async () => {
            setMsg(null);
            try {
              const r = await add.mutateAsync({ reportId, campId, disciplineId: subjectId });
              const extra = [r.alreadyInCamp ? `${r.alreadyInCamp} already in this camp` : "", r.notStudents ? `${r.notStudents} not active students` : ""].filter(Boolean).join(", ");
              setMsg({ tone: "success", text: `${r.assigned} ${r.assigned === 1 ? "student" : "students"} from "${r.report.name}" added to the ${campName}${extra ? ` (${extra})` : ""}. ${canPublish ? "Nothing is sent until you publish under Review & publish." : "Nothing is sent: someone with sending access publishes the invitations."}` });
            } catch (e) { setMsg({ tone: "error", text: errorMessage(e) }); }
          }}>
          <UserPlus className="h-4 w-4" aria-hidden="true" />
          {reportId && !count.isPending ? `Add ${n} ${n === 1 ? "student" : "students"}` : "Add students"}
        </button>
      </div>
      {reportId && count.isError && <div className="mt-3"><Alert tone="error">{errorMessage(count.error)}</Alert></div>}
      {reportId && count.data && n === 0 && <p className="mt-2 text-sm text-gray-600">This report lists no students today. Check its filters in Reports.</p>}
      {msg && <div className="mt-3"><Alert tone={msg.tone}>{msg.text}</Alert></div>}
    </section>
  );
}
