/**
 * GET /competitions/camp/journey-2026-pdf — "The Journey to the ROF December Camp 2026" as a PDF (owner 2026-12-22).
 * Public, like the book page; rendered on the server (the site's CSP forbids the PDF engine's WebAssembly in the browser).
 */
import { JOURNEY_PDF_FILE, renderJourneyPdf } from "@/lib/camp/journey-pdf";
import type { PublicCampStudent } from "@/lib/api/public-camp-list";

export const runtime = "nodejs";

/** The students of each camp (the public camp list, through the site's /api proxy); null if it cannot be read now. */
async function campStudents(origin: string): Promise<PublicCampStudent[] | null> {
  try {
    const res = await fetch(`${origin}/api/v1/public/camp-list?year=2026`, { signal: AbortSignal.timeout(8_000), cache: "no-store" });
    return res.ok ? ((await res.json()) as { students: PublicCampStudent[] }).students : null;
  } catch {
    return null;
  }
}

export async function GET(request: Request) {
  try {
    const origin = new URL(request.url).origin;
    const bytes = await renderJourneyPdf(origin, await campStudents(origin));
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
