"use client";

/**
 * A student's uploaded parental release form (owner 2026-12-26: "on the report, I want also to access the file
 * uploaded … to be checking that these files were uploaded and signed"): shown on the page (PDF or picture) with a
 * Download button. Opened from the December Camp report's "Parental form (file)" link.
 */
import { useEffect, useState } from "react";
import { Download } from "lucide-react";
import { campInvitationsApi } from "@/lib/api/camp-invitations";
import { saveFile, type DownloadedFile } from "@/lib/api/client";
import { errorMessage, isApiError } from "@/lib/api/errors";
import { AdminPage, Card, btnSecondary } from "@/app/admin/components/adminUi";
import { Alert, LoadingBlock } from "@/app/components/ui/feedback";

export default function ParentalFormFile({ id }: { id: string }) {
  const [file, setFile] = useState<DownloadedFile | null>(null);
  const [url, setUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    let objectUrl: string | null = null;
    campInvitationsApi.parentalForm(id).then(
      (f) => { if (!alive) return; objectUrl = URL.createObjectURL(f.blob); setFile(f); setUrl(objectUrl); },
      (e) => {
        if (!alive) return;
        setError(isApiError(e) && e.status === 403
          ? "Only Administrators can open parental forms. Ask an Administrator to check this form for you."
          : isApiError(e) && e.status === 404
            ? "This parental form is no longer here: the student may have replaced it. Open the report again to get the latest link."
            : errorMessage(e));
      },
    );
    return () => { alive = false; if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [id]);

  const isImage = !!file && file.blob.type.startsWith("image/");
  return (
    <AdminPage title="Parental form" description="The signed parental release form the student uploaded. Check that it is complete and signed.">
      <Card className="space-y-4 p-4 sm:p-6">
        {error && <Alert tone="error">{error}</Alert>}
        {!error && !file && <LoadingBlock label="Opening the form…" />}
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
              ? <img src={url} alt={`Parental form: ${file.filename}`} className="mx-auto max-h-[80vh] w-auto rounded-lg border border-gray-200" />
              : (
                <>
                  <iframe src={url} title={`Parental form: ${file.filename}`} className="h-[80vh] w-full rounded-lg border border-gray-200" />
                  <p className="text-xs text-gray-600">The form does not show above (some phones)? Use <strong>Download</strong> to open it.</p>
                </>
              )}
          </>
        )}
      </Card>
    </AdminPage>
  );
}
