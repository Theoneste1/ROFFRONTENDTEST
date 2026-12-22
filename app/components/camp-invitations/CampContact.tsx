/** "Questions? Contact Theoneste on WhatsApp" (owner 2026-12-22): on the students' camp screens and the camp list. */
import { MessageCircle } from "lucide-react";
import { CAMP_CONTACT } from "@/lib/camp-invitations/rules";

export function CampContact({ className = "" }: { className?: string }) {
  return (
    <p className={`flex flex-wrap items-center justify-center gap-x-1.5 gap-y-1 text-sm text-slate-600 ${className}`} data-testid="camp-contact">
      <MessageCircle className="h-4 w-4 text-emerald-600" aria-hidden="true" />
      <span>Any question? Contact {CAMP_CONTACT.name} on WhatsApp:</span>
      <a href={CAMP_CONTACT.whatsapp} target="_blank" rel="noopener noreferrer" className="font-semibold text-brand underline-offset-2 hover:underline">
        {CAMP_CONTACT.phone}
      </a>
    </p>
  );
}
