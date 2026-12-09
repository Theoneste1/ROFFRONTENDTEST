"use client";

/** Predefined e-mails (owner 2026-12-09): pieces shared by the Administrators' editor and the sending page. */
import { ShieldCheck } from "lucide-react";
import type { ReactNode } from "react";
import { predefinedEmailsApi, type EmailPreview, type PredefinedAttachment } from "@/lib/api/predefined-emails";
import type { Tone } from "@/lib/predefined-emails/rules";
import FileButton from "@/app/components/ui/FileButton";
import { Alert, Spinner } from "@/app/components/ui/feedback";
import { errorMessage } from "@/lib/api/errors";
import { Badge } from "@/app/admin/components/adminUi";

export const field =
  "mt-1 block w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-500 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/30";
export const labelText = "block text-sm font-semibold text-gray-700";

const TONE: Readonly<Record<Tone, string>> = {
  gray: "bg-gray-100 text-gray-700",
  blue: "bg-blue-50 text-blue-800",
  green: "bg-emerald-50 text-emerald-800",
  red: "bg-red-50 text-red-800",
  amber: "bg-amber-50 text-amber-800",
};

export function ToneBadge({ tone, children }: { tone: Tone; children: ReactNode }) {
  return <Badge className={TONE[tone]}>{children}</Badge>;
}

export type Msg = { tone: "success" | "error" | "info"; text: string } | null;

/**
 * The e-mail exactly as recipients get it: the server's HTML in a sandboxed frame (no scripts, no same-origin access,
 * no forms), so nothing in it can act on the LMS page.
 */
export function EmailPreviewFrame({ preview, loading, error, title = "Preview of the e-mail", height = 560 }: { preview: EmailPreview | undefined; loading?: boolean; error?: unknown; title?: string; height?: number }) {
  return (
    <div className="rounded-xl border border-gray-300 bg-white overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-200 bg-gray-50 px-3 py-2">
        <p className="min-w-0 text-sm text-gray-900">
          <span className="font-semibold">Subject: </span>
          <span className="break-words">{preview?.subject || "—"}</span>
        </p>
        {loading && <span className="inline-flex items-center gap-1 text-xs text-gray-600"><Spinner className="h-3.5 w-3.5" /> Updating…</span>}
      </div>
      {error ? (
        <div className="p-3"><Alert tone="error">{errorMessage(error, "Couldn't show the preview.")}</Alert></div>
      ) : preview ? (
        <iframe title={title} sandbox="" srcDoc={preview.html} className="block w-full bg-white" style={{ height }} />
      ) : (
        <p className="p-6 text-center text-sm text-gray-600">{loading ? "Preparing the preview…" : "The preview appears here."}</p>
      )}
      <p className="flex items-center gap-1.5 border-t border-gray-200 px-3 py-1.5 text-[11px] text-gray-600">
        <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" /> Shown exactly as recipients receive it.
      </p>
    </div>
  );
}

/** A predefined e-mail's document: open it in the LMS or download it. */
export function AttachmentFile({ emailId, file }: { emailId: string; file: PredefinedAttachment }) {
  return (
    <FileButton
      file={{ id: file.id, originalName: file.name, mimeType: file.mimeType, size: file.size }}
      fetchFile={() => predefinedEmailsApi.attachment(emailId, file.id, file.name)}
    />
  );
}
