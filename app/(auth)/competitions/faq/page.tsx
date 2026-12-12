import type { Metadata } from "next";
import Link from "next/link";
import Image from "@/app/components/ui/Image";
import { ChevronDown } from "lucide-react";
import FaqControls from "./FaqControls";
import type { ReactNode } from "react";
import { FAQ_PATH, ROC_FAQ, ROC_FAQ_INTRO, ROC_FAQ_TITLE, ROC_ROUNDS, type FaqBlock, type FaqInline } from "@/lib/site/roc-faq";

export const metadata: Metadata = {
  title: "ROC 2027 Q&A",
  description: "Questions and answers about the Rwanda Olympiad Competition 2027: eligibility, rounds and dates, registration, support, resources and contacts.",
  alternates: { canonical: FAQ_PATH },
  openGraph: {
    title: "Rwanda Olympiad Competition 2027: questions and answers",
    description: "Who can take part, the round dates, how schools register, support for schools and teachers, and who to contact.",
    url: FAQ_PATH,
  },
};

const LINK = "font-medium text-brand underline decoration-brand/30 underline-offset-2 break-words hover:decoration-brand";

function Inline({ part }: { part: FaqInline }) {
  if (typeof part === "string") return <>{part}</>;
  if (part.href.startsWith("/")) return <Link href={part.href} className={LINK}>{part.text}</Link>;
  return <a href={part.href} target="_blank" rel="noopener noreferrer" className={LINK}>{part.text}</a>;
}

function Parts({ parts }: { parts: FaqInline[] }) {
  return <>{parts.map((p, i) => <Inline key={i} part={p} />)}</>;
}

function Block({ block }: { block: FaqBlock }): ReactNode {
  switch (block.kind) {
    case "p":
      return <p><Parts parts={block.parts} /></p>;
    case "list":
      return (
        <ul className="list-disc space-y-1 pl-5 marker:text-brand/60">
          {block.items.map((item, i) => <li key={i}><Parts parts={item} /></li>)}
        </ul>
      );
    case "table":
      return (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-[13px]">
            <thead>
              <tr>{block.head.map((h) => <th key={h} className="border-b border-slate-200 px-3 py-2 text-[11px] font-bold uppercase tracking-wider text-slate-500">{h}</th>)}</tr>
            </thead>
            <tbody>
              {block.rows.map((row) => (
                <tr key={row.join("|")}>
                  {row.map((cell, i) => <td key={i} className={`border-b border-slate-100 px-3 py-2 align-top ${i === 0 ? "whitespace-nowrap font-semibold text-slate-900" : cell.length <= 12 ? "whitespace-nowrap" : ""}`}>{cell}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    case "defs":
      return (
        <dl className="space-y-3">
          {block.items.map((d) => (
            <div key={d.term} className="sm:grid sm:grid-cols-[7rem_1fr] sm:gap-3">
              <dt className="font-bold text-brand">{d.term}</dt>
              <dd>{d.text}</dd>
            </div>
          ))}
        </dl>
      );
    case "contact":
      return (
        <div className="rounded-xl bg-brand/5 px-4 py-3 ring-1 ring-brand/10">
          <p className="font-semibold text-slate-900">{block.title}</p>
          {block.lines.map((l) => <p key={l} className="break-words select-all">{l}</p>)}
        </div>
      );
  }
}

/** Public: the Rwanda Olympiad Competition 2027 questions and answers (owner 2026-12-11), linked from the home page footer. */
export default function RocFaqPage() {
  return (
    <article className="text-sm leading-relaxed text-slate-700" data-testid="roc-faq">
      {/* The introduction over a photograph of a ROC exam hall (owner 2026-12-11), under an overlay in the logo's colour. */}
      <header className="relative overflow-hidden rounded-2xl bg-brand-deep text-white" data-testid="roc-faq-intro">
        <Image
          src="/home/roc-exam-hall.jpg"
          alt=""
          width={1600}
          height={900}
          sizes="(min-width: 1024px) 720px, 100vw"
          priority
          className="absolute inset-0 h-full w-full object-cover object-[50%_40%]"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-brand-deep/[0.88] via-brand-deep/[0.66] to-brand/[0.3]" aria-hidden="true" />
        <div className="relative px-5 py-6 sm:px-7 sm:py-8">
          <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-amber-300">Rwanda Olympiad Competition</p>
          <h1 className="mt-1 text-balance text-2xl font-extrabold tracking-tight drop-shadow-sm">{ROC_FAQ_TITLE}</h1>
          <div className="mt-3 space-y-2 text-white/90">
            {ROC_FAQ_INTRO.map((t) => <p key={t}>{t}</p>)}
          </div>
          <div className="mt-5 flex flex-wrap items-center gap-4">
            <Link href="/competitions/register" className="inline-flex items-center rounded-lg bg-white px-4 py-2 text-sm font-semibold text-brand hover:bg-blue-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-white">
              Register your school
            </Link>
            <Link href="/competitions/check" className="text-sm font-semibold text-white underline-offset-2 hover:underline">Check registered schools</Link>
          </div>
        </div>
      </header>

      <ol className="mt-5 grid gap-2 sm:grid-cols-3" aria-label="Round dates">
        {ROC_ROUNDS.map((r) => (
          <li key={r.round} className="rounded-xl px-4 py-3 ring-1 ring-slate-200">
            <p className="text-[11px] font-bold uppercase tracking-wider text-brand">{r.round}</p>
            <p className="text-[15px] font-bold text-slate-900">{r.date}</p>
            <p className="text-xs text-slate-500">{r.format} · {r.place}</p>
          </li>
        ))}
      </ol>

      {/* The questions (owner 2026-12-11): click a question to read its answer. Native <details>, so it works without JavaScript. */}
      <section className="mt-6" aria-labelledby="roc-faq-questions">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 id="roc-faq-questions" className="text-lg font-extrabold tracking-tight text-slate-900">Questions</h2>
            <p className="text-xs text-slate-500">Click a question to see its answer.</p>
          </div>
          <FaqControls />
        </div>
        <div className="mt-3 space-y-2">
          {ROC_FAQ.map((f, i) => (
            <details key={f.id} id={f.id} data-faq-item className="group scroll-mt-20 rounded-xl bg-white ring-1 ring-slate-200 transition-shadow open:shadow-sm open:ring-brand/30">
              <summary className="flex cursor-pointer list-none items-center gap-3 rounded-xl px-3 py-3 hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 sm:px-4 [&::-webkit-details-marker]:hidden">
                <span className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full bg-brand/10 text-xs font-extrabold text-brand tabular-nums group-open:bg-brand group-open:text-white" aria-hidden="true">{i + 1}</span>
                <span className="min-w-0 flex-1 text-balance text-[15px] font-normal leading-snug text-slate-800 group-open:font-bold group-open:text-slate-900"><span className="sr-only">{i + 1}. </span>{f.question}</span>
                <ChevronDown className="h-5 w-5 flex-shrink-0 text-slate-400 transition-transform group-open:rotate-180 group-open:text-brand motion-reduce:transition-none" aria-hidden="true" />
              </summary>
              <div className="space-y-2.5 px-3 pb-4 pl-[3.25rem] sm:px-4 sm:pl-[3.5rem]">
                {f.blocks.map((b, j) => <Block key={j} block={b} />)}
              </div>
            </details>
          ))}
        </div>
      </section>

      <p className="mt-5 border-t border-slate-200 pt-4 text-xs font-bold uppercase tracking-wider text-slate-900">Rwanda Olympiad Foundation</p>
    </article>
  );
}
