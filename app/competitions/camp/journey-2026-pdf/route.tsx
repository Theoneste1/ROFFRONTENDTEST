/**
 * GET /competitions/camp/journey-2026-pdf — "The Journey to the ROF December Camp 2026" as a PDF (owner 2026-12-22).
 * Public, like the book page; rendered on the server (the site's CSP forbids the PDF engine's WebAssembly in the browser).
 */
import { JOURNEY_PDF_FILE, renderJourneyPdf } from "@/lib/camp/journey-pdf";

export const runtime = "nodejs";

export async function GET(request: Request) {
  try {
    const origin = new URL(request.url).origin;
    const bytes = await renderJourneyPdf(origin);
    return new Response(new Uint8Array(bytes), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${JOURNEY_PDF_FILE}"`,
        "Cache-Control": "public, max-age=600",
      },
    });
  } catch {
    return new Response("The PDF could not be prepared. Try again in a moment, or read the journey on the website.", {
      status: 503, headers: { "Content-Type": "text/plain; charset=utf-8", "Retry-After": "30" },
    });
  }
}
