"use client";

/**
 * Profile correction requests (Administrators, owner 2026-11-29): students ask ROF to correct official information
 * (school, programme, level, achievements, history, name). Make the correction where it belongs (the student's account,
 * Olympiad level, achievements), then answer the request here — the student sees the answer.
 */
import { useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CORRECTION_FIELDS, studentProfilesApi, type CorrectionRequest } from "@/lib/api/student-profiles";
import { errorMessage } from "@/lib/api/errors";
import { formatDateTime } from "@/lib/format";
import { Alert, ErrorState, LoadingBlock } from "@/app/components/ui/feedback";
import { PageFrame } from "@/app/components/ui/PageFrame";
import Pagination from "@/app/components/ui/Pagination";
import { usePagedRows } from "@/app/components/ui/usePagedRows";

const STATUSES = [{ value: "OPEN", label: "Waiting" }, { value: "RESOLVED", label: "Corrected" }, { value: "REJECTED", label: "Not changed" }];

export default function AdminProfileCorrections() {
  const [status, setStatus] = useState("OPEN");
  const [notice, setNotice] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const qc = useQueryClient();
  const list = useQuery({ queryKey: ["profile-corrections", status], queryFn: () => studentProfilesApi.corrections(status) });
  const { pageRows, pager } = usePagedRows(list.data ?? [], status);
  return (
    <PageFrame title="Profile corrections" description="Students' requests to correct official profile information. Make the correction where it belongs, then answer the request.">
      {notice && <div className="mb-4"><Alert tone={notice.tone}>{notice.text}</Alert></div>}
      <div role="tablist" aria-label="Status" className="mb-4 inline-flex rounded-xl border border-gray-200 bg-white p-1">
        {STATUSES.map((s) => <button key={s.value} type="button" role="tab" aria-selected={status === s.value} onClick={() => setStatus(s.value)}
          className={`rounded-lg px-3 py-1.5 text-sm font-semibold ${status === s.value ? "bg-brand text-white" : "text-gray-700"}`}>{s.label}</button>)}
      </div>
      {list.isPending ? <LoadingBlock /> : list.isError ? <ErrorState error={list.error} title="Couldn't load the requests" onRetry={() => list.refetch()} /> : list.data.length === 0 ? (
        <p className="rounded-2xl bg-white p-6 text-center text-sm text-gray-600 shadow-sm">No requests here.</p>
      ) : (
        <ul className="space-y-3" data-testid="corrections-list">
          {pageRows.map((r) => <Row key={r.id} r={r} onDone={async (t) => { setNotice({ tone: "success", text: t }); await qc.invalidateQueries({ queryKey: ["profile-corrections"] }); }}
            onFail={(e) => setNotice({ tone: "error", text: errorMessage(e) })} />)}
        </ul>
      )}
      <Pagination {...pager} />
    </PageFrame>
  );
}

function Row({ r, onDone, onFail }: { r: CorrectionRequest; onDone: (t: string) => Promise<void>; onFail: (e: unknown) => void }) {
  const [response, setResponse] = useState("");
  const review = useMutation({
    mutationFn: (s: "RESOLVED" | "REJECTED") => studentProfilesApi.reviewCorrection(r.id, s, response.trim()),
    onSuccess: () => onDone("The student will see your answer."),
    onError: onFail,
  });
  const name = r.student ? `${r.student.firstName} ${r.student.lastName}`.trim() || r.student.username : "";
  return (
    <li className="rounded-2xl bg-white p-4 shadow-sm">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="font-semibold text-gray-900">{CORRECTION_FIELDS.find((f) => f.value === r.field)?.label.replace("My ", "") ?? r.field}
          {r.student && <> · <Link href={`/admin/profiles/${r.student.id}/public-profile`} className="text-brand hover:underline">{name}</Link> <span className="text-xs text-gray-600">@{r.student.username}{r.student.school ? ` · ${r.student.school.name}` : ""}</span></>}</p>
        <span className="text-xs text-gray-600">{formatDateTime(r.createdAt)}</span>
      </div>
      <p className="mt-1 text-sm text-gray-800">{r.message}</p>
      {r.status === "OPEN" ? (
        <div className="mt-3 flex flex-col gap-2 sm:flex-row">
          <input aria-label="Your answer to the student" placeholder="Your answer to the student" className="flex-1 rounded-xl border border-gray-300 px-3 py-2 text-sm" value={response} onChange={(e) => setResponse(e.target.value)} />
          <button type="button" className="rounded-xl bg-brand px-3 py-2 text-sm font-semibold text-white disabled:opacity-60" disabled={response.trim().length < 3 || review.isPending} onClick={() => review.mutate("RESOLVED")}>Corrected</button>
          <button type="button" className="rounded-xl border border-gray-300 px-3 py-2 text-sm font-semibold text-gray-800 disabled:opacity-60" disabled={response.trim().length < 3 || review.isPending} onClick={() => review.mutate("REJECTED")}>Not changed</button>
        </div>
      ) : r.response && <p className="mt-2 text-xs text-gray-600">Answer: {r.response}</p>}
    </li>
  );
}
