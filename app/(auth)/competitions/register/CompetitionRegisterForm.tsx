"use client";

/**
 * Public competition registration (no sign-in; contract v1 2026-12-08 with amendments A–E): one page with five sections
 * (You · School · Coordinating teacher · Estimated number of students · Extra), then a read-only Review with an Edit
 * button per section, then Submit, then the confirmation with the reference.
 *
 * - Shown only on a backend with the `competitions` feature, while the current edition is OPEN (else its notice).
 * - Picking a school (or typing a not-listed school's code) checks whether it is already registered; a registered
 *   school cannot be submitted (link to Check registration).
 * - One Idempotency-Key per form session, reused on every retry of the same submission; a new one after success.
 * - Nothing is stored in the browser (bank numbers included).
 */
import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMutation } from "@tanstack/react-query";
import { Pencil } from "lucide-react";
import { competitionsPublicApi, type CompetitionBank, type CurrentEdition, type PrimaryTeacherHint, type RegistrationCheck } from "@/lib/api/competitions";
import { errorMessage, isApiError } from "@/lib/api/errors";
import { useBackendCapabilities } from "@/lib/queries/capabilities";
import { useCompetitionBanks, useCurrentEdition } from "@/lib/queries/competitions";
import {
  CONTACT_ROLES, CONTACT_ROLE_LABEL, COUNT_FIELDS, COUNT_LABEL, COUNTS_HELP, COUNTS_TITLE, REGISTRATION_STATUS_LABEL, SCHOOL_TYPES, SCHOOL_TYPE_LABEL,
  competitionsSupported, formatDay,
} from "@/lib/competitions/rules";
import {
  COUNT_SHORT, MAX_TEXT, SECTIONS, buildRegistration, cleanCode, countsOf, editionNotice, emptyDraft, fieldErrorsFromDetails, levelWarnings,
  newIdempotencyKey, validateRegistration, type FieldErrors, type RegistrationDraft, type SectionId,
} from "@/lib/competitions/registration";
import { checkUrlAfterRegistration, saveJustRegistered } from "@/lib/competitions/just-registered";
import type { Place } from "@/lib/schools/school-cascade";
import { Alert, ErrorState, LoadingBlock } from "@/app/components/ui/feedback";
import { Button, TextField } from "@/app/components/ui/form";
import { BankFields, FIELDS_CLASS, PersonFields, SchoolPicker, Section, SelectField, TextArea, Wide, type SchoolRow } from "@/app/components/competitions/RegistrationFields";

export default function CompetitionRegisterForm() {
  const { detection, loading, waking, retry } = useBackendCapabilities();
  if (loading || !detection || waking) return <LoadingBlock label="Loading…" />;
  if (detection.state === "UNKNOWN") return <ErrorState error={null} title="Can't reach the platform right now" onRetry={retry} />;
  if (!competitionsSupported(detection)) return <NotAvailable />;
  return <Registration />;
}

function Heading({ children }: { children?: ReactNode }) {
  return (
    <header className="mb-6">
      <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">Register your school</h1>
      <p className="mt-2 text-sm text-slate-600">
        Register your school for the ROF competitions in Mathematics, Physics and Computing. Already registered?{" "}
        <Link href="/competitions/check" className="font-semibold text-brand underline">Check registration</Link>.
      </p>
      {children}
    </header>
  );
}

function NotAvailable() {
  return (
    <>
      <Heading />
      <Alert tone="info">Competition registration is not available yet. Please check again later.</Alert>
      <p className="mt-6 text-sm"><Link href="/" className="font-semibold text-brand underline">Back to the home page</Link></p>
    </>
  );
}

function Registration() {
  const edition = useCurrentEdition(true);
  const banks = useCompetitionBanks(true);
  if (edition.isPending) return <LoadingBlock label="Loading the registration…" />;
  if (edition.isError) return <ErrorState error={edition.error} title="Couldn't load the registration" onRetry={() => void edition.refetch()} />;
  const ed = edition.data.edition;
  const notice = editionNotice(ed, formatDay);
  if (!ed || notice.tone !== "open") {
    return (
      <>
        <Heading />
        <Alert tone="info">{notice.text}</Alert>
        <p className="mt-6 text-sm">
          <Link href="/competitions/check" className="font-semibold text-brand underline">Check whether a school is registered</Link>
        </p>
      </>
    );
  }
  return <RegistrationForm edition={ed} banks={banks.data ?? []} banksError={banks.isError} onClosed={() => void edition.refetch()} />;
}

type CheckState = { key: string; status: "checking" | "done" | "error"; result?: RegistrationCheck; message?: string };

/** The school currently chosen, as the check knows it: "id:…" or "code:123456" (null: nothing to check yet). */
function schoolKey(d: RegistrationDraft): string | null {
  if (d.school.mode === "listed" && d.school.schoolId) return `id:${d.school.schoolId}`;
  if (d.school.mode === "notListed" && /^\d{6}$/.test(cleanCode(d.school.notListed.code))) return `code:${cleanCode(d.school.notListed.code)}`;
  return null;
}

function RegistrationForm({ edition, banks, banksError, onClosed }: { edition: CurrentEdition; banks: CompetitionBank[]; banksError: boolean; onClosed: () => void }) {
  const [draft, setDraft] = useState<RegistrationDraft>(emptyDraft);
  const router = useRouter();
  const [step, setStep] = useState<"form" | "review">("form");
  const [leaving, setLeaving] = useState(false);
  const [touched, setTouched] = useState<ReadonlySet<string>>(new Set());
  const [attempted, setAttempted] = useState(false);
  const [serverErrors, setServerErrors] = useState<FieldErrors>({});
  const [message, setMessage] = useState<ReactNode | null>(null);
  const [facts, setFacts] = useState<{ schoolId: string; levels: SchoolRow["levels"]; primaryTeacher: PrimaryTeacherHint | null } | null>(null);
  const [check, setCheck] = useState<CheckState | null>(null);
  const [focus, setFocus] = useState<{ seq: number; target: string } | null>(null);
  // One Idempotency-Key per form session (created on the first submission), reused for every retry of it.
  const keyRef = useRef<string | null>(null);

  const submit = useMutation({
    mutationFn: () => {
      keyRef.current ??= newIdempotencyKey();
      return competitionsPublicApi.register(buildRegistration(draft, edition.id), keyRef.current);
    },
  });

  // Focus / scroll requests run after the next render.
  useEffect(() => {
    if (!focus) return;
    const el =
      focus.target === "invalid"
        ? document.querySelector<HTMLElement>('[data-competition-form] [aria-invalid="true"]')
        : document.getElementById(focus.target);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
      if (focus.target === "invalid") el.focus({ preventScroll: true });
    }
  }, [focus]);
  const goTo = (target: string) => setFocus((f) => ({ seq: (f?.seq ?? 0) + 1, target }));

  const all = validateRegistration(draft, banks);
  const errors: FieldErrors = { ...serverErrors };
  for (const [k, v] of Object.entries(all)) {
    if (attempted || touched.has(k) || (k === "studentCounts" && COUNT_FIELDS.some((f) => touched.has(`studentCounts.${f}`)))) errors[k] = v;
  }
  const key = schoolKey(draft);
  const current = check && check.key === key ? check : null;
  const registered = current?.status === "done" && current.result?.registered ? current.result : null;
  const inDirectory =
    current?.status === "done" && draft.school.mode === "notListed" && !current.result?.registered && current.result?.school?.id ? current.result.school : null;
  if (inDirectory) errors["school.notListed.code"] = `This code belongs to ${inDirectory.name}${inDirectory.district ? ` in ${inDirectory.district}` : ""}. Choose it from the list instead.`;
  const warnings = draft.school.mode === "listed" && facts?.schoolId === draft.school.schoolId ? levelWarnings(facts.levels, draft.studentCounts) : {};

  const touch = (path: string) => setTouched((t) => (t.has(path) ? t : new Set(t).add(path)));
  /** Change part of the draft; the server's answers about that part are cleared. */
  function update(prefix: string, fn: (d: RegistrationDraft) => RegistrationDraft) {
    setDraft(fn);
    setServerErrors((e) => Object.fromEntries(Object.entries(e).filter(([k]) => !k.startsWith(prefix))));
  }

  async function runCheck(k: string, params: { schoolId?: string; schoolCode?: string }) {
    setCheck({ key: k, status: "checking" });
    try {
      const result = await competitionsPublicApi.check({ ...params, editionId: edition.id });
      setCheck((c) => (c?.key === k ? { key: k, status: "done", result } : c));
    } catch (e) {
      const msg = isApiError(e) && e.status === 429 ? "Too many checks — please wait a minute." : errorMessage(e, "Couldn't check whether this school is already registered.");
      setCheck((c) => (c?.key === k ? { key: k, status: "error", message: msg } : c));
    }
  }

  async function chooseSchool(row: SchoolRow | null) {
    update("school", (d) => ({
      ...d,
      school: { ...d.school, mode: row ? "listed" : "", schoolId: row?.id ?? "", schoolName: row?.name ?? "", schoolCode: row?.code ?? "" },
      // Another school: "Use our records" belonged to the previous one.
      coordinator: d.coordinator.record ? { ...d.coordinator, record: null } : d.coordinator,
    }));
    touch("school.schoolId");
    if (!row) return;
    void runCheck(`id:${row.id}`, { schoolId: row.id });
    // The school's levels, ownership and (masked) primary teacher from the facts endpoint; levels and ownership may also
    // come with the search row.
    let levels = row.levels;
    let ownership = row.ownership;
    let primaryTeacher: PrimaryTeacherHint | null = null;
    try {
      const f = await competitionsPublicApi.schoolFacts(row.id);
      levels = levels ?? f.levels;
      ownership = ownership ?? f.ownership;
      primaryTeacher = f.primaryTeacher ?? null;
    } catch {
      levels = levels ?? null;
    }
    setFacts({ schoolId: row.id, levels: levels ?? null, primaryTeacher });
    if (ownership && (SCHOOL_TYPES as readonly string[]).includes(ownership)) {
      setDraft((d) => (d.schoolType || d.school.schoolId !== row.id ? d : { ...d, schoolType: ownership as RegistrationDraft["schoolType"] }));
    }
  }

  function setPlace(p: Place) {
    update("school", (d) => {
      const moved = p.sector !== d.school.sector || p.district !== d.school.district;
      return {
        ...d,
        school: { ...d.school, ...p, ...(moved ? { schoolId: "", schoolName: "", schoolCode: "", mode: d.school.mode === "listed" ? "" : d.school.mode } : {}) },
        coordinator: moved && d.coordinator.record ? { ...d.coordinator, record: null } : d.coordinator,
      };
    });
  }

  // "Use our records" (owner 2026-12-08): offered only for the school chosen from the list, when it has a primary teacher.
  const recordHint = draft.school.mode === "listed" && facts?.schoolId === draft.school.schoolId ? facts.primaryTeacher : null;

  function review() {
    setAttempted(true);
    setMessage(null);
    if (Object.keys(all).length || inDirectory) {
      setMessage("Please check the highlighted fields.");
      goTo("invalid");
      return;
    }
    if (registered) {
      setMessage(<AlreadyRegistered check={registered} />);
      goTo("section-school");
      return;
    }
    setStep("review");
    window.scrollTo({ top: 0 });
  }

  function edit(section: SectionId) {
    setStep("form");
    goTo(`section-${section}`);
  }

  async function send() {
    setMessage(null);
    try {
      const r = await submit.mutateAsync();
      // Owner 2026-12-08: after registering, the school finds itself on the list of registered schools (check page),
      // with its reference shown there once.
      const code = draft.school.mode === "notListed" ? cleanCode(draft.school.notListed.code) : draft.school.schoolCode;
      const counts = countsOf(draft);
      saveJustRegistered({
        reference: r.registration.reference, schoolName: r.registration.schoolName, schoolCode: code,
        editionName: r.registration.editionName, submittedAt: r.registration.submittedAt, status: r.registration.status,
        counts: { primaryP5P6: counts.primaryP5P6, juniorS1S3: counts.juniorS1S3, seniorS4S5: counts.seniorS4S5 },
      });
      keyRef.current = null;
      setLeaving(true);
      router.push(checkUrlAfterRegistration(code));
    } catch (e) {
      handleError(e);
    }
  }

  function handleError(e: unknown) {
    const back = (msg: ReactNode, target = "invalid") => {
      setStep("form");
      setMessage(msg);
      goTo(target);
    };
    if (!isApiError(e)) return setMessage(errorMessage(e));
    const details = e.details as { submittedAt?: string } | undefined;
    switch (e.code) {
      case "ALREADY_REGISTERED":
        return back(<AlreadyRegistered check={{ edition: { id: edition.id, year: edition.year, name: edition.name }, registration: details?.submittedAt ? { status: "SUBMITTED", submittedAt: details.submittedAt } : null }} />, "section-school");
      case "REGISTRATION_CLOSED":
      case "EDITION_NOT_FOUND":
        setMessage(e.message || "Registration is closed.");
        onClosed();
        return;
      case "IDEMPOTENCY_KEY_REUSED":
        keyRef.current = null;
        return setMessage(
          <>
            Your earlier attempt may already have been received. <Link href="/competitions/check" className="font-semibold underline">Check registration</Link> before submitting again.
          </>,
        );
      case "SCHOOL_IN_DIRECTORY":
        setServerErrors({ "school.notListed.code": e.message });
        return back("Please check the highlighted fields.");
    }
    const fields = fieldErrorsFromDetails(e.details);
    if (Object.keys(fields).length) {
      setServerErrors(fields);
      return back("Please check the highlighted fields.");
    }
    setMessage(errorMessage(e));
  }

  if (leaving) return <LoadingBlock label="Registration received — opening the list of registered schools…" />;

  const placeErrors =
    draft.school.mode === "notListed"
      ? { province: errors["school.notListed.province"], district: errors["school.notListed.district"], sector: errors["school.notListed.sector"] }
      : {};

  if (step === "review") {
    return (
      <>
        <Heading>
          <p className="mt-2 text-sm font-semibold text-slate-800">Review your registration for {edition.name}, then submit it.</p>
        </Heading>
        {message && <div className="mb-4"><Alert tone="error">{message}</Alert></div>}
        <Review draft={draft} onEdit={edit} />
        <div className="sticky bottom-0 z-10 mt-6 flex flex-col-reverse gap-3 border-t border-slate-200 bg-white/95 py-3 backdrop-blur sm:flex-row sm:justify-end">
          <Button type="button" variant="outline" onClick={() => edit("you")} disabled={submit.isPending}>Back to the form</Button>
          <Button type="button" variant="brand" onClick={() => void send()} loading={submit.isPending} data-testid="competition-submit">
            {submit.isError ? "Try again" : "Submit registration"}
          </Button>
        </div>
      </>
    );
  }

  const s = draft.school;
  return (
    <>
      <Heading>
        <p className="mt-2 text-sm text-slate-700">
          <strong>{edition.name}</strong> · registration closes on {formatDay(edition.registrationClosesAt)}.
        </p>
      </Heading>
      <div className="sr-only" aria-live="polite">{typeof message === "string" ? message : ""}</div>
      {message && <div className="mb-4"><Alert tone="error">{message}</Alert></div>}
      <form
        noValidate
        data-competition-form
        onSubmit={(e) => {
          e.preventDefault();
          review();
        }}
        className={`flex flex-col gap-8 ${FIELDS_CLASS}`}
      >
        <Section id="you" number={1} title="You" description="The person filling in this form. We send the confirmation to your e-mail.">
          <PersonFields prefix="contact" value={draft.contact} onChange={(v) => update("contact", (d) => ({ ...d, contact: v }))} errors={errors} onBlur={touch} />
          <SelectField
            label="Your role at the school"
            value={draft.contact.role}
            onChange={(v) => {
              update("contact", (d) => ({ ...d, contact: { ...d.contact, role: v as RegistrationDraft["contact"]["role"] } }));
              touch("contact.role");
            }}
            options={CONTACT_ROLES.map((r) => ({ value: r, label: CONTACT_ROLE_LABEL[r] }))}
            error={errors["contact.role"]}
          />
          {draft.contact.role === "OTHER" && (
            <TextField
              label="Describe your role"
              required
              value={draft.contact.roleOther}
              onChange={(e) => update("contact", (d) => ({ ...d, contact: { ...d.contact, roleOther: e.target.value } }))}
              onBlur={() => touch("contact.roleOther")}
              error={errors["contact.roleOther"]}
              maxLength={60}
            />
          )}
        </Section>

        <Section id="school" number={2} title="School" description="Choose your school from the official list. If you cannot find it, choose “My school is not listed”.">
          <SchoolPicker
            place={{ province: s.province, district: s.district, sector: s.sector }}
            onPlace={setPlace}
            schoolId={s.schoolId}
            notListed={s.mode === "notListed"}
            onSchool={(row) => void chooseSchool(row)}
            onNotListed={() => update("school", (d) => ({ ...d, school: { ...d.school, mode: "notListed", schoolId: "", schoolName: "", schoolCode: "" }, coordinator: { ...d.coordinator, record: null } }))}
            errors={errors}
            placeErrors={placeErrors}
          />
          {s.mode === "notListed" && (
            <>
              <Wide>
                <TextField
                  label="School name"
                  required
                  value={s.notListed.name}
                  onChange={(e) => update("school.notListed.name", (d) => ({ ...d, school: { ...d.school, notListed: { ...d.school.notListed, name: e.target.value } } }))}
                  onBlur={() => touch("school.notListed.name")}
                  error={errors["school.notListed.name"]}
                  maxLength={120}
                />
              </Wide>
              <TextField
                label="School code"
                required
                inputMode="numeric"
                value={s.notListed.code}
                onChange={(e) => update("school.notListed.code", (d) => ({ ...d, school: { ...d.school, notListed: { ...d.school.notListed, code: e.target.value } } }))}
                onBlur={() => {
                  touch("school.notListed.code");
                  const code = cleanCode(s.notListed.code);
                  if (/^\d{6}$/.test(code) && check?.key !== `code:${code}`) void runCheck(`code:${code}`, { schoolCode: code });
                }}
                error={errors["school.notListed.code"]}
                hint="The school's 6-digit code (the school's office has it)."
                maxLength={8}
              />
              <TextField
                label="Cell (optional)"
                value={s.notListed.cell}
                onChange={(e) => update("school.notListed.cell", (d) => ({ ...d, school: { ...d.school, notListed: { ...d.school.notListed, cell: e.target.value } } }))}
                onBlur={() => touch("school.notListed.cell")}
                error={errors["school.notListed.cell"]}
                maxLength={60}
              />
            </>
          )}
          {current?.status === "checking" && <Wide><p className="text-xs text-slate-600" role="status">Checking whether this school is already registered…</p></Wide>}
          {current?.status === "error" && <Wide><Alert tone="info">{current.message}</Alert></Wide>}
          {registered && (
            <Wide>
              <Alert tone="error"><AlreadyRegistered check={registered} /></Alert>
            </Wide>
          )}
          <SelectField
            label="Type of school"
            value={draft.schoolType}
            onChange={(v) => {
              update("schoolType", (d) => ({ ...d, schoolType: v as RegistrationDraft["schoolType"] }));
              touch("schoolType");
            }}
            options={SCHOOL_TYPES.map((t) => ({ value: t, label: SCHOOL_TYPE_LABEL[t] }))}
            error={errors.schoolType}
          />
          <Wide>
            <h3 className="text-sm font-bold text-slate-800">Head teacher</h3>
          </Wide>
          <PersonFields prefix="headTeacher" value={draft.headTeacher} onChange={(v) => update("headTeacher", (d) => ({ ...d, headTeacher: v }))} errors={errors} onBlur={touch} />
          <BankFields
            prefix="schoolBank"
            title="School bank details"
            value={draft.schoolBank}
            onChange={(v) => update("schoolBank", (d) => ({ ...d, schoolBank: v }))}
            banks={banks}
            banksError={banksError}
            errors={errors}
            onBlur={touch}
          />
        </Section>

        <Section id="teacher" number={3} title="Coordinating teacher" description="One teacher coordinates the competition at your school for Mathematics, Physics and Computing.">
          {recordHint && (
            <Wide>
              <PrimaryTeacherCard
                hint={recordHint}
                using={!!draft.coordinator.record}
                onUse={() => update("coordinator", (d) => ({ ...d, coordinator: { ...d.coordinator, record: recordHint, firstName: "", lastName: "", email: "", phone: "", testDeliveryEmail: "" } }))}
                onOther={() => update("coordinator", (d) => ({ ...d, coordinator: { ...d.coordinator, record: null } }))}
                error={errors["coordinator.useSchoolRecord"]}
              />
            </Wide>
          )}
          {draft.coordinator.record ? (
            <>
              <TextField
                label={draft.coordinator.record.hasPhone ? "Another phone number (optional)" : "Phone number"}
                required={!draft.coordinator.record.hasPhone}
                type="tel"
                inputMode="tel"
                autoComplete="off"
                value={draft.coordinator.phone}
                onChange={(e) => update("coordinator.phone", (d) => ({ ...d, coordinator: { ...d.coordinator, phone: e.target.value } }))}
                onBlur={() => touch("coordinator.phone")}
                error={errors["coordinator.phone"]}
                hint={draft.coordinator.record.hasPhone ? `Leave empty to use the number in our records (${draft.coordinator.record.phone}).` : "Our records have no phone number for this teacher."}
                maxLength={20}
              />
              <Wide>
                <TextField
                  label="E-mail for receiving the tests (optional)"
                  type="email"
                  inputMode="email"
                  autoComplete="off"
                  value={draft.coordinator.testDeliveryEmail}
                  onChange={(e) => update("coordinator.testDeliveryEmail", (d) => ({ ...d, coordinator: { ...d.coordinator, testDeliveryEmail: e.target.value } }))}
                  onBlur={() => touch("coordinator.testDeliveryEmail")}
                  error={errors["coordinator.testDeliveryEmail"]}
                  hint={`Leave empty to send the tests to the teacher's e-mail (${draft.coordinator.record.email}).`}
                  maxLength={254}
                />
              </Wide>
            </>
          ) : (
            <PersonFields prefix="coordinator" value={draft.coordinator} onChange={(v) => update("coordinator", (d) => ({ ...d, coordinator: { ...d.coordinator, ...v } }))} errors={errors} onBlur={touch} />
          )}
          {!draft.coordinator.record && <Wide>
            <TextField
              label="E-mail for receiving the tests"
              required
              type="email"
              inputMode="email"
              autoComplete="off"
              value={draft.coordinator.testDeliveryEmail}
              onChange={(e) => update("coordinator.testDeliveryEmail", (d) => ({ ...d, coordinator: { ...d.coordinator, testDeliveryEmail: e.target.value } }))}
              onBlur={() => touch("coordinator.testDeliveryEmail")}
              error={errors["coordinator.testDeliveryEmail"]}
              hint={
                <>
                  Where we send the competition tests. It may be the same as the teacher&apos;s e-mail.{" "}
                  <button
                    type="button"
                    className="inline-flex min-h-10 items-center font-semibold text-brand underline"
                    onClick={() => update("coordinator.testDeliveryEmail", (d) => ({ ...d, coordinator: { ...d.coordinator, testDeliveryEmail: d.coordinator.email.trim() } }))}
                  >
                    Use the teacher&apos;s e-mail
                  </button>
                </>
              }
              maxLength={254}
            />
          </Wide>}
          <BankFields
            prefix="coordinatorBank"
            title="Teacher's bank details"
            value={draft.coordinatorBank}
            onChange={(v) => update("coordinatorBank", (d) => ({ ...d, coordinatorBank: v }))}
            banks={banks}
            banksError={banksError}
            errors={errors}
            onBlur={touch}
          />
        </Section>

        <Section id="students" number={4} title={COUNTS_TITLE} description={`${COUNTS_HELP}.`}>
          {COUNT_FIELDS.map((f) => (
            <div key={f}>
              <TextField
                label={COUNT_LABEL[f]}
                inputMode="numeric"
                value={draft.studentCounts[f]}
                placeholder="0"
                onChange={(e) => update(`studentCounts`, (d) => ({ ...d, studentCounts: { ...d.studentCounts, [f]: e.target.value } }))}
                onBlur={() => touch(`studentCounts.${f}`)}
                error={errors[`studentCounts.${f}`]}
                aria-invalid={errors[`studentCounts.${f}`] || errors.studentCounts ? true : undefined}
                maxLength={5}
              />
              {warnings[f] && !errors[`studentCounts.${f}`] && <p className="mt-1.5 text-xs font-medium text-amber-700" role="status">{warnings[f]}</p>}
            </div>
          ))}
          {errors.studentCounts && (
            <Wide>
              <p className="text-sm text-red-600" role="alert">{errors.studentCounts}</p>
            </Wide>
          )}
        </Section>

        <Section id="extra" number={5} title="Extra">
          <Wide>
            <TextArea label="Comments" value={draft.comments} onChange={(v) => update("comments", (d) => ({ ...d, comments: v }))} error={errors.comments} max={MAX_TEXT} />
          </Wide>
          <Wide>
            <TextArea label="Additional information" value={draft.additionalInfo} onChange={(v) => update("additionalInfo", (d) => ({ ...d, additionalInfo: v }))} error={errors.additionalInfo} max={MAX_TEXT} />
          </Wide>
        </Section>

        <div className="sticky bottom-0 z-10 border-t border-slate-200 bg-white/95 py-3 backdrop-blur">
          <Button type="submit" variant="brand" className="w-full" data-testid="competition-review">
            Review registration
          </Button>
        </div>
      </form>
    </>
  );
}

function AlreadyRegistered({ check }: { check: Pick<RegistrationCheck, "edition" | "registration"> }) {
  const r = check.registration;
  return (
    <span data-testid="already-registered">
      This school is already registered{check.edition ? ` for ${check.edition.name}` : ""}
      {r ? ` (since ${formatDay(r.submittedAt)}, ${REGISTRATION_STATUS_LABEL[r.status]?.toLowerCase() ?? r.status})` : ""}. It cannot be registered again.{" "}
      <Link href="/competitions/check" className="font-semibold underline">Check registration</Link>, or contact ROF to change its details.
    </span>
  );
}

// ─── Review ─────────────────────────────────────────────────────────────────

function Rows({ rows }: { rows: [string, ReactNode][] }) {
  return (
    <dl className="grid grid-cols-1 gap-x-6 gap-y-2 sm:grid-cols-2">
      {rows.map(([k, v]) => (
        <div key={k} className="min-w-0">
          <dt className="text-xs text-slate-600">{k}</dt>
          <dd className="break-words text-sm text-slate-900">{v || "—"}</dd>
        </div>
      ))}
    </dl>
  );
}

const fullName = (p: { firstName: string; lastName: string }) => `${p.firstName.trim()} ${p.lastName.trim()}`.trim();

function bankRow(b: { bankName: string; accountNumber: string }): string {
  return b.bankName ? `${b.bankName} · ${b.accountNumber.trim()}` : "Not given";
}

function Review({ draft: d, onEdit }: { draft: RegistrationDraft; onEdit: (s: SectionId) => void }) {
  const counts = countsOf(d);
  const s = d.school;
  const content: Record<SectionId, [string, ReactNode][]> = {
    you: [
      ["Name", fullName(d.contact)],
      ["Role", d.contact.role === "OTHER" ? d.contact.roleOther.trim() : d.contact.role ? CONTACT_ROLE_LABEL[d.contact.role] : ""],
      ["E-mail", d.contact.email.trim().toLowerCase()],
      ["Phone", d.contact.phone],
    ],
    school: [
      ["School", s.mode === "listed" ? `${s.schoolName}${s.schoolCode ? ` (${s.schoolCode})` : ""}` : `${s.notListed.name.trim()} (${cleanCode(s.notListed.code)}) — not listed`],
      ["Place", [s.province, s.district, s.sector, s.mode === "notListed" ? s.notListed.cell.trim() : ""].filter(Boolean).join(" · ")],
      ["Type of school", d.schoolType ? SCHOOL_TYPE_LABEL[d.schoolType] : ""],
      ["Head teacher", fullName(d.headTeacher)],
      ["Head teacher's e-mail", d.headTeacher.email.trim().toLowerCase()],
      ["Head teacher's phone", d.headTeacher.phone],
      ["School bank", bankRow(d.schoolBank)],
    ],
    teacher: d.coordinator.record
      ? [
          ["Coordinating teacher", `${d.coordinator.record.name} (from our records)`],
          ["E-mail", d.coordinator.record.email],
          ["Phone", d.coordinator.phone.trim() ? d.coordinator.phone : d.coordinator.record.phone ?? ""],
          ["E-mail for receiving the tests", d.coordinator.testDeliveryEmail.trim() ? d.coordinator.testDeliveryEmail.trim().toLowerCase() : `The teacher's e-mail (${d.coordinator.record.email})`],
          ["Teacher's bank", bankRow(d.coordinatorBank)],
        ]
      : [
          ["Coordinating teacher", fullName(d.coordinator)],
          ["E-mail", d.coordinator.email.trim().toLowerCase()],
          ["Phone", d.coordinator.phone],
          ["E-mail for receiving the tests", d.coordinator.testDeliveryEmail.trim().toLowerCase()],
          ["Teacher's bank", bankRow(d.coordinatorBank)],
        ],
    students: [
      ...COUNT_FIELDS.map((f) => [`Estimated ${COUNT_SHORT[f]}`, String(counts[f])] as [string, ReactNode]),
      ["Estimated total", String(counts.primaryP5P6 + counts.juniorS1S3 + counts.seniorS4S5)],
    ],
    extra: [
      ["Comments", d.comments.trim() || "None"],
      ["Additional information", d.additionalInfo.trim() || "None"],
    ],
  };
  return (
    <div className="space-y-4" data-testid="competition-review-summary">
      {SECTIONS.map((sec) => (
        <section key={sec.id} className="rounded-xl border border-slate-200 p-4" aria-labelledby={`review-${sec.id}`}>
          <div className="mb-3 flex items-center justify-between gap-3">
            <h2 id={`review-${sec.id}`} className="text-base font-bold text-slate-900">{sec.title}</h2>
            <button type="button" onClick={() => onEdit(sec.id)} className="inline-flex min-h-10 items-center gap-1.5 rounded-lg px-3 text-sm font-semibold text-brand hover:bg-brand-50" aria-label={`Edit ${sec.title}`}>
              <Pencil className="h-4 w-4" aria-hidden="true" /> Edit
            </button>
          </div>
          <Rows rows={content[sec.id]} />
        </section>
      ))}
    </div>
  );
}


// ─── "Use our records" ────────────────────────────────────────────────────────

/**
 * Owner 2026-12-08: after choosing the school, offer its primary teacher from our records as the coordinator. Only a
 * masked summary is shown; the server fills the real name, e-mail and phone when the form is submitted.
 */
function PrimaryTeacherCard({ hint, using, onUse, onOther, error }: { hint: PrimaryTeacherHint; using: boolean; onUse: () => void; onOther: () => void; error?: string }) {
  return (
    <div className={`rounded-xl border p-4 ${using ? "border-brand bg-brand-light" : "border-gray-300 bg-white"}`} data-testid="primary-teacher-card">
      <p className="text-sm font-semibold text-gray-900">{using ? "Using the primary teacher from our records" : "Our records list a primary teacher for this school"}</p>
      <p className="mt-1 text-sm text-gray-700">
        <span className="font-medium text-gray-900">{hint.name}</span>
        {" · "}
        {hint.email}
        {hint.phone ? ` · ${hint.phone}` : ""}
      </p>
      <p className="mt-1 text-xs text-gray-600">For privacy we show these details partly hidden. We use the full details from the teacher&apos;s account.</p>
      {error && <p className="mt-2 text-sm text-red-700" role="alert">{error}</p>}
      <div className="mt-3 flex flex-col gap-2 sm:flex-row">
        {using ? (
          <button type="button" onClick={onOther} className="inline-flex min-h-11 items-center justify-center rounded-lg border border-gray-300 bg-white px-4 text-sm font-medium text-gray-900 hover:bg-gray-100">
            Enter another teacher instead
          </button>
        ) : (
          <button type="button" onClick={onUse} className="inline-flex min-h-11 items-center justify-center rounded-lg bg-brand px-4 text-sm font-medium text-white hover:bg-brand-dark">
            Use this teacher
          </button>
        )}
      </div>
    </div>
  );
}
