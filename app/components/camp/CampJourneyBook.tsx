"use client";

/**
 * "The Journey to the ROF December Camp 2026" as a book (owner 2026-12-22): a cover, the contents, then one chapter per
 * page. Turn the page with Next / Previous, a swipe on phones or the arrow keys; each page has its own address
 * (#round-1…) so a chapter can be shared. Owner 2026-12-23: the pages open like a book — Next lifts the page from the
 * spine and turns it over onto the next one; Previous turns the page before back in (globals.css: .journey-turn-*;
 * the site's CSP blocks inline styles). No turn when the reader asks for less motion.
 */
import { Fragment, useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import Image from "@/app/components/ui/Image";
import Link from "next/link";
import { Newsreader, Playpen_Sans } from "next/font/google";
import { BookOpen, CalendarDays, ChevronLeft, ChevronRight, Download, List } from "lucide-react";
import {
  JOURNEY_MOTTO, JOURNEY_PAGES, JOURNEY_PAGE_COUNT, JOURNEY_PROGRESSION, JOURNEY_STAGES, JOURNEY_SUBTITLE, JOURNEY_TAGLINE, JOURNEY_TITLE,
  JOURNEY_PHOTO_ALT, JOURNEY_LINKS, LIST_PAGE_SIZE, journeyHashOf, journeyPageFromHash, journeyPhotoSlot, journeyRoster, type JourneyBlock, type JourneyPhoto, type JourneySubject,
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
  /** A page being turned: the page it turns from and the way it turns (cleared when the turn ends). */
  const [turn, setTurn] = useState<{ from: number; dir: "next" | "prev"; id: number } | null>(null);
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
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    setPage((cur) => {
      if (next === cur) return cur;
      setTurn(still ? null : { from: cur, dir: next > cur ? "next" : "prev", id: Date.now() });
      return next;
    });
    const hash = journeyHashOf(next);
    window.history.replaceState(null, "", `${window.location.pathname}${window.location.search}${hash}`);
    // Back to the top of the book first, so the reader sees the page turn (no slow scroll).
    const box = top.current;
    if (box && box.getBoundingClientRect().top < 0) box.scrollIntoView({ block: "start" });
  }, []);

  // A turn always ends, even if the browser skips the animation's end event.
  useEffect(() => {
    if (!turn) return;
    const t = window.setTimeout(() => setTurn(null), 1200);
    return () => window.clearTimeout(t);
  }, [turn]);

  const pageAt = (p: number) => (p === 0 ? <Cover onRead={() => go(2)} onContents={() => go(1)} /> : p === 1 ? <Contents onOpen={go} /> : <Chapter index={p - 2} />);
  // Next: the new page waits underneath while the current one turns away. Previous: the page before turns back in
  // over the current one.
  const under = turn?.dir === "prev" ? turn.from : page;
  const turning = turn ? (turn.dir === "next" ? turn.from : page) : null;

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
          <div className="journey-stage relative">
            <div key={`page-${under}`}>{pageAt(under)}</div>
            {turn && turning !== null && (
              <div key={turn.id} aria-hidden="true" inert className={`journey-turn journey-turn-${turn.dir}`} onAnimationEnd={(e) => { if (e.target === e.currentTarget) setTurn(null); }}>
                {pageAt(turning)}
              </div>
            )}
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

/** The cover (owner's design 2026-12-22): a white header with the ROF logo, the team photo in full colour, the title and the ROF pillars. */
function Cover({ onRead, onContents }: { onRead: () => void; onContents: () => void }) {
  return (
    <section className="bg-white font-sans" aria-labelledby="journey-title">
      <header className="flex items-center justify-between gap-3 border-b border-slate-200 px-5 py-4 sm:px-8">
        <div className="flex items-center gap-2.5">
          <Image src="/logo.png" alt="" width={80} height={80} className="h-9 w-9 rounded-full object-cover" />
          <div className="leading-tight">
            <p className="text-sm font-bold uppercase tracking-wide text-brand-800">Rwanda Olympiad</p>
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-slate-500">Foundation</p>
          </div>
        </div>
        <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-brand-100 px-3 py-1 text-xs font-semibold text-brand-800">
          <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />December Camp 2026
        </span>
      </header>
      <div className="overflow-hidden border-b border-slate-200 bg-slate-100">
        <Image src="/home/december-camp-cover.jpg" alt="Rwanda Olympiad Foundation students holding the flag of Rwanda" width={1478} height={831} priority sizes="(min-width: 768px) 768px, 100vw" className="h-60 w-full scale-[1.03] object-cover sm:h-80" />
      </div>
      <div className="flex flex-col gap-5 p-5 sm:p-8">
        <div className="flex flex-col gap-2.5">
          <span className="w-fit rounded-full bg-brand-100 px-3 py-1 text-xs font-semibold text-brand-800">56,000+ Students Nationwide</span>
          <h1 id="journey-title" className="text-2xl font-bold leading-tight text-brand-800 sm:text-3xl">{JOURNEY_TITLE}</h1>
          <h2 className="text-sm font-bold leading-snug text-slate-900 sm:text-base">{JOURNEY_SUBTITLE}</h2>
          <p className="text-[13px] leading-relaxed text-slate-600">{JOURNEY_TAGLINE}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={onRead} className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-brand px-5 text-sm font-semibold text-white shadow-sm hover:bg-brand-dark">
            <BookOpen className="h-4 w-4" aria-hidden="true" />Start reading
          </button>
          <button type="button" onClick={onContents} className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-slate-300 bg-white px-5 text-sm font-semibold text-brand hover:bg-brand-50">
            <List className="h-4 w-4" aria-hidden="true" />Contents
          </button>
          {/* Owner 2026-12-22: the whole book as a PDF, for anyone who wants to keep or print it. */}
          <a href={JOURNEY_PDF_HREF} download className="inline-flex min-h-11 items-center gap-2 rounded-lg px-3 text-sm font-semibold text-brand underline-offset-4 hover:underline">
            <Download className="h-4 w-4" aria-hidden="true" />Download PDF
          </a>
        </div>
        <footer className="flex flex-col gap-3 border-t border-slate-200 pt-4">
          <div className="grid grid-cols-3 gap-2">
            {["Identifying Talent", "Nurturing Excellence", "Representing Rwanda"].map((p) => (
              <span key={p} className="rounded-md bg-slate-50 px-2 py-2 text-center text-[11px] font-semibold leading-tight text-brand-800 sm:text-xs">{p}</span>
            ))}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-slate-900">Rwanda Olympiad Foundation (ROF)</span>
            <span className="text-slate-500">Math · Physics · Computing</span>
          </div>
        </footer>
      </div>
    </section>
  );
}

/**
 * The notebook pages (owner 2026-12-22, from a photo of a handwritten page): off-white paper, grey ruled lines every
 * 28px, a red margin with the chapter written in it, and blue-ink handwriting (Playpen Sans) sitting on the lines. Everything is
 * built from whole 28px lines (globals.css: .journey-paper) so every word stays on a line.
 */
const LINE = "leading-[28px]";

/** "Chapter 3 · Stage 1" → "Ch. 3" in the margin; "About" stays. */
function marginLabel(kicker: string): string {
  if (!kicker) return ""; // the Message to the Students is a letter: no chapter (owner 2026-12-23)
  const m = /^Chapter (\d+)/.exec(kicker);
  return m ? `Ch. ${m[1]}:` : `${kicker}:`;
}

function Paper({ label, labelledBy, children }: { label?: string; labelledBy: string; children: ReactNode }) {
  return (
    <section className={`journey-paper relative py-[28px] pl-[52px] pr-5 sm:pl-[118px] sm:pr-12 ${hand.className}`} aria-labelledby={labelledBy}>
      <div aria-hidden="true" className="journey-margin" />
      {/* Owner 2026-12-22: the ROF logo at the head of every page, on the first line. */}
      <div className={`flex h-[28px] items-center justify-between gap-2 whitespace-nowrap text-[11.5px] opacity-90 ${LINE}`}>
        <span className="flex items-center gap-2">
          <Image src="/logo.png" alt="" width={56} height={56} className="h-6 w-6 rounded-full object-cover ring-[1.5px] ring-current ring-offset-1 ring-offset-[#f8f7f3]" />
          <span>Rwanda Olympiad Foundation</span>
        </span>
        <span className="hidden sm:inline">December Camp 2026</span>
      </div>
      {label && <p aria-hidden="true" className={`absolute left-3 top-[84px] hidden w-[92px] text-right text-[14px] sm:block ${LINE}`}>{label}</p>}
      <div className="mt-[28px]">{children}</div>
    </section>
  );
}

function Contents({ onOpen }: { onOpen: (p: number) => void }) {
  return (
    <Paper labelledBy="journey-contents">
      <p className={`text-[10.5px] uppercase tracking-[0.15em] opacity-75 ${LINE}`}>The Journey to the ROF December Camp 2026</p>
      <h2 id="journey-contents" className={`text-[19px] font-semibold ${LINE}`}>Contents</h2>
      <ol className="mt-[28px]">
        {JOURNEY_PAGES.map((p, i) => (
          <li key={p.slug}>
            <button type="button" onClick={() => onOpen(i + 2)} className={`group flex w-full items-baseline gap-2 text-left text-[14px] ${LINE}`}>
              <span className="w-14 shrink-0 sm:w-16">{/^Chapter (\d+)/.exec(p.kicker)?.[1] ?? (p.kicker ? "–" : "")}</span>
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
      {p.kicker && <p className={`text-[10.5px] uppercase tracking-[0.15em] opacity-75 ${LINE}`}>{p.kicker}</p>}
      <h2 id={`journey-${p.slug}`} className={`text-[17px] font-semibold sm:text-[19px] ${LINE}`}>{p.title}</h2>
      <div className={`mt-[28px] space-y-[28px] text-[14px] ${LINE}`}>
        {p.blocks.map((b, i) => (
          <Fragment key={i}>
            {p.photo && i === journeyPhotoSlot(p.blocks) && <ChapterPhoto photo={p.photo} />}
            <Block b={b} />
          </Fragment>
        ))}
      </div>
      {last && (
        <div className={`mt-[28px] text-center text-[14px] ${LINE}`}>
          <p>Rwanda Olympiad Foundation (ROF)</p>
          <p className="opacity-80">{JOURNEY_MOTTO}</p>
          <p className="mt-[28px]"><Link href="/competitions/camp/december-2026" className="underline decoration-2 underline-offset-4 hover:opacity-80">See the December 2026 Camp List →</Link></p>
        </div>
      )}
    </Paper>
  );
}

/**
 * A photo in ROF blue with its caption (owner 2026-12-22): a blue cover over the photo and a band of ROF blue across the
 * bottom with a short line ("Round 1: students writing at one of the schools"). Whole ruled lines tall.
 */
function PhotoCard({ photo, small = false }: { photo: JourneyPhoto; small?: boolean }) {
  return (
    <figure className={`relative overflow-hidden rounded-xl shadow-sm ${small ? "h-[112px] sm:h-[140px]" : "h-[168px] sm:h-[196px]"}`}>
      <Image src={`/home/${photo}.jpg`} alt={JOURNEY_PHOTO_ALT[photo]} width={1478} height={831} sizes={small ? "(min-width: 768px) 320px, 50vw" : "(min-width: 768px) 640px, 100vw"} className="absolute inset-0 h-full w-full object-cover" />
      <div aria-hidden="true" className="absolute inset-0 bg-brand mix-blend-multiply opacity-40" />
      <figcaption className={`absolute inset-x-0 bottom-0 bg-gradient-to-t from-brand-900/95 via-brand-800/85 to-brand-800/0 font-sans font-semibold leading-snug text-white ${small ? "px-2.5 pb-2 pt-6 text-[11px] sm:text-xs" : "px-4 pb-3 pt-8 text-[13px] sm:text-sm"}`}>
        <span aria-hidden="true" className="mr-1.5 inline-block h-2 w-2 rounded-full bg-amber-400 align-middle" />
        {JOURNEY_PHOTO_ALT[photo]}
      </figcaption>
    </figure>
  );
}

function ChapterPhoto({ photo }: { photo: JourneyPhoto }) {
  return <PhotoCard photo={photo} />;
}

function Block({ b }: { b: JourneyBlock }): ReactNode {
  if ("p" in b) return <p>{b.p}</p>;
  if ("strong" in b) return <p className="font-bold">{b.strong}</p>;
  if ("h" in b) return <h3 className="text-[15.5px] font-semibold">{b.h}</h3>;
  if ("list" in b) {
    return (
      <ul>
        {b.list.map((li) => <li key={li} className="flex gap-2"><span aria-hidden="true">–</span><span>{li}</span></li>)}
      </ul>
    );
  }
  if ("stat" in b) return <p><span className="journey-ink-box">{b.stat}</span></p>;
  if ("callout" in b) return <p><mark className="journey-highlight">{b.callout}</mark></p>;
  if ("quote" in b) return <p className="text-center text-[15.5px] font-semibold">“{b.quote}”</p>;
  if ("glance" in b) return <Glance />;
  if ("flow" in b) return <Flow />;
  if ("roster" in b) return <Roster subject={b.roster} />;
  if ("signature" in b) {
    return (
      <div className="text-right">
        <p className="text-[0.9em] opacity-80">With best wishes,</p>
        <p className="text-[1.25em] font-semibold">{b.signature.name}</p>
        <p className="text-[0.9em] opacity-80">{b.signature.org}</p>
      </div>
    );
  }
  if ("links" in b) {
    return (
      <ul>
        {JOURNEY_LINKS.map((l) => (
          <li key={l.href} className="flex gap-2"><span aria-hidden="true">→</span><Link href={l.href} className="underline underline-offset-4 hover:opacity-80">{l.label}</Link></li>
        ))}
      </ul>
    );
  }
  if ("figure" in b) return <PhotoCard photo={b.figure} />;
  if ("gallery" in b) {
    return (
      <div className="grid grid-cols-2 gap-2 sm:gap-3">
        {b.gallery.map((ph) => <PhotoCard key={ph} photo={ph} small />)}
      </div>
    );
  }
  return null;
}

/** One camp's selected students, live from the public camp list, 15 at a time with Previous / Next (owner 2026-12-23). */
function Roster({ subject }: { subject: JourneySubject }) {
  const list = usePublicCampList(2026);
  const [page, setPage] = useState(0);
  if (list.isPending) return <p className="opacity-70">Loading the students…</p>;
  if (list.isError) return <p>The list could not be loaded just now. You can also see it on the <Link href="/competitions/camp/december-2026" className="underline">December 2026 Camp List</Link>.</p>;
  const rows = journeyRoster(list.data.students, subject);
  if (rows.length === 0) return <p className="opacity-70">The list will appear here once the students are announced.</p>;
  const pages = Math.ceil(rows.length / LIST_PAGE_SIZE);
  const current = Math.min(page, pages - 1);
  const start = current * LIST_PAGE_SIZE;
  return (
    <div>
      <ol data-testid={`journey-roster-${subject.toLowerCase()}`}>
        {rows.slice(start, start + LIST_PAGE_SIZE).map((r, i) => (
          <li key={r.name} className="flex gap-2">
            <span className="w-8 shrink-0 text-right">{start + i + 1}.</span>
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
      {pages > 1 && (
        <p className="flex items-center justify-between gap-2">
          <button type="button" onClick={() => setPage(current - 1)} disabled={current === 0} className="underline underline-offset-4 disabled:no-underline disabled:opacity-30">‹ Previous</button>
          <span className="text-[0.9em] opacity-75">Students {start + 1}–{Math.min(start + LIST_PAGE_SIZE, rows.length)} of {rows.length}</span>
          <button type="button" onClick={() => setPage(current + 1)} disabled={current >= pages - 1} className="underline underline-offset-4 disabled:no-underline disabled:opacity-30">Next ›</button>
        </p>
      )}
      <p><Link href="/competitions/camp/december-2026" className="font-semibold underline underline-offset-4">See the full December 2026 Camp List →</Link></p>
    </div>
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
              <p className="pl-8 text-[13px] opacity-85">→ {s.students}</p>
            </>
          )}
        </li>
      ))}
    </ol>
  );
}

/** Chapter 7: each stage on its lines, an arrow line between them. */
function Flow() {
  return (
    <ol>
      {JOURNEY_PROGRESSION.map((s, i) => (
        <li key={s.stage}>
          <p><span className="font-bold underline decoration-1 underline-offset-[6px]">{s.stage}</span> — {s.focus}</p>
          <p className="pl-4 text-[13px] opacity-90">{s.detail}</p>
          {i < JOURNEY_PROGRESSION.length - 1 && <p aria-hidden="true" className="pl-4">↓</p>}
        </li>
      ))}
    </ol>
  );
}
