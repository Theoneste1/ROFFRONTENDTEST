"use client";

/**
 * A December Camp file opened from a report (owner 2026-12-26: "I want also to access the file uploaded … to be
 * checking that these files were uploaded and signed"; "all should be able to open the forms … the letters"): the
 * student's uploaded parental form or their invitation letter, shown on the page (PDF or picture) with a Download
 * button. With `?report=<id>` (a saved report's link) anyone the report is shared with opens the files of its rows;
 * without it (an unsaved preview) the Administrators' own routes are used.
 */
import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Download } from "lucide-react";
import { campInvitationsApi } from "@/lib/api/camp-invitations";
import { apiBlob, saveFile, type DownloadedFile } from "@/lib/api/client";
import { errorMessage, isApiError } from "@/lib/api/errors";
import { AdminPage, Card, btnSecondary } from "@/app/admin/components/adminUi";
import { Alert, LoadingBlock } from "@/app/components/ui/feedback";

export type CampFileKind = "parental-form" | "letter";
export const CAMP_FILE_KINDS: readonly CampFileKind[] = ["parental-form", "letter"];
const TITLE: Record<CampFileKind, { title: string; description: string; fallback: string }> = {
  "parental-form": { title: "Parental form", description: "The signed parental release form the student uploaded. Check that it is complete and signed.", fallback: "parental-release-form" },
  letter: { title: "Invitation letter", description: "The December Camp invitation letter sent to the student.", fallback: "camp-invitation.pdf" },
};

/** The API path of a file opened through a saved report (anyone it is shared with); null without a report. */
export function campFilePath(kind: CampFileKind, id: string, report: string | null): string | null {
  if (!report || !/^[\w-]{1,64}$/.test(report) || !/^[\w-]{1,64}$/.test(id)) return null;
  return `/reports/${report}/camp-files/${id}/${kind}`;
}

export default function CampFile({ kind, id }: { kind: string; id: string }) {
  const report = useSearchParams().get("report");
  const known = (CAMP_FILE_KINDS as readonly string[]).includes(kind) ? (kind as CampFileKind) : null;
  const [file, setFile] = useState<DownloadedFile | null>(null);
  const [url, setUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!known) return;
    let alive = true;
    let objectUrl: string | null = null;
    const viaReport = campFilePath(known, id, report);
    const load = viaReport
      ? apiBlob(viaReport, {}, TITLE[known].fallback)
      : known === "letter" ? campInvitationsApi.invitationPdf(id) : campInvitationsApi.parentalForm(id);
    load.then(
      (f) => { if (!alive) return; objectUrl = URL.createObjectURL(f.blob); setFile(f); setUrl(objectUrl); },
      (e) => {
        if (!alive) return;
        setError(isApiError(e) && e.status === 403
          ? "You cannot open this file. Open it from the December Camp report shared with you."
          : isApiError(e) && e.status === 404
            ? "This file is not available here: it may have been replaced, or it is not in the report shared with you. Open the report again and use its link."
            : errorMessage(e));
      },
    );
    return () => { alive = false; if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [known, id, report]);

  const t = TITLE[known ?? "parental-form"];
  const isImage = !!file && file.blob.type.startsWith("image/");
  return (
    <AdminPage title={known ? t.title : "File"} description={known ? t.description : undefined}>
      <Card className="space-y-4 p-4 sm:p-6">
        {!known && <Alert tone="error">This link is not complete. Open the report again and use its link.</Alert>}
        {error && <Alert tone="error">{error}</Alert>}
        {known && !error && !file && <LoadingBlock label="Opening the file…" />}
        {file && url && (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="break-all text-sm font-semibold text-gray-800">{file.filename}</p>
              <button type="button" className={btnSecondary} onClick={() => saveFile(file)}>
                <Download className="h-4 w-4" aria-hidden="true" /> Download
              </button>
            </div>
            {isImage
              // eslint-disable-next-line @next/next/no-img-element -- a local object URL of the uploaded picture
              ? <img src={url} alt={`${t.title}: ${file.filename}`} className="mx-auto max-h-[80vh] w-auto rounded-lg border border-gray-200" />
              : (
                <>
                  <iframe src={url} title={`${t.title}: ${file.filename}`} className="h-[80vh] w-full rounded-lg border border-gray-200" />
                  <p className="text-xs text-gray-600">The file does not show above (some phones)? Use <strong>Download</strong> to open it.</p>
                </>
              )}
          </>
        )}
      </Card>
    </AdminPage>
  );
}
