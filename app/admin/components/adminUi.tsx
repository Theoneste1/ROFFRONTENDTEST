"use client";

/**
 * Building blocks shared by the admin pages, in the style of the original
 * admin mock-ups (rounded white cards, pill filters, uppercase table heads).
 */
import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Download, Search, X } from "lucide-react";
import { errorMessage } from "@/lib/api/errors";
import { Alert, LoadingBlock, Spinner } from "@/app/components/ui/feedback";
import { PageFrame } from "@/app/components/ui/PageFrame";
import { useFocusTrap } from "@/lib/hooks/useFocusTrap";
import { useSession } from "@/lib/auth/session";
import { actionAllowed } from "@/lib/auth/navigation";
import type { AssignmentStatus, Permission, SubmissionStatus } from "@/lib/api/types";

// ─── Page layout ────────────────────────────────────────────────────────────

/** The shared portal page frame (`app/components/ui/PageFrame.tsx`). */
export { PageFrame as AdminPage, FilterPills } from "@/app/components/ui/PageFrame";

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`bg-white rounded-xl border border-gray-300 ${className}`}>{children}</div>;
}

// ─── Filters ────────────────────────────────────────────────────────────────

/** Search box that reports its value after the user pauses typing. */
export function SearchInput({ value, onChange, placeholder = "Search…", label = "Search", delay = 350 }: { value: string; onChange: (v: string) => void; placeholder?: string; label?: string; delay?: number }) {
  const [text, setText] = useState(value);
  const latest = useRef(onChange);
  useEffect(() => {
    latest.current = onChange;
  });
  useEffect(() => {
    if (text.trim() === value) return;
    const t = setTimeout(() => latest.current(text.trim()), delay);
    return () => clearTimeout(t);
  }, [text, value, delay]);
  return (
    <div className="relative flex-1 min-w-[min(200px,100%)] max-w-sm">
      <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" aria-hidden="true" />
      <input
        type="search"
        aria-label={label}
        placeholder={placeholder}
        value={text}
        maxLength={100}
        onChange={(e) => setText(e.target.value)}
        className="w-full min-h-10 bg-white text-sm text-slate-900 pl-9 pr-3 py-2 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-brand/15 focus:border-brand transition-all placeholder:text-slate-500"
      />
    </div>
  );
}

export function SelectFilter({ label, value, onChange, options, id }: { label: string; value: string; onChange: (v: string) => void; options: { label: string; value: string }[]; id?: string }) {
  const autoId = useId();
  const selectId = id ?? autoId;
  return (
    <label htmlFor={selectId} className="flex items-center gap-2 text-xs text-gray-600">
      <span className="font-semibold">{label}</span>
      <select
        id={selectId}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="bg-white border border-gray-200 rounded-full px-3 py-1.5 text-xs font-medium text-gray-700 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}

// ─── Tables ─────────────────────────────────────────────────────────────────

export const th = "px-2 sm:px-3 py-3 bg-gray-100 border-b border-gray-300 text-[11px] font-medium uppercase tracking-[0.4px] text-gray-600 whitespace-nowrap";
export const td = "px-2 sm:px-3 py-3 text-sm text-gray-900";

/** Table card with horizontal scroll inside the card (never the page). */
export function TableCard({ children, footer, tableClassName = "", scrollTestId }: { children: ReactNode; footer?: ReactNode; tableClassName?: string; scrollTestId?: string }) {
  return (
    <Card className="overflow-hidden">
      <div className="relative overflow-x-auto" data-testid={scrollTestId}>
        <table className={`w-full text-left border-collapse ${tableClassName}`}>{children}</table>
      </div>
      {footer}
    </Card>
  );
}

export function TableMessage({ colSpan, children }: { colSpan: number; children: ReactNode }) {
  return (
    <tr>
      <td colSpan={colSpan} className="px-6 py-10 text-center text-xs text-gray-500 font-medium">
        {children}
      </td>
    </tr>
  );
}

// ─── Badges ─────────────────────────────────────────────────────────────────

export function Badge({ className, children }: { className: string; children: ReactNode }) {
  return <span className={`inline-flex items-center px-3 py-1 rounded-full text-[11px] font-medium whitespace-nowrap ${className}`}>{children}</span>;
}

/** Assignment states as the administrator sees them. */
export const ADMIN_ASSIGNMENT_STATUS: Record<AssignmentStatus, { label: string; badge: string }> = {
  DRAFT: { label: "Draft (coach)", badge: "bg-slate-100 text-slate-600" },
  PENDING_APPROVAL: { label: "Awaiting approval", badge: "bg-amber-50 text-amber-700" },
  REJECTED: { label: "Returned to coach", badge: "bg-red-50 text-red-600" },
  PUBLISHED: { label: "Published", badge: "bg-emerald-50 text-emerald-700" },
  CLOSED: { label: "Closed", badge: "bg-blue-50 text-blue-700" },
  ARCHIVED: { label: "Archived", badge: "bg-gray-100 text-gray-600" },
};

/** Submission states as the administrator sees them. */
export const ADMIN_SUBMISSION_STATUS: Record<SubmissionStatus, { label: string; badge: string }> = {
  SUBMITTED: { label: "Awaiting distribution", badge: "bg-slate-100 text-slate-600" },
  ASSIGNED: { label: "With coach", badge: "bg-purple-50 text-purple-700" },
  IN_REVIEW: { label: "In review", badge: "bg-blue-50 text-blue-700" },
  MARKED: { label: "Marked (not sent)", badge: "bg-indigo-50 text-indigo-700" },
  SUBMITTED_TO_ADMIN: { label: "Awaiting approval", badge: "bg-amber-50 text-amber-700" },
  APPROVED: { label: "Approved", badge: "bg-emerald-50 text-emerald-700" },
  PUBLISHED: { label: "Published", badge: "bg-green-50 text-green-700" },
  REJECTED: { label: "Sent back to coach", badge: "bg-red-50 text-red-600" },
  RESUBMISSION_REQUESTED: { label: "Resubmission requested", badge: "bg-rose-50 text-rose-600" },
};

export function AssignmentBadge({ status }: { status: AssignmentStatus }) {
  const s = ADMIN_ASSIGNMENT_STATUS[status] ?? { label: status, badge: "bg-gray-100 text-gray-600" };
  return <Badge className={s.badge}>{s.label}</Badge>;
}

export function SubmissionBadge({ status }: { status: SubmissionStatus }) {
  const s = ADMIN_SUBMISSION_STATUS[status] ?? { label: status, badge: "bg-gray-100 text-gray-600" };
  return <Badge className={s.badge}>{s.label}</Badge>;
}

// ─── Buttons ────────────────────────────────────────────────────────────────

export const btnPrimary =
  "inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-white bg-brand hover:bg-brand-dark rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed";
export const btnSecondary =
  "inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-gray-900 bg-white border border-gray-300 hover:bg-gray-100 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed";
export const btnDanger =
  "inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-white bg-red-700 hover:bg-red-800 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed";
export const linkBtn = "text-brand hover:text-brand-dark font-medium transition-colors text-xs";

/** Download an authenticated CSV export. */
export function CsvButton({ onDownload, label = "Export CSV", disabledReason, note }: { onDownload: () => Promise<void>; label?: string; disabledReason?: string; note?: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const hintId = `csv-hint-${label.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}`;
  async function run() {
    setBusy(true);
    setError(null);
    try {
      await onDownload();
    } catch (e) {
      setError(errorMessage(e, "Couldn't download the export."));
    } finally {
      setBusy(false);
    }
  }
  return (
    <span className="inline-flex flex-col items-end gap-1">
      <button type="button" onClick={run} disabled={busy || !!disabledReason} title={disabledReason} aria-describedby={disabledReason || note ? hintId : undefined} className={btnSecondary}>
        {busy ? <Spinner className="h-3.5 w-3.5" /> : <Download className="h-3.5 w-3.5" aria-hidden="true" />}
        {label}
      </button>
      {(disabledReason || note) && (
        <span id={hintId} className="text-[11px] text-gray-600 max-w-[16rem] text-right">
          {disabledReason ?? note}
        </span>
      )}
      {error && (
        <span className="text-[11px] text-red-600" role="alert">
          {error}
        </span>
      )}
    </span>
  );
}

// ─── Dialogs ────────────────────────────────────────────────────────────────

export function Modal({ title, onClose, children, wide }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  const titleId = useId();
  const latestClose = useRef(onClose);
  useEffect(() => {
    latestClose.current = onClose;
  });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && latestClose.current();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  // Initial focus inside the dialog, Tab stays inside, focus returns to the opener on close.
  const panelRef = useRef<HTMLDivElement>(null);
  useFocusTrap(panelRef, true);
  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4" role="dialog" aria-modal="true" aria-labelledby={titleId}>
      <div ref={panelRef} className={`bg-white rounded-2xl shadow-2xl w-full ${wide ? "max-w-2xl" : "max-w-md"} max-h-[90vh] overflow-y-auto`}>
        <div className="flex items-start justify-between gap-4 px-6 pt-6">
          <h2 id={titleId} className="text-lg font-bold text-gray-900">
            {title}
          </h2>
          <button type="button" onClick={onClose} className="text-gray-500 hover:text-gray-600" aria-label="Close" data-dialog-close>
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="px-6 pb-6 pt-3">{children}</div>
      </div>
    </div>
  );
}

export interface NoteRule {
  label: string;
  required: boolean;
  min: number;
  max: number;
  placeholder?: string;
}

/**
 * Confirm an action, optionally with a note (rejection reason, close note …).
 * `onConfirm` returns a promise; the dialog shows its error and stays open.
 */
export function ConfirmDialog({
  title,
  body,
  confirmLabel,
  tone = "primary",
  note,
  onConfirm,
  onClose,
  children,
}: {
  title: string;
  body?: ReactNode;
  confirmLabel: string;
  tone?: "primary" | "danger";
  note?: NoteRule;
  onConfirm: (note: string) => Promise<unknown>;
  onClose: () => void;
  children?: ReactNode;
}) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const noteId = useId();

  async function submit(e: FormEvent) {
    e.preventDefault();
    const value = text.trim();
    if (note && (note.required || value) && (value.length < note.min || value.length > note.max)) {
      setError(`${note.label} must be ${note.min}–${note.max.toLocaleString()} characters.`);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await onConfirm(value);
      onClose();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal title={title} onClose={busy ? () => undefined : onClose}>
      <form onSubmit={submit} className="space-y-4">
        {body && <div className="text-sm text-gray-600">{body}</div>}
        {children}
        {note && (
          <div>
            <label htmlFor={noteId} className="block text-xs font-semibold text-gray-600 mb-1">
              {note.label} {note.required ? <span className="text-red-500">*</span> : <span className="font-normal text-gray-500">(optional)</span>}
            </label>
            <textarea
              id={noteId}
              value={text}
              onChange={(e) => setText(e.target.value)}
              rows={4}
              maxLength={note.max}
              placeholder={note.placeholder}
              className="w-full border border-gray-200 rounded-xl p-3 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
        )}
        {error && <Alert tone="error">{error}</Alert>}
        <div className="flex justify-end gap-3">
          <button type="button" onClick={onClose} disabled={busy} className="px-5 py-2 text-sm text-gray-600 disabled:opacity-50">
            Cancel
          </button>
          <button type="submit" disabled={busy} className={tone === "danger" ? btnDanger : btnPrimary}>
            {busy && <Spinner className="h-3.5 w-3.5 !text-white" />}
            {confirmLabel}
          </button>
        </div>
      </form>
    </Modal>
  );
}

/** Small success/info banner that the user can dismiss. */
export function Notice({ tone = "success", children, onClose }: { tone?: "success" | "error" | "info"; children: ReactNode; onClose?: () => void }) {
  return (
    <div className="mb-4 flex items-start gap-2">
      <div className="flex-1">
        <Alert tone={tone}>{children}</Alert>
      </div>
      {onClose && (
        <button type="button" onClick={onClose} className="mt-2 text-gray-500 hover:text-gray-600" aria-label="Dismiss">
          <X className="w-4 h-4" />
        </button>
      )}
    </div>
  );
}

// ─── Metrics ────────────────────────────────────────────────────────────────

export function MetricCard({ label, value, subtext }: { label: string; value: ReactNode; subtext?: ReactNode }) {
  return (
    <div className="bg-white rounded-xl p-5 shadow-sm border border-gray-100 flex flex-col justify-between">
      <div>
        <p className="text-xs font-semibold text-gray-500 tracking-wider uppercase mb-1">{label}</p>
        <p className="text-2xl font-bold text-gray-900">{value}</p>
      </div>
      {subtext && <p className="text-xs text-gray-500 mt-2 font-medium">{subtext}</p>}
    </div>
  );
}

// ─── Permission gate ────────────────────────────────────────────────────────

/**
 * A page that needs one permission from `GET /me/permissions`: waits while the
 * list loads, explains when it is missing, and otherwise renders the page. If
 * the list failed to load the page is shown and the API decides (as elsewhere).
 */
export function RequirePermission({ permission, title, children }: { permission: Permission; title: string; children: ReactNode }) {
  const { can, permissionsStatus } = useSession();
  if (permissionsStatus === "loading") return <LoadingBlock />;
  if (!actionAllowed(permission, permissionsStatus, can)) {
    return (
      <PageFrame title={title}>
        <Notice tone="info">This page needs the {permission} permission.</Notice>
      </PageFrame>
    );
  }
  return <>{children}</>;
}
