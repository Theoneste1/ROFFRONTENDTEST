"use client";

/**
 * Registered Schools (public, no sign-in; owner 2026-12-22: the camp list's look). A banner with "Register your school"
 * and "Check one school", the searchable list of registered schools (no status), a "not on the list?
 * register it" card and the WhatsApp line for questions only. "Check one school" (amendment A) opens the checker: by the
 * school picker or by its exact 6-digit code; the answer shows only whether it is registered and the date — never the
 * status, the reference, names, contacts, numbers of students or bank details.
 */
import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Building2, CheckCircle2, CircleSlash, MessageCircle, Search } from "lucide-react";
import { clearJustRegistered, readJustRegistered, registeredCodeFrom, type JustRegistered } from "@/lib/competitions/just-registered";
import { JustRegisteredNotice, RegisteredSchoolsList } from "@/app/components/competitions/RegisteredSchools";
import PublicCompetitionsHeader from "@/app/components/competitions/PublicCompetitionsHeader";
import { competitionsPublicApi, type RegistrationCheck } from "@/lib/api/competitions";
import { errorMessage, isApiError } from "@/lib/api/errors";
import { useBackendCapabilities } from "@/lib/queries/capabilities";
import { useCurrentEdition } from "@/lib/queries/competitions";
import { COMPETITIONS_CONTACT, competitionsSupported, formatDay } from "@/lib/competitions/rules";
import { cleanCode, schoolCodeProblem } from "@/lib/competitions/registration";
import { emptyPlace, type Place } from "@/lib/schools/school-cascade";
import { Alert, ErrorState, LoadingBlock } from "@/app/components/ui/feedback";
import { Button, TextField } from "@/app/components/ui/form";
import { FIELDS_CLASS, SchoolPicker, type SchoolRow } from "@/app/components/competitions/RegistrationFields";

type Mode = "school" | "code";

/** Owner 2026-12-09: "Rwanda Olympiad Competitions 2027 Registered Schools" (the current edition's year; none yet: no year). */
const registeredSchoolsTitle = (year?: number | null) => `Rwanda Olympiad Competitions ${year ? `${year} ` : ""}Registered Schools`;

/** "Register your school": white on the blue banner, ROF blue in the card (owner 2026-12-22: not red). */
const REGISTER_ON_BANNER = "inline-flex min-h-10 items-center justify-center rounded-lg bg-white px-4 text-sm font-semibold text-brand shadow-sm transition-colors hover:bg-brand-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-white";
const REGISTER_BUTTON = "inline-flex min-h-10 items-center justify-center rounded-lg bg-brand px-4 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-brand-dark focus:outline-none focus-visible:ring-2 focus-visible:ring-brand";

export default function CheckRegistration() {
  const { detection, loading, waking, retry } = useBackendCapabilities();
  const supported = !!detection && competitionsSupported(detection);
  // Owner 2026-12-09: the heading names the competition and its year ("Rwanda Olympiad Competitions 2027 Registered Schools").
  const year = useCurrentEdition(supported).data?.edition?.year;
  return (
    <div className="min-h-dvh bg-gray-50">
      <PublicCompetitionsHeader />
      <main className="mx-auto max-w-7xl space-y-4 p-4 sm:p-6 md:p-8" data-testid="registered-schools-page">
        {loading || !detection || waking ? (
          <LoadingBlock />
        ) : detection.state === "UNKNOWN" ? (
          <ErrorState error={null} title="Can't reach the platform right now" onRetry={retry} />
        ) : !supported ? (
          <>
            <Banner year={year} />
            <Alert tone="info">Competition registration is not available yet. Please check again later.</Alert>
          </>
        ) : (
          <CheckAndList year={year} />
        )}
      </main>
    </div>
  );
}

function Banner({ year, checking, onCheck }: { year?: number | null; checking?: boolean; onCheck?: () => void }) {
  return (
    <section className="rounded-2xl bg-brand p-5 text-white shadow-sm sm:p-8">
      <span className="inline-flex items-center gap-1 rounded-full bg-brand-700 px-2 py-1 text-[11px] font-semibold uppercase tracking-wide">
        <Building2 className="h-3.5 w-3.5" aria-hidden="true" />Competitions{year ? ` ${year}` : ""}
      </span>
      <h1 className="mt-3 text-xl font-bold leading-tight text-white sm:text-3xl">
        <span className="sm:hidden">Registered Schools</span>
        <span className="hidden uppercase tracking-wide sm:inline">{registeredSchoolsTitle(year)}</span>
      </h1>
      <p className="mt-1 text-[13px] text-brand-100 sm:text-sm">
        <span className="sm:hidden">Rwanda Olympiad Competitions{year ? ` ${year}` : ""} · </span>Is your school on the list? Search by school name or code.
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        <Link href="/competitions/register" className={REGISTER_ON_BANNER}>Register your school</Link>
        {onCheck && (
          <button type="button" onClick={onCheck} aria-expanded={!!checking} aria-controls="check-one-school"
            className={`inline-flex min-h-10 items-center rounded-lg border px-4 text-sm font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-white ${checking ? "border-white bg-white text-brand" : "border-white/40 text-white hover:bg-white/10"}`}>
            Check one school
          </button>
        )}
      </div>
    </section>
  );
}

/**
 * Owner 2026-12-08: after registering, the form brings the school here (`?registered=<code>`): the "Registration
 * received" notice (once, from this tab's session) and the list of registered schools with its school highlighted.
 */
function CheckAndList({ year }: { year?: number | null }) {
  const params = useSearchParams();
  const justRegistered = params.has("registered");
  const code = registeredCodeFrom(params.get("registered"));
  // Read once on the client (sessionStorage); the server render has none.
  const [receipt, setReceipt] = useState<JustRegistered | null>(() => (typeof window === "undefined" || !justRegistered ? null : readJustRegistered(code)));
  const [checking, setChecking] = useState(false);
  const close = () => {
    clearJustRegistered();
    setReceipt(null);
  };
  return (
    <>
      {receipt && <JustRegisteredNotice receipt={receipt} onClose={close} />}
      <Banner year={year} checking={checking} onCheck={() => setChecking((v) => !v)} />
      {checking && (
        <section id="check-one-school" aria-labelledby="check-one-school-title" className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
          <h2 id="check-one-school-title" className="text-base font-bold text-slate-900">Check one school</h2>
          <p className="mb-4 mt-1 text-[13px] text-slate-600">Choose the school, or type its code, to see whether it is registered.</p>
          <Checker />
        </section>
      )}
      <RegisteredSchoolsList highlightCode={code} />
      <article className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-100 text-brand-700"><Building2 className="h-5 w-5" aria-hidden="true" /></span>
          <div>
            <h2 className="text-base font-bold text-slate-900">Your school is not on the list?</h2>
            <p className="mt-0.5 text-[13px] leading-snug text-slate-600">Register it now. It takes a few minutes and appears here right away.</p>
          </div>
        </div>
        <Link href="/competitions/register" className={REGISTER_BUTTON}>Register your school</Link>
      </article>
      {/* Owner 2026-12-22: WhatsApp is for questions only — a school that is not on the list registers. */}
      <p className="flex flex-wrap items-center justify-center gap-x-1.5 gap-y-1 pt-1 text-xs text-slate-600 sm:text-sm" data-testid="competitions-contact">
        <MessageCircle className="h-4 w-4 text-brand" aria-hidden="true" />
        <span>Any question? Contact {COMPETITIONS_CONTACT.name} on WhatsApp:</span>
        <a href={COMPETITIONS_CONTACT.whatsapp} target="_blank" rel="noopener noreferrer" className="font-semibold text-brand underline-offset-2 hover:underline">{COMPETITIONS_CONTACT.phone}</a>
      </p>
    </>
  );
}

function Checker() {
  const [mode, setMode] = useState<Mode>("school");
  const [place, setPlace] = useState<Place>(emptyPlace);
  const [school, setSchool] = useState<SchoolRow | null>(null);
  const [code, setCode] = useState("");
  const [codeError, setCodeError] = useState<string | undefined>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ asked: string; check: RegistrationCheck } | null>(null);

  async function run(params: { schoolId?: string; schoolCode?: string }, asked: string) {
    setBusy(true);
    setError(null);
    setResult(null);
    try {
      setResult({ asked, check: await competitionsPublicApi.check(params) });
    } catch (e) {
      setError(isApiError(e) && e.status === 429 ? "Too many checks — please wait a minute, then try again." : errorMessage(e, "Couldn't check this school. Please try again."));
    } finally {
      setBusy(false);
    }
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    if (mode === "code") {
      const problem = schoolCodeProblem(code);
      setCodeError(problem);
      if (!problem) void run({ schoolCode: cleanCode(code) }, `code ${cleanCode(code)}`);
    } else if (school) {
      void run({ schoolId: school.id }, school.name);
    } else {
      setError("Choose the school first.");
    }
  }

  const tab = (m: Mode, label: string) => (
    <button
      type="button"
      role="tab"
      aria-selected={mode === m}
      onClick={() => {
        setMode(m);
        setResult(null);
        setError(null);
      }}
      className={`min-h-11 flex-1 rounded-lg px-3 text-sm font-semibold transition-colors ${mode === m ? "bg-white text-brand shadow-sm" : "text-slate-700 hover:text-slate-900"}`}
    >
      {label}
    </button>
  );

  return (
    <form onSubmit={submit} noValidate className={`flex flex-col gap-5 ${FIELDS_CLASS}`}>
      <div role="tablist" aria-label="Find the school by" className="flex gap-1 rounded-xl bg-slate-100 p-1">
        {tab("school", "Choose the school")}
        {tab("code", "School code")}
      </div>
      {mode === "school" ? (
        <div className="grid grid-cols-1 gap-4">
          <SchoolPicker
            place={place}
            onPlace={(p) => {
              setPlace(p);
              setSchool(null);
              setResult(null);
            }}
            schoolId={school?.id ?? ""}
            notListed={false}
            onSchool={(row) => {
              setSchool(row);
              setResult(null);
            }}
            onNotListed={() => {
              setMode("code");
              setResult(null);
            }}
            errors={{}}
            placeErrors={{}}
          />
        </div>
      ) : (
        <TextField
          label="School code"
          required
          inputMode="numeric"
          value={code}
          onChange={(e) => {
            setCode(e.target.value);
            setCodeError(undefined);
            setResult(null);   // an answer always belongs to the code shown in the box
          }}
          error={codeError}
          hint="The school's exact 6-digit code. A school that is not in our list is found by the code it registered with."
          maxLength={8}
        />
      )}
      <Button type="submit" variant="brand" loading={busy} className="w-full sm:w-auto">
        <Search className="h-4 w-4" aria-hidden="true" /> Check
      </Button>
      {error && <Alert tone="error">{error}</Alert>}
      {result && <CheckResult asked={result.asked} check={result.check} />}
    </form>
  );
}

function CheckResult({ asked, check }: { asked: string; check: RegistrationCheck }) {
  const name = check.school?.name ?? asked;
  const where = check.school?.district ? ` (${check.school.district})` : "";
  const edition = check.edition?.name ?? "the current competition";
  if (!check.edition) {
    return <Alert tone="info">No competition is open for registration at the moment.</Alert>;
  }
  if (check.registered && check.registration) {
    return (
      <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-900" role="status" data-testid="check-registered">
        <p className="flex items-start gap-2 font-semibold">
          <CheckCircle2 className="mt-0.5 h-5 w-5 flex-shrink-0" aria-hidden="true" />
          <span>{name}{where} is registered for {edition}.</span>
        </p>
        {/* Owner 2026-12-22: the date only, never the status. */}
        <dl className="mt-3 text-sm">
          <div><dt className="text-xs text-emerald-800">Registered on</dt><dd>{formatDay(check.registration.submittedAt)}</dd></div>
        </dl>
        <p className="mt-3 text-xs">To change its details, contact ROF and quote the reference from the confirmation e-mail.</p>
      </div>
    );
  }
  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-slate-800" role="status" data-testid="check-not-registered">
      <p className="flex items-start gap-2 font-semibold">
        <CircleSlash className="mt-0.5 h-5 w-5 flex-shrink-0 text-slate-500" aria-hidden="true" />
        <span>{check.school ? `${name}${where} is not registered for ${edition} yet.` : `No school and no registration use ${asked} for ${edition}.`}</span>
      </p>
      <p className="mt-3 text-sm">
        <Link href="/competitions/register" className="font-semibold text-brand underline">Register your school</Link>
      </p>
    </div>
  );
}
