"use client";

/**
 * Check registration (public, no sign-in; amendment A): is a school already registered for the current competition?
 * By the school picker or by its exact 6-digit code. The answer shows only the status and the date — never the
 * reference, names, contacts, numbers of students or bank details.
 */
import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, CircleSlash, Search } from "lucide-react";
import { clearJustRegistered, readJustRegistered, registeredCodeFrom, type JustRegistered } from "@/lib/competitions/just-registered";
import { JustRegisteredNotice, RegisteredSchoolsList } from "@/app/components/competitions/RegisteredSchools";
import { competitionsPublicApi, type RegistrationCheck } from "@/lib/api/competitions";
import { errorMessage, isApiError } from "@/lib/api/errors";
import { useBackendCapabilities } from "@/lib/queries/capabilities";
import { useCurrentEdition } from "@/lib/queries/competitions";
import { REGISTRATION_STATUS_LABEL, competitionsSupported, formatDay } from "@/lib/competitions/rules";
import { cleanCode, schoolCodeProblem } from "@/lib/competitions/registration";
import { emptyPlace, type Place } from "@/lib/schools/school-cascade";
import { Alert, ErrorState, LoadingBlock } from "@/app/components/ui/feedback";
import { Button, TextField } from "@/app/components/ui/form";
import { FIELDS_CLASS, SchoolPicker, type SchoolRow } from "@/app/components/competitions/RegistrationFields";

type Mode = "school" | "code";

/** Owner 2026-12-09: "Rwanda Olympiad Competitions 2027 Registered Schools" (the current edition's year; none yet: no year). */
const registeredSchoolsTitle = (year?: number | null) => `Rwanda Olympiad Competitions ${year ? `${year} ` : ""}Registered Schools`;

export default function CheckRegistration() {
  const { detection, loading, waking, retry } = useBackendCapabilities();
  // Owner 2026-12-09: the heading names the competition and its year ("Rwanda Olympiad Competitions 2027 Registered Schools").
  const year = useCurrentEdition(!!detection && competitionsSupported(detection)).data?.edition?.year;
  if (loading || !detection || waking) return <LoadingBlock />;
  if (detection.state === "UNKNOWN") return <ErrorState error={null} title="Can't reach the platform right now" onRetry={retry} />;
  return (
    <>
      <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">{registeredSchoolsTitle(year)}</h1>
      <p className="mt-2 text-sm text-slate-600">See whether a school is already registered for the ROF competitions. Only the status and the date are shown.</p>
      <div className="mt-6">{competitionsSupported(detection) ? <CheckAndList /> : <Alert tone="info">Competition registration is not available yet. Please check again later.</Alert>}</div>
    </>
  );
}

/**
 * Owner 2026-12-08: after registering, the form brings the school here (`?registered=<code>`): the "Registration
 * received" notice (once, from this tab's session) and the list of registered schools with its school highlighted.
 */
function CheckAndList() {
  const params = useSearchParams();
  const justRegistered = params.has("registered");
  const code = registeredCodeFrom(params.get("registered"));
  // Read once on the client (sessionStorage); the server render has none.
  const [receipt, setReceipt] = useState<JustRegistered | null>(() => (typeof window === "undefined" || !justRegistered ? null : readJustRegistered(code)));
  const close = () => {
    clearJustRegistered();
    setReceipt(null);
  };
  if (justRegistered) {
    return (
      <>
        {receipt && <JustRegisteredNotice receipt={receipt} onClose={close} />}
        <RegisteredSchoolsList highlightCode={code} />
        <h2 className="mt-10 text-lg font-bold text-slate-900">Check another school</h2>
        <div className="mt-3"><Checker /></div>
      </>
    );
  }
  return (
    <>
      <Checker />
      <RegisteredSchoolsList highlightCode="" />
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
        <dl className="mt-3 grid grid-cols-1 gap-2 text-sm sm:grid-cols-2">
          <div><dt className="text-xs text-emerald-800">Registered on</dt><dd>{formatDay(check.registration.submittedAt)}</dd></div>
          <div><dt className="text-xs text-emerald-800">Status</dt><dd>{REGISTRATION_STATUS_LABEL[check.registration.status] ?? check.registration.status}</dd></div>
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
