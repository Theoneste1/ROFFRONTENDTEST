/** "Any question? Contact Theoneste" (owner 2026-12-22; 2027-01-01: icons only): on the students' camp screens and the camp list. */
import { TheonesteIcons } from "@/app/components/contact/TheonesteIcons";
import { CAMP_CONTACT } from "@/lib/camp-invitations/rules";

export function CampContact({ className = "" }: { className?: string }) {
  return (
    <p className={`flex flex-wrap items-center justify-center gap-x-3 gap-y-2 text-xs text-slate-600 sm:text-sm ${className}`} data-testid="camp-contact">
      <span>Any question? Contact {CAMP_CONTACT.name}</span>
      <TheonesteIcons size="sm" />
    </p>
  );
}
