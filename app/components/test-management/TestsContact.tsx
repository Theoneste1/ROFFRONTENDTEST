/**
 * "Problem or question about a test? Contact Theoneste" (owner 2027-01-01): on My tests, each test and My results —
 * WhatsApp, e-mail or Instagram.
 */
import { Camera, Mail, MessageCircle } from "lucide-react";
import { TESTS_CONTACT } from "@/lib/test-management/contact";

const btn = "inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-sm font-semibold ring-1 transition focus:outline-none focus-visible:ring-2 focus-visible:ring-brand";

export function TestsContact({ className = "" }: { className?: string }) {
  const c = TESTS_CONTACT;
  return (
    <section className={`rounded-2xl bg-brand-light p-4 ring-1 ring-brand/15 sm:flex sm:items-center sm:justify-between sm:gap-4 ${className}`} data-testid="tests-contact" aria-label="Contact about tests">
      <div className="min-w-0">
        <p className="font-bold text-slate-900">Problem or question about a test?</p>
        <p className="mt-0.5 text-sm text-slate-700">Contact {c.name} on WhatsApp, by e-mail or on Instagram.</p>
      </div>
      <div className="mt-3 grid grid-cols-1 gap-2 sm:mt-0 sm:flex sm:flex-wrap sm:justify-end">
        <a href={c.whatsapp} target="_blank" rel="noopener noreferrer" className={`${btn} bg-brand text-white ring-brand hover:bg-brand-dark`} data-testid="tests-contact-whatsapp">
          <MessageCircle className="h-4 w-4" aria-hidden="true" /> WhatsApp {c.phone}
        </a>
        <a href={`mailto:${c.email}`} className={`${btn} bg-white text-brand ring-brand/30 hover:bg-brand-50`} data-testid="tests-contact-email">
          <Mail className="h-4 w-4" aria-hidden="true" /> E-mail
        </a>
        <a href={c.instagram} target="_blank" rel="noopener noreferrer" className={`${btn} bg-white text-brand ring-brand/30 hover:bg-brand-50`} data-testid="tests-contact-instagram">
          <Camera className="h-4 w-4" aria-hidden="true" /> Instagram @theoneste99
        </a>
      </div>
    </section>
  );
}
