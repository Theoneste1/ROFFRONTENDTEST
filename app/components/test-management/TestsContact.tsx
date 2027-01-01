/**
 * "Problem or question about a test? Contact Theoneste" (owner 2027-01-01): on My tests, each test and My results — as
 * icons only (WhatsApp, e-mail, Instagram), no channel named in the text.
 */
import { TheonesteIcons } from "@/app/components/contact/TheonesteIcons";
import { TESTS_CONTACT } from "@/lib/test-management/contact";

export function TestsContact({ className = "" }: { className?: string }) {
  return (
    <section className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-brand-light p-4 ring-1 ring-brand/15 ${className}`} data-testid="tests-contact" aria-label="Contact about tests">
      <div className="min-w-0">
        <p className="font-bold text-slate-900">Problem or question about a test?</p>
        <p className="mt-0.5 text-sm text-slate-700">Contact {TESTS_CONTACT.name}.</p>
      </div>
      <TheonesteIcons />
    </section>
  );
}
