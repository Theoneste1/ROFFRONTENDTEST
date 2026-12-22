"use client";

/**
 * "The Journey to the ROF December Camp 2026" as a book (owner 2026-12-22): a cover, the contents, then one chapter per
 * page. Turn the page with Next / Previous, a swipe on phones or the arrow keys; each page has its own address
 * (#round-1…) so a chapter can be shared. The page turn is a short flip (globals.css: .journey-flip-*; the site's CSP
 * blocks inline styles), off when the reader asks for less motion.
 */
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import Image from "@/app/components/ui/Image";
import Link from "next/link";
import { Newsreader } from "next/font/google";
import { ArrowDown, BookOpen, ChevronLeft, ChevronRight, List } from "lucide-react";
import {
  JOURNEY_MOTTO, JOURNEY_PAGES, JOURNEY_PAGE_COUNT, JOURNEY_PROGRESSION, JOURNEY_STAGES, JOURNEY_SUBTITLE, JOURNEY_TAGLINE, JOURNEY_TITLE,
  journeyHashOf, journeyPageFromHash, type JourneyBlock,
} from "@/lib/camp/journey-2026";
import PublicCompetitionsHeader from "@/app/components/competitions/PublicCompetitionsHeader";

const serif = Newsreader({ subsets: ["latin"], weight: ["400", "500", "600"], style: ["normal", "italic"], display: "swap" });


export default function CampJourneyBook() {
  const [page, setPage] = useState(0);
  const [dir, setDir] = useState<"next" | "prev">("next");
  const top = useRef<HTMLDivElement>(null);
  const touch = useRef<{ x: number; y: number } | null>(null);

  // Open the page the address names (#round-1…), and follow the address when it changes (contents links, back button).
  useEffect(() => {
    const follow = () => setPage(journeyPageFromHash(window.location.hash));
    follow();
    window.addEventListener("hashchange", follow);
    return () => window.removeEventListener("hashchange", follow);
  }, []);

  const go = useCallback((to: number) => {
    const next = Math.max(0, Math.min(JOURNEY_PAGE_COUNT - 1, to));
    setPage((cur) => {
      if (next === cur) return cur;
      setDir(next > cur ? "next" : "prev");
      return next;
    });
    const hash = journeyHashOf(next);
    window.history.replaceState(null, "", `${window.location.pathname}${window.location.search}${hash}`);
    const box = top.current;
    if (box && box.getBoundingClientRect().top < 0) box.scrollIntoView({ behavior: "smooth", block: "start" });
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable)) return;
      if (e.key === "ArrowRight") go(page + 1);
      if (e.key === "ArrowLeft") go(page - 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go, page]);

  const onTouchStart = (e: React.TouchEvent) => { touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY }; };
  const onTouchEnd = (e: React.TouchEvent) => {
    const start = touch.current;
    touch.current = null;
    if (!start) return;
    const dx = e.changedTouches[0].clientX - start.x;
    const dy = e.changedTouches[0].clientY - start.y;
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) go(dx < 0 ? page + 1 : page - 1);
  };

  return (
    <div className="min-h-dvh bg-gradient-to-b from-slate-100 to-slate-200">
      <PublicCompetitionsHeader />
      <main className={`mx-auto max-w-3xl px-3 py-4 sm:px-6 sm:py-8 ${serif.className}`} data-testid="camp-journey">
        <div ref={top} className="scroll-mt-4" />
        <div onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}
          className="relative overflow-hidden rounded-r-2xl rounded-l-md border border-slate-300 bg-[#fffdf8] shadow-[0_1px_2px_rgba(16,24,40,0.06),0_24px_48px_-16px_rgba(16,24,40,0.28)]">
          {/* The book's spine. */}
          <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-0 z-10 w-3 bg-gradient-to-r from-slate-400/30 via-slate-300/10 to-transparent sm:w-5" />
          <div key={page} className={dir === "next" ? "journey-flip-next" : "journey-flip-prev"}>
            {page === 0 ? <Cover onRead={() => go(2)} onContents={() => go(1)} /> : page === 1 ? <Contents onOpen={go} /> : <Chapter index={page - 2} />}
          </div>
          <PageTurner page={page} onGo={go} />
        </div>
        <p className="mt-3 text-center font-sans text-xs text-slate-500">Tip: swipe left or right to turn the page<span className="hidden sm:inline">, or use the ← → keys</span>.</p>
      </main>
    </div>
  );
}

function PageTurner({ page, onGo }: { page: number; onGo: (p: number) => void }) {
  const btn = "inline-flex min-h-10 items-center gap-1 rounded-lg px-3 text-sm font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-brand disabled:invisible";
  return (
    <nav aria-label="Turn the page" className="flex items-center justify-between gap-2 border-t border-slate-200 bg-[#fbf8f0] px-3 py-2.5 font-sans sm:px-6">
      <button type="button" onClick={() => onGo(page - 1)} disabled={page === 0} className={`${btn} text-brand hover:bg-brand-50`}>
        <ChevronLeft className="h-4 w-4" aria-hidden="true" />Previous
      </button>
      <div className="flex items-center gap-2">
        {page > 1 && (
          <button type="button" onClick={() => onGo(1)} className="inline-flex min-h-10 items-center gap-1 rounded-lg px-2 text-xs font-semibold text-slate-600 hover:bg-slate-100" aria-label="Contents">
            <List className="h-4 w-4" aria-hidden="true" /><span className="hidden sm:inline">Contents</span>
          </button>
        )}
        <span className="text-xs text-slate-500" aria-live="polite">Page {page + 1} of {JOURNEY_PAGE_COUNT}</span>
      </div>
      <button type="button" onClick={() => onGo(page + 1)} disabled={page === JOURNEY_PAGE_COUNT - 1} className={`${btn} bg-brand text-white hover:bg-brand-dark`}>
        Next<ChevronRight className="h-4 w-4" aria-hidden="true" />
      </button>
    </nav>
  );
}

function Cover({ onRead, onContents }: { onRead: () => void; onContents: () => void }) {
  return (
    <section className="relative isolate flex min-h-[560px] flex-col justify-between overflow-hidden px-6 py-8 text-white sm:min-h-[640px] sm:px-12 sm:py-12" aria-labelledby="journey-title">
      <Image src="/home/pamo-team.jpg" alt="" width={1920} height={1080} priority sizes="(min-width: 768px) 768px, 100vw" className="absolute inset-0 -z-20 h-full w-full object-cover" />
      <div aria-hidden="true" className="absolute inset-0 -z-10 bg-gradient-to-b from-brand-950/80 via-brand/80 to-brand-950/95" />
      <div className="flex items-center gap-3 font-sans">
        <Image src="/logo.png" alt="" width={80} height={80} className="h-11 w-11 rounded-lg bg-white p-1" />
        <span className="text-xs font-bold uppercase leading-tight tracking-[0.18em] text-white/90">Rwanda Olympiad<br />Foundation</span>
      </div>
      <div>
        <p className="font-sans text-[11px] font-semibold uppercase tracking-[0.25em] text-amber-300">December Camp 2026</p>
        <h1 id="journey-title" className="mt-3 text-[2rem] font-semibold leading-[1.1] sm:text-5xl">{JOURNEY_TITLE}</h1>
        <p className="mt-4 text-lg italic leading-snug text-white/90 sm:text-xl">{JOURNEY_SUBTITLE}</p>
        <p className="mt-4 max-w-xl font-sans text-sm leading-relaxed text-white/75">{JOURNEY_TAGLINE}</p>
      </div>
      <div className="flex flex-wrap items-center gap-2 font-sans">
        <button type="button" onClick={onRead} className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-white px-5 text-sm font-semibold text-brand shadow-sm hover:bg-brand-50">
          <BookOpen className="h-4 w-4" aria-hidden="true" />Start reading
        </button>
        <button type="button" onClick={onContents} className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-white/40 px-5 text-sm font-semibold text-white hover:bg-white/10">
          <List className="h-4 w-4" aria-hidden="true" />Contents
        </button>
      </div>
    </section>
  );
}

function Contents({ onOpen }: { onOpen: (p: number) => void }) {
  return (
    <section className="px-6 py-8 sm:px-14 sm:py-12" aria-labelledby="journey-contents">
      <p className="font-sans text-[11px] font-semibold uppercase tracking-[0.25em] text-brand">The Journey to the ROF December Camp 2026</p>
      <h2 id="journey-contents" className="mt-2 text-3xl font-semibold text-brand-950 sm:text-4xl">Contents</h2>
      <ol className="mt-6 divide-y divide-dotted divide-slate-300">
        {JOURNEY_PAGES.map((p, i) => (
          <li key={p.slug}>
            <button type="button" onClick={() => onOpen(i + 2)} className="group flex w-full items-baseline gap-3 py-3 text-left">
              <span className="w-24 shrink-0 font-sans text-[11px] font-semibold uppercase tracking-wide text-slate-500 sm:w-32">{p.kicker}</span>
              <span className="flex-1 text-[17px] leading-snug text-slate-900 group-hover:text-brand group-hover:underline">{p.title}</span>
              <span className="font-sans text-xs tabular-nums text-slate-500">{i + 3}</span>
            </button>
          </li>
        ))}
      </ol>
    </section>
  );
}

function Chapter({ index }: { index: number }) {
  const p = JOURNEY_PAGES[index];
  if (!p) return null;
  const last = index === JOURNEY_PAGES.length - 1;
  return (
    <article className="px-6 py-8 sm:px-14 sm:py-12" aria-labelledby={`journey-${p.slug}`}>
      <p className="font-sans text-[11px] font-semibold uppercase tracking-[0.25em] text-brand">{p.kicker}</p>
      <h2 id={`journey-${p.slug}`} className="mt-2 text-[1.65rem] font-semibold leading-tight text-brand-950 sm:text-[2.1rem]">{p.title}</h2>
      <div aria-hidden="true" className="mt-4 h-0.5 w-16 bg-amber-400" />
      <div className="mt-6 space-y-4 text-[17px] leading-[1.7] text-slate-800 sm:text-[18px]">
        {p.blocks.map((b, i) => <Block key={i} b={b} />)}
      </div>
      {last && (
        <div className="mt-10 flex flex-col items-center gap-3 border-t border-slate-200 pt-8 text-center font-sans">
          <Image src="/logo.png" alt="" width={80} height={80} className="h-12 w-12 rounded-lg" />
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-brand-950">Rwanda Olympiad Foundation (ROF)</p>
          <p className="text-sm italic text-slate-600">{JOURNEY_MOTTO}</p>
          <Link href="/competitions/camp/december-2026" className="mt-2 inline-flex min-h-10 items-center rounded-lg bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-dark">See the December 2026 Camp List</Link>
        </div>
      )}
    </article>
  );
}

function Block({ b }: { b: JourneyBlock }): ReactNode {
  if ("p" in b) return <p>{b.p}</p>;
  if ("strong" in b) return <p className="font-semibold text-brand-950">{b.strong}</p>;
  if ("h" in b) return <h3 className="pt-2 text-xl font-semibold text-brand-900">{b.h}</h3>;
  if ("list" in b) {
    return (
      <ul className="space-y-1.5 pl-1">
        {b.list.map((li) => <li key={li} className="flex gap-3"><span aria-hidden="true" className="mt-[0.7em] h-1.5 w-1.5 shrink-0 rounded-full bg-brand" /><span>{li}</span></li>)}
      </ul>
    );
  }
  if ("stat" in b) {
    return <p className="inline-flex rounded-full bg-brand px-4 py-1.5 font-sans text-sm font-semibold text-white">{b.stat}</p>;
  }
  if ("callout" in b) {
    return <p className="rounded-r-lg border-l-4 border-amber-400 bg-amber-50 px-4 py-3 text-[16px] leading-relaxed text-slate-900">{b.callout}</p>;
  }
  if ("quote" in b) {
    return <blockquote className="border-y border-brand-200 py-4 text-center text-xl italic leading-snug text-brand-900 sm:text-2xl">“{b.quote}”</blockquote>;
  }
  if ("glance" in b) return <Glance />;
  if ("flow" in b) return <Flow />;
  return null;
}

/** Chapter 2: Round 1 → National Olympiad Teams, one step under the other. */
function Glance() {
  return (
    <ol className="space-y-0 rounded-xl border border-slate-200 bg-white p-3 font-sans sm:p-4">
      {JOURNEY_STAGES.map((s, i) => (
        <li key={s.stage} className="relative flex items-center gap-3 py-2">
          {i < JOURNEY_STAGES.length - 1 && <span aria-hidden="true" className="absolute left-[15px] top-9 h-[calc(100%-1.25rem)] w-0.5 bg-brand-200" />}
          <span className="relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand text-xs font-bold text-white">{i + 1}</span>
          <span className="min-w-0 flex-1 text-sm font-semibold leading-snug text-slate-900">{s.stage}</span>
          <span className={`shrink-0 text-right text-sm leading-snug ${/^\d/.test(s.students) ? "font-bold text-brand-900" : "max-w-[45%] text-xs text-slate-600"}`}>{s.students}</span>
        </li>
      ))}
    </ol>
  );
}

/** Chapter 6: Summer Camp → National Olympiad Teams, from all three disciplines to one. */
function Flow() {
  return (
    <ol className="space-y-1 font-sans">
      {JOURNEY_PROGRESSION.map((s, i) => (
        <li key={s.stage}>
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-brand">{s.stage}</p>
            <p className="mt-0.5 text-base font-bold text-slate-900">{s.focus}</p>
            <p className="mt-1 text-sm leading-relaxed text-slate-600">{s.detail}</p>
          </div>
          {i < JOURNEY_PROGRESSION.length - 1 && <ArrowDown aria-hidden="true" className="mx-auto my-1 h-5 w-5 text-brand-400" />}
        </li>
      ))}
    </ol>
  );
}
