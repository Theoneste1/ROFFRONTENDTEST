/**
 * "Contact Theoneste" as three icon buttons — WhatsApp, e-mail, Instagram (owner 2027-01-01: "say contact Theoneste,
 * don't mention WhatsApp or e-mail or IG … every where show an icon"). Each icon is named for screen readers and on hover.
 */
import { Mail } from "lucide-react";
import { SocialIcon } from "@/app/components/home/SocialLinks";
import { TESTS_CONTACT } from "@/lib/test-management/contact";

const base = "inline-flex h-10 w-10 items-center justify-center rounded-full ring-1 transition focus:outline-none focus-visible:ring-2 focus-visible:ring-brand";

export function TheonesteIcons({ size = "md", className = "" }: { size?: "sm" | "md"; className?: string }) {
  const c = TESTS_CONTACT;
  const dim = size === "sm" ? "!h-8 !w-8" : "";
  const icon = size === "sm" ? "h-4 w-4" : "h-5 w-5";
  return (
    <span className={`inline-flex items-center gap-2 ${className}`} data-testid="theoneste-icons">
      <a href={c.whatsapp} target="_blank" rel="noopener noreferrer" aria-label={`${c.name} on WhatsApp`} title={`${c.name} on WhatsApp`}
        className={`${base} ${dim} bg-brand text-white ring-brand hover:bg-brand-dark`} data-testid="contact-whatsapp">
        <SocialIcon name="whatsapp" className={icon} />
      </a>
      <a href={`mailto:${c.email}`} aria-label={`E-mail ${c.name}`} title={`E-mail ${c.name}`}
        className={`${base} ${dim} bg-white text-brand ring-brand/30 hover:bg-brand-50`} data-testid="contact-email">
        <Mail className={icon} aria-hidden="true" />
      </a>
      <a href={c.instagram} target="_blank" rel="noopener noreferrer" aria-label={`${c.name} on Instagram`} title={`${c.name} on Instagram`}
        className={`${base} ${dim} bg-white text-brand ring-brand/30 hover:bg-brand-50`} data-testid="contact-instagram">
        <SocialIcon name="instagram" className={icon} />
      </a>
    </span>
  );
}
