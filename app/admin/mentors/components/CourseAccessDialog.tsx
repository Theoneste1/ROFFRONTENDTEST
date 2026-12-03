"use client";

import { useState, type FormEvent } from "react";
import { Plus, X } from "lucide-react";
import { errorMessage, isApiError } from "@/lib/api/errors";
import { useSession } from "@/lib/auth/session";
import { courseAccessError, courseAccessTarget } from "@/lib/programmes/programme-rules";
import { useAdminDivisions, useAdminUser, useMentorScopes, useScopeAction } from "@/lib/queries/admin";
import { useCourses } from "@/lib/queries/learning";
import { Alert, ErrorState, LoadingBlock, Spinner } from "@/app/components/ui/feedback";
import { Modal, btnPrimary } from "../../components/adminUi";
import { hasFeature } from "@/lib/api/capabilities";
import { useBackendCapabilities } from "@/lib/queries/capabilities";
import BulkAssignSection from "./BulkAssignSection";

/**
 * A mentor's course × division access (`/admin/mentor-assignments`). Adding
 * re-activates an earlier grant; removing deactivates it and reports open
 * reviews that should be reassigned.
 *
 * Targets (lib/programmes/programme-rules.ts courseAccessTarget, the backend's rule in
 * mentor-assignments.service): a Coach for any caller with mentorAssignments.manage; a
 * Head Coach only for an Administrator (ADMIN / SUPER_ADMIN with mentorAssignments.manage,
 * H4), and only on courses of a programme that Head Coach heads (400 NOT_PROGRAMME_HEAD).
 */
const changeError = (e: unknown) => (isApiError(e) && courseAccessError(e.code, e.status)) || errorMessage(e);
export default function CourseAccessDialog({ mentorId, mentorName, onClose }: { mentorId: string; mentorName?: string; onClose: () => void }) {
  const scopes = useMentorScopes(mentorId);
  const mentor = useAdminUser(mentorName ? undefined : mentorId);
  const courses = useCourses();
  const divisions = useAdminDivisions();
  const action = useScopeAction();
  const bulkOn = hasFeature(useBackendCapabilities().detection, "adminDivisions");
  const [courseId, setCourseId] = useState("");
  const [divisionId, setDivisionId] = useState("");
  const [message, setMessage] = useState<{ tone: "success" | "error" | "info"; text: string } | null>(null);
  const [removing, setRemoving] = useState<string | null>(null);

  const { role: callerRole, can } = useSession();
  const name = mentorName ?? (mentor.data ? `${mentor.data.firstName} ${mentor.data.lastName}` : "this coach");
  // A name from the coaches list means a Coach; otherwise the account's role decides (while it loads, assume a coach).
  const targetRole = mentorName !== undefined || !mentor.data ? "MENTOR" : mentor.data.role;
  const target = courseAccessTarget(callerRole, can, targetRole);
  const isHeadCoach = target === "headCoach";
  const active = scopes.data?.data ?? [];
  const has = (c: string, d: string) => active.some((s) => s.course.id === c && s.division.id === d);

  async function add(e: FormEvent) {
    e.preventDefault();
    if (!courseId || !divisionId) return setMessage({ tone: "error", text: "Choose a course and a division." });
    if (has(courseId, divisionId)) return setMessage({ tone: "info", text: "This coach already has that access." });
    setMessage(null);
    try {
      const s = await action.mutateAsync({ type: "add", mentorId, courseId, divisionId });
      setMessage({ tone: "success", text: `Access added: ${s.course.title} · ${s.division.name}.` });
      setCourseId("");
    } catch (err) {
      setMessage({ tone: "error", text: changeError(err) });
    }
  }

  async function remove(scopeId: string, label: string) {
    setRemoving(scopeId);
    setMessage(null);
    try {
      const r = await action.mutateAsync({ type: "remove", scopeId });
      const open = (r as { openReviewsToReassign?: number }).openReviewsToReassign ?? 0;
      setMessage(
        open > 0
          ? { tone: "info", text: `Access to ${label} removed. ${open} open review${open === 1 ? "" : "s"} in this course should be reassigned to another coach (assignment page → submissions).` }
          : { tone: "success", text: `Access to ${label} removed.` },
      );
    } catch (err) {
      setMessage({ tone: "error", text: changeError(err) });
    } finally {
      setRemoving(null);
    }
  }

  return (
    <Modal wide title={`Course access — ${name}`} onClose={action.isPending ? () => undefined : onClose}>
      <p className="text-xs text-gray-600 mb-4">
        {isHeadCoach
          ? "A Head Coach prepares assignments and reviews submissions only in the courses and divisions listed here — and only on courses of a programme they head (set on their user page)."
          : "A coach prepares assignments, reviews submissions and manages resources only in the courses and divisions listed here."}
      </p>
      {target === "notEligible" ? (
        <Alert tone="error">
          {targetRole === "HEAD_COACH" || targetRole === "ROF_STAFF"
            ? "Only an administrator can give a Head Coach course access."
            : "This account is not a coach. Change its role on the user page first."}
        </Alert>
      ) : scopes.isPending ? (
        <LoadingBlock />
      ) : scopes.isError ? (
        <ErrorState error={scopes.error} onRetry={() => scopes.refetch()} />
      ) : (
        <div className="space-y-5">
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-gray-500 mb-2">Current access</h3>
            {active.length === 0 ? (
              <p className="text-sm text-amber-700 font-semibold">No access yet.</p>
            ) : (
              <ul className="divide-y divide-gray-100 border border-gray-100 rounded-xl">
                {active.map((s) => {
                  const label = `${s.course.title} · ${s.division.name}`;
                  return (
                    <li key={s.id} className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm">
                      <span className="min-w-0">{label}</span>
                      <button
                        type="button"
                        onClick={() => remove(s.id, label)}
                        disabled={action.isPending}
                        className="inline-flex items-center gap-1 text-xs font-medium text-red-600 hover:text-red-800 disabled:opacity-50 shrink-0"
                        aria-label={`Remove access to ${label}`}
                      >
                        {removing === s.id ? <Spinner className="h-3.5 w-3.5" /> : <X className="h-3.5 w-3.5" aria-hidden="true" />} Remove
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          <form onSubmit={add} className="flex flex-wrap items-end gap-3">
            <label className="flex flex-col gap-1 text-xs font-semibold text-gray-600">
              Course
              <select value={courseId} onChange={(e) => setCourseId(e.target.value)} className="border border-gray-200 rounded-lg px-3 py-2 text-sm font-normal min-w-[180px]">
                <option value="">Choose…</option>
                {(courses.data ?? []).map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1 text-xs font-semibold text-gray-600">
              Division
              <select value={divisionId} onChange={(e) => setDivisionId(e.target.value)} className="border border-gray-200 rounded-lg px-3 py-2 text-sm font-normal min-w-[160px]">
                <option value="">Choose…</option>
                {(divisions.data ?? []).map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </label>
            <button type="submit" disabled={action.isPending} className={btnPrimary}>
              {action.isPending && action.variables?.type === "add" ? <Spinner className="h-3.5 w-3.5 !text-white" /> : <Plus className="h-3.5 w-3.5" aria-hidden="true" />}
              Add access
            </button>
          </form>
          {bulkOn && <BulkAssignSection mentorId={mentorId} />}
        </div>
      )}
      {message && (
        <div className="mt-4">
          <Alert tone={message.tone}>{message.text}</Alert>
        </div>
      )}
    </Modal>
  );
}
