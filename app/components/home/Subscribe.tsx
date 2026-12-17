"use client";

/**
 * "Subscribe to ROF news" (`POST /public/subscribe`, capability `subscribers`): the band at the top of the home page's
 * footer (owner 2026-12-17, replacing the footer link's dialog of 2026-11-24). Anyone — parents, schools, the public —
 * leaves an e-mail address and agrees to receive Rwanda Olympiad Foundation news; no subject chosen = every subject.
 * The answer is the same whether the address is new or already on the list, so the page never says which. A hidden
 * honeypot field catches bots. An address ending in #news (the unsubscribe page's "Subscribe again") lands here.
 */
import { useState, type FormEvent } from "react";
import { ArrowRight } from "lucide-react";
import { useSubscribe } from "@/lib/queries/subscribers";
import { newsletterProblem, subscribeBody } from "@/lib/subscribers/rules";
import { errorMessage, isApiError } from "@/lib/api/errors";

export const NEWSLETTER_EMAIL_ID = "newsletter-email";

export function FooterNewsletter() {
  const subscribe = useSubscribe();
  const [email, setEmail] = useState("");
  const [agreed, setAgreed] = useState(false);
  const [honeypot, setHoneypot] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  function onSubmit(ev: FormEvent) {
    ev.preventDefault();
    if (subscribe.isPending) return;
    const found = newsletterProblem(email, agreed);
    setProblem(found);
    setDone(null);
    if (found) return;
    subscribe.mutate(subscribeBody({ name: "", email, interests: [] }, honeypot), {
      onSuccess: () => {
        setDone(email.trim());
        setEmail("");
        setAgreed(false);
      },
    });
  }

  const err = subscribe.error;
  const errorText = problem
    ? problem
    : !err
      ? null
      : isApiError(err) && err.status === 429
        ? "You were not subscribed: too many requests came from your network. Please try again in an hour."
        : `You were not subscribed. ${errorMessage(err)}`;
  const emailBad = !!problem && !problem.startsWith("Tick");

  return (
    <section id="news" aria-labelledby="news-title" data-testid="footer-newsletter"
      className="grid scroll-mt-24 gap-6 border-b border-white/10 py-10 md:grid-cols-[1fr_1.15fr] md:items-center md:gap-10">
      <div>
        <h3 id="news-title" className="font-serif text-[1.75rem] font-medium leading-tight text-white sm:text-[2.125rem]">Subscribe to ROF news</h3>
        <p className="mt-2 max-w-md text-[0.9375rem] leading-6 text-blue-100/80">
          Olympiad announcements, camps and results from the Rwanda Olympiad Foundation, by e-mail.
        </p>
      </div>
      <form onSubmit={onSubmit} noValidate className="relative" aria-label="Subscribe to ROF news" data-testid="subscribe-form">
        <div className={`flex overflow-hidden rounded-xl bg-white ring-2 focus-within:ring-amber-300 ${emailBad ? "ring-red-300" : "ring-transparent"}`}>
          <label htmlFor={NEWSLETTER_EMAIL_ID} className="sr-only">E-mail address</label>
          <input id={NEWSLETTER_EMAIL_ID} name="email" type="email" autoComplete="email" required maxLength={254} value={email}
            onChange={(e) => setEmail(e.target.value)} placeholder="Enter your e-mail address"
            aria-invalid={emailBad ? true : undefined} aria-describedby="newsletter-message"
            className="min-w-0 flex-1 border-0 bg-transparent px-4 py-3.5 text-base text-slate-900 placeholder:text-slate-500 focus:outline-none" />
          <button type="submit" disabled={subscribe.isPending} aria-label="Subscribe"
            className="inline-flex items-center gap-2 bg-red-600 px-5 font-semibold text-white transition-colors hover:bg-red-700 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-white disabled:cursor-not-allowed disabled:opacity-60">
            <span className="hidden sm:inline">{subscribe.isPending ? "Subscribing…" : "Subscribe"}</span>
            <ArrowRight className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
        <label className="mt-3 flex cursor-pointer items-start gap-2.5 text-[0.875rem] text-blue-100">
          <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} data-testid="newsletter-agree"
            className="mt-0.5 h-[18px] w-[18px] flex-shrink-0 accent-amber-400" />
          <span>I agree to receive ROF news by e-mail. I can unsubscribe at any time.</span>
        </label>

        {/* Honeypot: invisible to people and assistive technology; bots tend to fill it. */}
        <div className="absolute -left-[9999px] h-px w-px overflow-hidden" aria-hidden="true">
          <label htmlFor="newsletter-website">Website</label>
          <input id="newsletter-website" name="website" type="text" tabIndex={-1} autoComplete="off" value={honeypot} onChange={(e) => setHoneypot(e.target.value)} />
        </div>

        <p id="newsletter-message" aria-live="polite" className={`mt-2 min-h-[1.25rem] text-[0.875rem] ${errorText ? "text-red-300" : "text-emerald-300"}`}>
          {errorText ?? (done && `Thank you. You will receive Rwanda Olympiad Foundation news at ${done}. Every e-mail has a link to unsubscribe.`)}
        </p>
      </form>
    </section>
  );
}
