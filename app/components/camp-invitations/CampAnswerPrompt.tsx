"use client";

/**
 * Owner 2026-12-22: a student invited to a camp who has not answered yet must answer — the answer was too hard to
 * find. On every student page (except the invitation page itself), while an invitation waits for an answer before
 * its deadline, a window covers the page and leads to the invitation; it cannot be closed. It goes away as soon as
 * the student answers (yes or no) or the deadline passes.
 * A student who will attend but has not uploaded the signed parental form sees a reminder above the page (not blocking).
 */
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { FileSignature, Tent } from "lucide-react";
import { hasFeature } from "@/lib/api/capabilities";
import { campInvitationsAwaitingAnswer, campInvitationsMissingForm, campPromptHidden } from "@/lib/camp-invitations/rules";
import { useBackendCapabilities } from "@/lib/queries/capabilities";
import { useMyCampInvitations } from "@/lib/queries/camp-invitations";
import { useSession } from "@/lib/auth/session";
import { CampContact } from "@/app/components/camp-invitations/CampContact";

// The look of the other "One more step" screens (GenderStep, DateOfBirthStep): the same card, title and button.
const primary = "inline-flex w-full items-center justify-center gap-2 rounded-lg bg-brand px-6 py-3 text-sm font-semibold text-white shadow-md transition-all hover:bg-brand-dark hover:shadow-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2";

export default function CampAnswerPrompt() {
  const pathname = usePathname() ?? "";
  const { detection } = useBackendCapabilities();
  const list = useMyCampInvitations(hasFeature(detection, "studentCampInvitations"));
  const first = useRef<HTMLAnchorElement>(null);
  const { logout } = useSession();
  const [signingOut, setSigningOut] = useState(false);
  const awaiting = campInvitationsAwaitingAnswer(list.data);
  const missingForm = campInvitationsMissingForm(list.data);
  const hidden = campPromptHidden(pathname);
  const blocking = !hidden && awaiting.length > 0;

  useEffect(() => {
    if (!blocking) return;
    first.current?.focus();
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = prev; };
  }, [blocking]);

  if (hidden) return null;
  if (blocking) {
    return (
      <div className="fixed inset-0 z-[80] flex items-center justify-center overflow-y-auto bg-gray-50 p-4" role="dialog" aria-modal="true" aria-labelledby="camp-prompt-title" data-testid="camp-answer-prompt">
        <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-sm">
          <span className="flex h-11 w-11 items-center justify-center rounded-full bg-brand/10 text-brand"><Tent className="h-6 w-6" aria-hidden="true" /></span>
          <h1 id="camp-prompt-title" className="mt-4 text-xl font-semibold text-slate-900">Congratulations! You are invited to a camp</h1>
          <p className="mt-2 text-sm text-slate-600">You have been selected for an Olympiad camp. Before you continue, please:</p>
          <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-sm text-slate-700" data-testid="camp-prompt-steps">
            <li><strong className="text-slate-900">Read your invitation letter</strong> (on your invitation page, and attached to your invitation e-mail).</li>
            <li><strong className="text-slate-900">Accept or decline the offer:</strong> tell us whether you will attend, and when you will arrive.</li>
            <li><strong className="text-slate-900">Upload the Parental Release Form</strong> signed by your parent or guardian (download it on the same page).</li>
          </ol>
          <ul className="mt-5 space-y-3">
            {awaiting.map((inv, i) => (
              <li key={inv.id} className="rounded-lg border border-slate-200 p-3">
                <p className="text-sm font-semibold text-slate-900">{inv.camp.name} · {inv.subject}</p>
                <p className="mt-0.5 text-sm text-slate-600">{inv.camp.dates} · Answer by {inv.deadlineText}</p>
                <Link ref={i === 0 ? first : undefined} href={`/student/camp-confirmation/${inv.id}`} className={`${primary} mt-3`} data-testid="camp-answer-now">
                  Open my invitation and answer
                </Link>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-xs text-slate-500">You can use the rest of the platform as soon as you have answered.</p>
          <CampContact className="mt-3 !justify-start text-left" />
          <div className="mt-4 text-center">
            <button type="button" className="text-sm text-slate-600 underline hover:text-slate-700 disabled:opacity-60" disabled={signingOut}
              onClick={async () => { setSigningOut(true); await logout(); }}>
              Sign out
            </button>
          </div>
        </div>
      </div>
    );
  }
  if (missingForm.length === 0) return null;
  // Above the page, with the page's own side spacing (PageFrame: p-4 sm:p-6 md:p-10), so it lines up with the content.
  return (
    <div className="space-y-2 bg-gray-50 px-4 pt-4 sm:px-6 sm:pt-6 md:px-10" data-testid="camp-form-reminder">
      {missingForm.map((inv) => (
        <div key={inv.id} className="flex flex-col gap-3 rounded-xl bg-amber-50 p-4 text-sm text-amber-900 ring-1 ring-amber-200 sm:flex-row sm:items-center">
          <div className="flex min-w-0 flex-1 gap-3">
            <FileSignature className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
            <p>
              <strong>Parental Release Form missing</strong> for {inv.camp.name} ({inv.subject}). Upload it, signed by your parent or guardian,
              before {inv.deadlineText}.
            </p>
          </div>
          <Link href={`/student/camp-confirmation/${inv.id}#parental-form`} className="inline-flex shrink-0 items-center justify-center rounded-lg bg-brand px-4 py-2 font-semibold text-white hover:bg-brand-dark focus:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2">
            Upload the form
          </Link>
        </div>
      ))}
    </div>
  );
}
