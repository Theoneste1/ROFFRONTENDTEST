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
import { Newsreader, Playpen_Sans } from "next/font/google";
import { BookOpen, ChevronLeft, ChevronRight, Download, List } from "lucide-react";
import {
  JOURNEY_MOTTO, JOURNEY_PAGES, JOURNEY_PAGE_COUNT, JOURNEY_PROGRESSION, JOURNEY_STAGES, JOURNEY_SUBTITLE, JOURNEY_TAGLINE, JOURNEY_TITLE,
  JOURNEY_PHOTO_ALT, journeyHashOf, journeyPageFromHash, journeyRoster, type JourneyBlock, type JourneyPhoto, type JourneySubject,
} from "@/lib/camp/journey-2026";
import PublicCompetitionsHeader from "@/app/components/competitions/PublicCompetitionsHeader";
import { usePublicCampList } from "@/lib/queries/public-camp-list";
/** The PDF route (lib/camp/journey-pdf.tsx renders it on the server). */
const JOURNEY_PDF_HREF = "/competitions/camp/journey-2026-pdf";

const serif = Newsreader({ subsets: ["latin"], weight: ["400", "500", "600"], style: ["normal", "italic"], display: "swap" });
/** The notebook pages' writing: Playpen Sans, a neat and easy-to-read handwriting (owner 2026-12-22). */
const hand = Playpen_Sans({ subsets: ["latin"], weight: ["400", "600"], display: "swap" });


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
        <p className="mt-4 text-center font-sans">
          <a href={JOURNEY_PDF_HREF} download className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold text-brand shadow-sm hover:bg-brand-50">
            <Download className="h-4 w-4" aria-hidden="true" />Download the book as a PDF
          </a>
        </p>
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
      <Image src="/home/december-camp-cover.jpg" alt="" width={1478} height={831} priority sizes="(min-width: 768px) 768px, 100vw" className="absolute inset-0 -z-20 h-full w-full object-cover object-top" />
      <div aria-hidden="true" className="absolute inset-0 -z-10 bg-gradient-to-b from-brand-950/50 via-brand/60 to-brand-950/95" />
      <div className="flex items-center gap-3 font-sans">
        <Image src="/logo.png" alt="" width={80} height={80} className="h-12 w-12 rounded-full object-cover ring-2 ring-white" />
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
        {/* Owner 2026-12-22: the whole book as a PDF, for anyone who wants to keep or print it. */}
        <a href={JOURNEY_PDF_HREF} download className="inline-flex min-h-11 items-center gap-2 rounded-lg px-3 text-sm font-semibold text-white underline-offset-4 hover:underline">
          <Download className="h-4 w-4" aria-hidden="true" />Download PDF
        </a>
      </div>
    </section>
  );
}

/**
 * The notebook pages (owner 2026-12-22, from a photo of a handwritten page): off-white paper, grey ruled lines every
 * 34px, a red margin with the chapter written in it, and blue-ink handwriting (Playpen Sans) sitting on the lines. Everything is
 * built from whole 34px lines (globals.css: .journey-paper) so every word stays on a line.
 */
const LINE = "leading-[34px]";

/** "Chapter 3 · Stage 1" → "Ch. 3" in the margin; "About" stays. */
function marginLabel(kicker: string): string {
  const m = /^Chapter (\d+)/.exec(kicker);
  return m ? `Ch. ${m[1]}:` : `${kicker}:`;
}

function Paper({ label, labelledBy, children }: { label?: string; labelledBy: string; children: ReactNode }) {
  return (
    <section className={`journey-paper relative py-[34px] pl-[52px] pr-5 sm:pl-[118px] sm:pr-12 ${hand.className}`} aria-labelledby={labelledBy}>
      <div aria-hidden="true" className="journey-margin" />
      {/* Owner 2026-12-22: the ROF logo at the head of every page, on the first line. */}
      <div className={`flex h-[34px] items-center justify-between gap-2 text-[15px] opacity-90 ${LINE}`}>
        <span className="flex items-center gap-2">
          <Image src="/logo.png" alt="" width={56} height={56} className="h-7 w-7 rounded-full object-cover ring-[1.5px] ring-current ring-offset-1 ring-offset-[#f8f7f3]" />
          <span>Rwanda Olympiad Foundation</span>
        </span>
        <span className="hidden sm:inline">December Camp 2026</span>
      </div>
      {label && <p aria-hidden="true" className={`absolute left-3 top-[102px] hidden w-[92px] text-right text-[17px] sm:block ${LINE}`}>{label}</p>}
      <div className="mt-[34px]">{children}</div>
    </section>
  );
}

function Contents({ onOpen }: { onOpen: (p: number) => void }) {
  return (
    <Paper labelledBy="journey-contents">
      <p className={`text-[14px] uppercase tracking-[0.15em] opacity-75 ${LINE}`}>The Journey to the ROF December Camp 2026</p>
      <h2 id="journey-contents" className={`text-[28px] font-semibold ${LINE}`}>Contents</h2>
      <ol className="mt-[34px]">
        {JOURNEY_PAGES.map((p, i) => (
          <li key={p.slug}>
            <button type="button" onClick={() => onOpen(i + 2)} className={`group flex w-full items-baseline gap-2 text-left text-[17px] ${LINE}`}>
              <span className="w-14 shrink-0 sm:w-16">{/^Chapter (\d+)/.exec(p.kicker)?.[1] ?? "–"}</span>
              <span className="flex-1 group-hover:underline">{p.title}</span>
              <span className="shrink-0 pl-2">{i + 3}</span>
            </button>
          </li>
        ))}
      </ol>
    </Paper>
  );
}

function Chapter({ index }: { index: number }) {
  const p = JOURNEY_PAGES[index];
  if (!p) return null;
  const last = index === JOURNEY_PAGES.length - 1;
  return (
    <Paper label={marginLabel(p.kicker)} labelledBy={`journey-${p.slug}`}>
      <ChapterPhoto photo={p.photo} />
      <p className={`text-[14px] uppercase tracking-[0.15em] opacity-75 ${LINE}`}>{p.kicker}</p>
      <h2 id={`journey-${p.slug}`} className={`text-[24px] font-semibold sm:text-[28px] ${LINE}`}>{p.title}</h2>
      <div className={`mt-[34px] space-y-[34px] text-[17px] sm:text-[18px] ${LINE}`}>
        {p.blocks.map((b, i) => <Block key={i} b={b} />)}
      </div>
      {last && (
        <div className={`mt-[34px] text-center text-[17px] ${LINE}`}>
          <p>Rwanda Olympiad Foundation (ROF)</p>
          <p className="opacity-80">{JOURNEY_MOTTO}</p>
          <p className="mt-[34px]"><Link href="/competitions/camp/december-2026" className="underline decoration-2 underline-offset-4 hover:opacity-80">See the December 2026 Camp List →</Link></p>
        </div>
      )}
    </Paper>
  );
}

/** The chapter's photo in ROF blue (owner 2026-12-22): whole ruled lines tall (5 on phones, 7 on computers). */
function ChapterPhoto({ photo }: { photo: JourneyPhoto }) {
  return (
    <figure className="relative mb-[34px] h-[170px] overflow-hidden rounded-xl shadow-sm sm:h-[238px]">
      <Image src={`/home/${photo}.jpg`} alt={JOURNEY_PHOTO_ALT[photo]} width={1920} height={1080} sizes="(min-width: 768px) 640px, 100vw" className="absolute inset-0 h-full w-full object-cover" />
      <div aria-hidden="true" className="absolute inset-0 bg-brand mix-blend-multiply opacity-50" />
      <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-brand-950/30 to-transparent" />
    </figure>
  );
}

function Block({ b }: { b: JourneyBlock }): ReactNode {
  if ("p" in b) return <p>{b.p}</p>;
  if ("strong" in b) return <p className="font-bold">{b.strong}</p>;
  if ("h" in b) return <h3 className="text-[20px] font-semibold">{b.h}</h3>;
  if ("list" in b) {
    return (
      <ul>
        {b.list.map((li) => <li key={li} className="flex gap-2"><span aria-hidden="true">–</span><span>{li}</span></li>)}
      </ul>
    );
  }
  if ("stat" in b) return <p><span className="journey-ink-box">{b.stat}</span></p>;
  if ("callout" in b) return <p><mark className="journey-highlight">{b.callout}</mark></p>;
  if ("quote" in b) return <p className="text-center text-[20px] font-semibold">“{b.quote}”</p>;
  if ("glance" in b) return <Glance />;
  if ("flow" in b) return <Flow />;
  if ("roster" in b) return <Roster subject={b.roster} />;
  if ("gallery" in b) {
    return (
      <div className="grid grid-cols-2 gap-2 sm:gap-3">
        {b.gallery.map((ph) => (
          <figure key={ph} className="relative h-[102px] overflow-hidden rounded-lg shadow-sm sm:h-[170px]">
            <Image src={`/home/${ph}.jpg`} alt={JOURNEY_PHOTO_ALT[ph]} width={1842} height={830} sizes="(min-width: 768px) 320px, 50vw" className="absolute inset-0 h-full w-full object-cover" />
            <div aria-hidden="true" className="absolute inset-0 bg-brand mix-blend-multiply opacity-50" />
          </figure>
        ))}
      </div>
    );
  }
  return null;
}

/** One camp's selected students, live from the public camp list: "1. Name — School · S4", one per line. */
function Roster({ subject }: { subject: JourneySubject }) {
  const list = usePublicCampList(2026);
  if (list.isPending) return <p className="opacity-70">Loading the students…</p>;
  if (list.isError) return <p>The list could not be loaded just now. You can also see it on the <Link href="/competitions/camp/december-2026" className="underline">December 2026 Camp List</Link>.</p>;
  const rows = journeyRoster(list.data.students, subject);
  if (rows.length === 0) return <p className="opacity-70">The list will appear here once the students are announced.</p>;
  return (
    <ol data-testid={`journey-roster-${subject.toLowerCase()}`}>
      {rows.map((r, i) => (
        <li key={r.name} className="flex gap-2">
          <span className="w-8 shrink-0 text-right">{i + 1}.</span>
          {/* Phones: the school on the next line; computers: on the same line. */}
          <span className="min-w-0">
            <span className="font-semibold">{r.name}</span>
            {(r.school || r.level) && (
              <span className="block text-[0.9em] opacity-80 sm:inline">
                <span className="hidden sm:inline"> — </span>{[r.school, r.level].filter(Boolean).join(" · ")}
              </span>
            )}
          </span>
        </li>
      ))}
    </ol>
  );
}

/** Chapter 2: written as numbered lines with dotted leaders to the number of students. */
function Glance() {
  return (
    <ol>
      {JOURNEY_STAGES.map((s, i) => (
        <li key={s.stage}>
          {/^\d/.test(s.students) ? (
            <p className="flex items-baseline gap-2">
              <span className="w-6 shrink-0">{i + 1}.</span>
              <span className="min-w-0">{s.stage}</span>
              <span aria-hidden="true" className="journey-leader min-w-4 flex-1" />
              <span className="shrink-0 font-bold">{s.students}</span>
            </p>
          ) : (
            <>
              <p className="flex items-baseline gap-2"><span className="w-6 shrink-0">{i + 1}.</span><span>{s.stage}</span></p>
              <p className="pl-8 text-[16px] opacity-85">→ {s.students}</p>
            </>
          )}
        </li>
      ))}
    </ol>
  );
}

/** Chapter 6: each stage on its lines, an arrow line between them. */
function Flow() {
  return (
    <ol>
      {JOURNEY_PROGRESSION.map((s, i) => (
        <li key={s.stage}>
          <p><span className="font-bold underline decoration-1 underline-offset-[6px]">{s.stage}</span> — {s.focus}</p>
          <p className="pl-4 text-[16px] opacity-90">{s.detail}</p>
          {i < JOURNEY_PROGRESSION.length - 1 && <p aria-hidden="true" className="pl-4">↓</p>}
        </li>
      ))}
    </ol>
  );
}
