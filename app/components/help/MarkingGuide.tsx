/**
 * The marking guide (owner 2026-11-28: "inside our website so that everyone can access it after login"): how a test is
 * marked question by question — what the Head Coach does and what a coach does, the whole process as a flow, and each
 * step with a screenshot. Read inside every portal (/<portal>/marking-guide), linked from the user guide, the coach's
 * Marking page and the Head Coach's Question marking tab. The screenshots (public/help/marking) come from a test
 * environment: every name, paper code and answer in them is invented.
 */
import Link from "next/link";
import { BookOpen, ClipboardCheck, PenLine } from "lucide-react";
import Image from "@/app/components/ui/Image";

type Step = { title: string; body: React.ReactNode; img: string; w: number; h: number; alt: string; caption: string };

const IMG = "/help/marking";

const HEAD_COACH_SETUP: Step[] = [
  { title: "Open the test and the Question marking tab", img: "hc-01-question-marking-tab", w: 1440, h: 1080, alt: "The Question marking tab of a test, marked By paper", caption: "The test page, Question marking tab.",
    body: <>Go to <b>Tests</b>, open the test, then the <b>Question marking</b> tab. A new test is marked <b>By paper</b>. Press <b>Mark by question instead</b>.</> },
  { title: "Confirm “Mark by question”", img: "hc-02-switch-to-by-question", w: 1440, h: 1000, alt: "Confirmation: Mark this test by question?", caption: "Confirm the change.",
    body: <>This is possible only before any marking starts.</> },
  { title: "Choose the coaches for each question", img: "hc-03-coaches-per-question", w: 1440, h: 1000, alt: "Coaches chosen for Question 1 and Question 2", caption: "Two coaches for each question.",
    body: <>Under <b>Coaches for each question</b>, add one or more coaches to every question; any of them may mark it. Then press <b>Prepare the questions of submitted papers</b>. It is safe to press it again: papers already prepared are not changed, and papers whose deadline has not passed wait.</> },
  { title: "The questions are ready", img: "hc-04-questions-ready", w: 1440, h: 1730, alt: "Message: 4 questions of 2 papers are ready for the coaches", caption: "Ready for the coaches.",
    body: <>The message says how many questions of how many papers are ready. The coaches now see them in their <b>Marking</b> list.</> },
];

const COACH: Step[] = [
  { title: "Open Marking and take a question", img: "c-01-to-mark-list", w: 1440, h: 1254, alt: "The coach's Marking page with questions to take", caption: "Marking, “To mark”.",
    body: <>In the menu, open <b>Marking</b>. <b>To mark</b> lists the questions you can take: each row is one question of one paper, shown by its paper code. Press <b>Take</b>. You can hold 3 questions at once; a question you leave for more than 30 minutes goes back to the list.</> },
  { title: "Read the whole paper, mark only your question", img: "c-02-marking-one-question", w: 1440, h: 1367, alt: "Marking Question 1 of 2: the whole paper on the left, the marks on the right", caption: "The student's name is never shown.",
    body: <>On the left: the whole answer paper (typed answer and every page; zoom 75% to 150% or Fit). On the right: <b>your question</b> and its maximum. Choose a mark with the number buttons or type it, add a comment if you wish, then <b>Save draft</b> or <b>Submit this question</b>.</> },
  { title: "A mark above the maximum is refused", img: "c-03-marks-above-maximum", w: 1440, h: 1000, alt: "Message: This question is out of 5. Enter 5 or less.", caption: "Marks go from 0 to the maximum, with at most two decimals (for example 7.25).",
    body: <>The page says what to do, for example “This question is out of 5. Enter 5 or less.”</> },
  { title: "Submit", img: "c-05-submitted", w: 1440, h: 1000, alt: "Message: Submitted. This question goes to the Head Coach.", caption: "Submitted: it goes to the Head Coach.",
    body: <><b>Save draft</b> keeps your marks while you hold the question. <b>Submit this question</b> sends them to the Head Coach; the question leaves your “To mark” list.</> },
  { title: "Find your marked questions", img: "c-06-marked-by-me", w: 1440, h: 1080, alt: "The Marked by me view", caption: "“Marked by me”.",
    body: <><b>Marked by me</b> shows what you submitted. <b>Returned to me</b> shows questions the Head Coach sent back to you to correct.</> },
  { title: "One question, one coach at a time", img: "c-07-taken-by-another-coach", w: 1440, h: 1239, alt: "A question shown as Taken by another coach", caption: "“Taken by another coach”.",
    body: <>If another coach takes a question first, it shows <b>Taken by another coach</b> (never their name) and you cannot take it. Pick another one.</> },
  { title: "If the Head Coach releases your question", img: "c-08-released-read-only", w: 1440, h: 1425, alt: "Message: the Head Coach or an administrator released this question from you", caption: "Released: read only.",
    body: <>The page turns read only and tells you. Your draft is kept in the history. Pick another question from the list.</> },
  { title: "A second assessment", img: "c-09-second-assessment", w: 1440, h: 1367, alt: "Marking Question 1, second assessment", caption: "The first marks are hidden.",
    body: <>When the Head Coach asks you for a second assessment, the question shows “second assessment”. Mark it the same way; you do not see the first coach&apos;s marks.</> },
];

const HEAD_COACH_REVIEW: Step[] = [
  { title: "See what waits for review", img: "hc-05-review-list", w: 1440, h: 1000, alt: "Questions awaiting review with paper, student, coach and marks", caption: "Questions awaiting review.",
    body: <>The table shows each question&apos;s progress. Below, <b>Questions of the papers</b> lists each marked question: filter by status, question or paper code, then press <b>Open</b>.</> },
  { title: "Review one question", img: "hc-06-review-one-question", w: 1440, h: 1000, alt: "Review of Question 2 with Approve, Return to the coach and Second assessment", caption: "One question under review.",
    body: <>You see the question, the whole paper, the student&apos;s name and the coach&apos;s marks. Choose <b>Approve</b> (the marks count), <b>Return to the coach</b> with a reason (the same coach corrects it) or <b>Second assessment</b> (another coach marks it again). <b>I&apos;m reviewing</b> tells other reviewers you are on it.</> },
  { title: "Approve", img: "hc-07-approved", w: 1440, h: 1000, alt: "Message: Approved.", caption: "Approved.",
    body: <>When every question of a paper is approved, the paper is approved and its total is added up automatically.</> },
  { title: "Ask for a second assessment", img: "hc-08-ask-second-assessment", w: 1440, h: 1000, alt: "Ask for a second assessment: coach and reason", caption: "Second assessment.",
    body: <>Choose a coach, or leave it empty so any coach of that question can take it. The second coach does not see the first marks.</> },
  { title: "Decide the marks", img: "hc-09-decide-marks", w: 1440, h: 1000, alt: "Decide the marks: first, second or other marks, with a reason", caption: "The marks that count, with a reason.",
    body: <>After the second assessment, press <b>Decide the marks</b>: the first marking, the second assessment, or <b>Other marks</b>, with the reason. Only the subject&apos;s Head Coach decides marks.</> },
  { title: "Done", img: "hc-10-decided", w: 1440, h: 1000, alt: "Message: The marks were decided and the question approved.", caption: "Decided and approved.",
    body: <>The question is approved with the decided marks. Its <b>History</b> keeps who marked, every version, every decision and reason.</> },
];

const GOOD_TO_KNOW: Array<[string, string]> = [
  ["Who coaches see", "Coaches see each paper's code with the student's name and school (owner decision, 29 November 2026). Contact details and the answer files' hidden data are never shown."],
  ["Whole paper, one question", "Coaches always see the whole paper (an answer may continue on another page) but mark only the question they took."],
  ["Holding questions", "Up to 3 at once. A question left for more than 30 minutes goes back to the list. “Give this question back” returns it at once."],
  ["Nothing is lost", "Every draft, submission, return, second assessment and decision is kept in the history, with who and when."],
  ["Comments", "A coach's comment is for the Head Coach and reviewers. In question marking it is not shown to the student."],
  ["Results", "Students see their marks only after the results are published."],
  ["Head Coaches who mark", "A Head Coach marks the subjects they head, like a coach. Nobody approves, returns or changes their own marking: another Head Coach of the subject or an Administrator does."],
];

const PROBLEMS: Array<[string, string, string]> = [
  ["“Another coach took this question a moment ago. Pick another one from the list.”", "Two coaches pressed Take at the same time.", "Take another question."],
  ["“This question is out of 5. Enter 5 or less.”", "The mark is above the question's maximum.", "Enter a whole mark from 0 to the maximum."],
  ["“The Head Coach or an administrator released this question from you.”", "The question was given to someone else.", "Your draft is kept. Pick another question."],
  ["No question to mark", "You are not chosen for any question yet, or the papers are not prepared.", "Ask your Head Coach."],
  ["“Nothing was distributed: … still wait for their deadline.”", "The deadline has not passed.", "Wait for the deadline, or ask an Administrator to change it."],
  ["“You marked this yourself, so you cannot approve, return or change it.”", "A Head Coach tried to review their own marking.", "Ask another Head Coach of the subject or an Administrator to review it."],
];

function Steps({ steps, label }: { steps: Step[]; label: string }) {
  return (
    <ol className="mt-5 space-y-8" aria-label={label}>
      {steps.map((s, i) => (
        <li key={s.img} className="grid gap-4 md:grid-cols-[minmax(0,320px)_minmax(0,1fr)] md:gap-6" data-testid={`marking-guide-step-${s.img}`}>
          <div className="min-w-0 space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Step {i + 1}</p>
            <h4 className="text-base font-semibold text-slate-900">{s.title}</h4>
            <p className="text-sm leading-6 text-slate-700">{s.body}</p>
          </div>
          <figure className="min-w-0 overflow-hidden rounded-xl border border-slate-200 bg-white">
            <a href={`${IMG}/${s.img}.png`} target="_blank" rel="noopener" aria-label={`${s.alt} (open full size)`}>
              <Image src={`${IMG}/${s.img}.png`} alt={s.alt} width={s.w} height={s.h} sizes="(min-width: 768px) 760px, 100vw" className="h-auto w-full" />
            </a>
            <figcaption className="border-t border-slate-200 px-3 py-2 text-xs text-slate-600">{s.caption}</figcaption>
          </figure>
        </li>
      ))}
    </ol>
  );
}

export default function MarkingGuide({ guidePath }: { guidePath: string }) {
  return (
    <div className="mx-auto w-full max-w-6xl p-4 md:p-8" data-testid="marking-guide">
      <header className="rounded-3xl bg-brand-950 px-6 py-6 text-white sm:px-8">
        <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.12em] text-amber-300">
          <BookOpen className="h-4 w-4" aria-hidden="true" /> Marking guide
        </p>
        <h1 className="mt-2 font-serif text-3xl font-semibold leading-tight">Marking a test question by question</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-blue-100/85">
          For Head Coaches and coaches. Each question of each answer paper is marked on its own, by the coaches the Head Coach
          chooses for that question. The Head Coach reviews every mark before it counts.
        </p>
        <Link href={guidePath} className="mt-4 inline-flex items-center gap-2 rounded-full border border-white/40 px-3.5 py-1.5 text-[0.8125rem] font-semibold text-white hover:bg-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300">
          Back to the user guide
        </Link>
      </header>

      <section className="mt-8" aria-labelledby="mg-roles">
        <h2 id="mg-roles" className="font-serif text-2xl font-semibold text-slate-900">Who does what</h2>
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <div className="rounded-2xl border border-slate-200 border-t-4 border-t-brand bg-white p-5">
            <p className="flex items-center gap-2 text-sm font-bold text-brand"><ClipboardCheck className="h-4 w-4" aria-hidden="true" /> Head Coach: organises and decides</p>
            <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm leading-6 text-slate-700">
              <li>Switches the test to <b>By question</b> (Question marking tab).</li>
              <li>Chooses the coaches for each question.</li>
              <li>Prepares the questions of submitted papers once the deadline has passed.</li>
              <li>Reviews each marked question: approve, return to the coach, or second assessment.</li>
              <li>After a second assessment, decides the marks that count, with a reason.</li>
              <li>Can release a question a coach is holding, with a reason.</li>
              <li>Can also mark, like a coach, in the subjects they head: add yourself to a question, then use <b>Marking</b>. Another Head Coach of the subject or an Administrator reviews your marking; you never approve your own.</li>
            </ul>
          </div>
          <div className="rounded-2xl border border-slate-200 border-t-4 border-t-teal-700 bg-white p-5">
            <p className="flex items-center gap-2 text-sm font-bold text-teal-800"><PenLine className="h-4 w-4" aria-hidden="true" /> Coach: marks one question at a time</p>
            <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm leading-6 text-slate-700">
              <li>Opens <b>Marking</b> and takes a question from <b>To mark</b>.</li>
              <li>Sees the whole answer paper with its code, the student&apos;s name and school.</li>
              <li>Gives marks for that question only (up to two decimals, for example 7.25), with an optional comment.</li>
              <li>Saves a draft or submits; the question then goes to the Head Coach.</li>
              <li>Corrects a question the Head Coach returns.</li>
              <li>Can give a question back if they cannot mark it.</li>
            </ul>
          </div>
        </div>
      </section>

      <section className="mt-10" aria-labelledby="mg-flow">
        <h2 id="mg-flow" className="font-serif text-2xl font-semibold text-slate-900">The whole process</h2>
        <figure className="mt-4 overflow-hidden rounded-xl border border-slate-200 bg-white p-2">
          <Image src={`${IMG}/flow.png`} width={1072} height={1526} sizes="(min-width: 768px) 640px, 100vw" className="mx-auto h-auto w-full max-w-[640px]"
            alt="Students submit; the deadline passes; the Head Coach chooses coaches for each question and prepares the questions; a coach takes a question, marks it and submits; the Head Coach approves, returns it to the coach, or asks a second assessment and then decides the marks; when every question of a paper is approved the paper is approved; results are published." />
          <figcaption className="px-2 pt-2 text-xs text-slate-600">Blue boxes: the Head Coach. Green boxes: coaches.</figcaption>
        </figure>
      </section>

      <section className="mt-10" aria-labelledby="mg-setup">
        <p className="text-xs font-bold uppercase tracking-[0.12em] text-brand">Part 1</p>
        <h2 id="mg-setup" className="font-serif text-2xl font-semibold text-slate-900">Head Coach: set up the marking</h2>
        <Steps steps={HEAD_COACH_SETUP} label="Head Coach set-up steps" />
      </section>

      <section className="mt-10" aria-labelledby="mg-coach">
        <p className="text-xs font-bold uppercase tracking-[0.12em] text-teal-800">Part 2</p>
        <h2 id="mg-coach" className="font-serif text-2xl font-semibold text-slate-900">Coach: mark your questions</h2>
        <Steps steps={COACH} label="Coach steps" />
        <div className="mt-6 flex flex-wrap items-start gap-4 rounded-xl border border-slate-200 bg-white p-4">
          <Image src={`${IMG}/c-10-phone-marking.png`} alt="The marking page on a phone" width={390} height={844} className="h-auto w-40 rounded-lg border border-slate-200" />
          <p className="max-w-md text-sm leading-6 text-slate-700"><b>On a phone</b>, marking works the same way: the paper and the marks stack one under the other.</p>
        </div>
      </section>

      <section className="mt-10" aria-labelledby="mg-review">
        <p className="text-xs font-bold uppercase tracking-[0.12em] text-brand">Part 3</p>
        <h2 id="mg-review" className="font-serif text-2xl font-semibold text-slate-900">Head Coach: review and decide</h2>
        <Steps steps={HEAD_COACH_REVIEW} label="Head Coach review steps" />
      </section>

      <section className="mt-10" aria-labelledby="mg-know">
        <h2 id="mg-know" className="font-serif text-2xl font-semibold text-slate-900">Good to know</h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {GOOD_TO_KNOW.map(([t, d]) => (
            <div key={t} className="rounded-xl border border-slate-200 bg-white p-4">
              <h3 className="text-sm font-semibold text-slate-900">{t}</h3>
              <p className="mt-1 text-sm leading-6 text-slate-700">{d}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mt-10" aria-labelledby="mg-problems">
        <h2 id="mg-problems" className="font-serif text-2xl font-semibold text-slate-900">If something goes wrong</h2>
        <div className="mt-4 overflow-x-auto rounded-xl border border-slate-200 bg-white">
          <table className="w-full text-left text-sm">
            <thead className="text-xs uppercase tracking-wider text-slate-500">
              <tr><th className="px-4 py-3">What you see</th><th className="px-4 py-3">Why</th><th className="px-4 py-3">What to do</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-slate-700">
              {PROBLEMS.map(([see, why, what]) => (
                <tr key={see}><td className="px-4 py-3 align-top">{see}</td><td className="px-4 py-3 align-top">{why}</td><td className="px-4 py-3 align-top">{what}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-4 text-xs text-slate-500">The screenshots come from a test environment: every name, paper code and answer in them is invented.</p>
      </section>
    </div>
  );
}
