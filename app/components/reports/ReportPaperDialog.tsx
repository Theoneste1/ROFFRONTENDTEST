"use client";

/**
 * "Open paper" from the marks report (owner 2026-11-30, §13): the student's submitted answer — the current version's
 * pages (opened inside the LMS) and any typed answer. Read-only; the same staff routes as the test's Submissions page
 * (Administrators and Head Coaches), so the server decides again who may open it.
 */
import { useQuery } from "@tanstack/react-query";
import { testTrackingApi } from "@/lib/api/test-submissions";
import { marksApi, type MarksAudience } from "@/lib/api/marks-reports";
import { formatDateTime } from "@/lib/format";
import FileButton from "@/app/components/ui/FileButton";
import { ErrorState, LoadingBlock } from "@/app/components/ui/feedback";
import { Modal } from "@/app/admin/components/adminUi";

export default function ReportPaperDialog({ testId, submissionId, audience = "staff", onClose }: { testId: string; submissionId: string; audience?: MarksAudience; onClose: () => void }) {
  // Coaches given the subject's report read the paper through their own route (owner 2026-11-30).
  const coach = audience === "coach" ? marksApi("coach") : null;
  const q = useQuery({ queryKey: ["marks-report", "paper", audience, testId, submissionId], queryFn: () => (coach ? coach.paper(testId, submissionId) : testTrackingApi.get(testId, submissionId)) });
  const s = q.data;
  const v = s ? (s.versions.find((x) => x.number === s.current?.number) ?? s.versions.at(-1)) : undefined;
  return (
    <Modal title={s ? `Submitted paper ${s.publicCode}` : "Submitted paper"} onClose={onClose} wide>
      {q.isPending ? <LoadingBlock /> : q.isError ? <ErrorState error={q.error} title="Couldn't open this paper" onRetry={() => q.refetch()} /> : s && (
        <div className="space-y-3 text-sm" data-testid="report-paper">
          <p className="text-gray-800">
            <span className="font-semibold">{[s.student.firstName, s.student.lastName].filter(Boolean).join(" ") || s.student.username}</span>
            {s.student.school && ` · ${s.student.school.name}`}
            {v && ` · version ${v.number}, submitted ${formatDateTime(v.submittedAt)}`}
          </p>
          {!v ? <p className="text-gray-600">No submitted version.</p> : (
            <>
              {v.typedAnswer && <p className="max-h-60 overflow-y-auto whitespace-pre-wrap rounded-lg bg-gray-50 p-2 text-gray-900">{v.typedAnswer}</p>}
              {v.pages.length > 0 ? (
                <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {v.pages.map((p) => (
                    <li key={p.page}><FileButton file={{ id: `${v.id}-${p.page}`, originalName: p.name, mimeType: p.mimeType, size: p.size }} fetchFile={() => (coach ? coach.paperPage(testId, s.id, v.id, p.page) : testTrackingApi.page(testId, s.id, v.id, p.page))} /></li>
                  ))}
                </ul>
              ) : !v.typedAnswer && <p className="text-gray-600">This version has no pages.</p>}
            </>
          )}
        </div>
      )}
    </Modal>
  );
}
