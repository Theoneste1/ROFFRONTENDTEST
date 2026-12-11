import type { Metadata } from "next";
import Link from "next/link";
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
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr>{block.head.map((h) => <th key={h} className="border-b border-slate-200 px-3 py-2 text-[11px] font-bold uppercase tracking-wider text-slate-500">{h}</th>)}</tr>
            </thead>
            <tbody>
              {block.rows.map((row) => (
                <tr key={row.join("|")}>
                  {row.map((cell, i) => <td key={i} className={`border-b border-slate-100 px-3 py-2 align-top ${i === 0 ? "whitespace-nowrap font-semibold text-slate-900" : ""}`}>{cell}</td>)}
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
          {block.lines.map((l) => <p key={l} className="break-words select-all tabular-nums">{l}</p>)}
        </div>
      );
  }
}

/** Public: the Rwanda Olympiad Competition 2027 questions and answers (owner 2026-12-11), linked from the home page footer. */
export default function RocFaqPage() {
  return (
    <article className="text-[15px] leading-relaxed text-slate-700" data-testid="roc-faq">
      <p className="text-xs font-bold uppercase tracking-[0.12em] text-brand">Rwanda Olympiad Competition</p>
      <h1 className="mt-1 text-balance text-3xl font-extrabold tracking-tight text-slate-900">{ROC_FAQ_TITLE}</h1>
      <div className="mt-4 space-y-3">
        {ROC_FAQ_INTRO.map((t) => <p key={t}>{t}</p>)}
      </div>

      <div className="mt-6 flex flex-wrap items-center gap-3">
        <Link href="/competitions/register" className="inline-flex items-center rounded-lg bg-brand px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-deep focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/40">
          Register your school
        </Link>
        <Link href="/competitions/check" className="text-sm font-semibold text-brand hover:underline">Check a registration</Link>
      </div>

      <ol className="mt-6 grid gap-2 sm:grid-cols-3" aria-label="Round dates">
        {ROC_ROUNDS.map((r) => (
          <li key={r.round} className="rounded-xl px-4 py-3 ring-1 ring-slate-200">
            <p className="text-[11px] font-bold uppercase tracking-wider text-brand">{r.round}</p>
            <p className="font-bold text-slate-900">{r.date}</p>
            <p className="text-sm text-slate-500">{r.format} · {r.place}</p>
          </li>
        ))}
      </ol>

      <nav className="mt-8 border-y border-slate-200 py-4" aria-label="Questions">
        <h2 className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Questions</h2>
        <ol className="mt-2 list-decimal gap-x-8 pl-5 text-sm sm:columns-2">
          {ROC_FAQ.map((f) => (
            <li key={f.id} className="break-inside-avoid py-0.5">
              <a href={`#${f.id}`} className="text-slate-700 hover:text-brand hover:underline">{f.short}</a>
            </li>
          ))}
        </ol>
      </nav>

      <div className="divide-y divide-slate-200">
        {ROC_FAQ.map((f, i) => (
          <section key={f.id} id={f.id} className="grid scroll-mt-20 grid-cols-[2.25rem_minmax(0,1fr)] gap-x-2 py-5">
            <span className="text-xl font-extrabold text-brand tabular-nums">{i + 1}</span>
            <div className="space-y-3">
              <h2 className="text-balance text-lg font-bold leading-snug text-slate-900">{f.question}</h2>
              {f.blocks.map((b, j) => <Block key={j} block={b} />)}
            </div>
          </section>
        ))}
      </div>

      <p className="mt-6 border-t border-slate-200 pt-4 text-sm font-bold uppercase tracking-wider text-slate-900">Rwanda Olympiad Foundation</p>
    </article>
  );
}
