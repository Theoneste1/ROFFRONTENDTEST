"use client";

/**
 * Building blocks of the public competition registration form: sections, dropdowns, phone and e-mail fields, the
 * school picker (province → district → sector → searchable school, or "My school is not listed") and the optional bank
 * details. Inputs are at least 44px high (16px text on phones: no zoom), one column on phones.
 */
import { useId, type ReactNode } from "react";
import { PHONE_HINT } from "@/lib/accounts/phone";
import type { DirectorySchool } from "@/lib/api/accounts";
import type { BankInput, CompetitionBank } from "@/lib/api/competitions";
import { NOT_LISTED, placeComplete, type Place } from "@/lib/schools/school-cascade";
import { tidyPhone, type FieldErrors } from "@/lib/competitions/registration";
import { TextField } from "@/app/components/ui/form";
import SearchableSelect from "@/app/components/ui/SearchableSelect";
import { PlaceSelects, useSchoolsInSector } from "@/app/components/schools/SchoolCascade";

/** Larger text on phones (no zoom on iOS) and a 44px minimum height for every control inside. */
export const FIELDS_CLASS = "[&_:is(input,select,textarea)]:min-h-11 [&_:is(input,select,textarea)]:text-base sm:[&_:is(input,select,textarea)]:text-sm";

export function Section({ id, number, title, description, children }: { id: string; number: number; title: string; description?: ReactNode; children: ReactNode }) {
  return (
    <section id={`section-${id}`} aria-labelledby={`section-${id}-title`} className="scroll-mt-6 border-t border-slate-200 pt-6 first:border-t-0 first:pt-0">
      <h2 id={`section-${id}-title`} className="flex items-center gap-3 text-lg font-bold text-slate-900">
        <span className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full bg-brand text-sm text-white" aria-hidden="true">
          {number}
        </span>
        {title}
      </h2>
      {description && <p className="mt-1 text-sm text-slate-600">{description}</p>}
      <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">{children}</div>
    </section>
  );
}

/** Spans both columns. */
export function Wide({ children }: { children: ReactNode }) {
  return <div className="sm:col-span-2">{children}</div>;
}

export function SelectField({
  label, value, onChange, options, error, hint, placeholder = "Choose", required = true, testId,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: readonly { value: string; label: string }[];
  error?: string;
  hint?: ReactNode;
  placeholder?: string;
  required?: boolean;
  testId?: string;
}) {
  const id = useId();
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined;
  return (
    <div>
      <label htmlFor={id} className="mb-2 block text-sm font-semibold text-slate-700">
        {label} {required ? <span className="text-red-500">*</span> : <span className="font-normal text-slate-600">(optional)</span>}
      </label>
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        data-testid={testId}
        className={`w-full rounded-lg border bg-white px-4 py-3 text-sm text-slate-800 focus:outline-none focus:ring-2 ${error ? "border-red-400 focus:ring-red-500/20" : "border-slate-300 focus:border-brand focus:ring-brand/20"}`}
      >
        <option value="">{placeholder}</option>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      {error ? (
        <p id={`${id}-error`} className="mt-1.5 text-xs text-red-600">{error}</p>
      ) : hint ? (
        <p id={`${id}-hint`} className="mt-1.5 text-xs text-slate-600">{hint}</p>
      ) : null}
    </div>
  );
}

export function TextArea({ label, value, onChange, error, hint, max }: { label: string; value: string; onChange: (v: string) => void; error?: string; hint?: string; max: number }) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="mb-2 block text-sm font-semibold text-slate-700">
        {label} <span className="font-normal text-slate-600">(optional)</span>
      </label>
      <textarea
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        rows={4}
        maxLength={max + 200}
        aria-invalid={error ? true : undefined}
        aria-describedby={`${id}-help`}
        className={`w-full rounded-lg border bg-white px-4 py-3 text-sm text-slate-800 focus:outline-none focus:ring-2 ${error ? "border-red-400 focus:ring-red-500/20" : "border-slate-300 focus:border-brand focus:ring-brand/20"}`}
      />
      <p id={`${id}-help`} className={`mt-1.5 text-xs ${error ? "text-red-600" : "text-slate-600"}`}>
        {error ?? `${hint ? `${hint} ` : ""}${value.length}/${max} characters.`}
      </p>
    </div>
  );
}

export interface PersonValue {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
}

/** First and last name, e-mail and phone of one person; errors keyed `${prefix}.field`. */
export function PersonFields<T extends PersonValue>({
  prefix, value, onChange, errors, onBlur, emailLabel = "E-mail address",
}: {
  prefix: string;
  value: T;
  onChange: (v: T) => void;
  errors: FieldErrors;
  onBlur: (path: string) => void;
  emailLabel?: string;
}) {
  const set = (k: keyof PersonValue) => (e: { target: { value: string } }) => onChange({ ...value, [k]: e.target.value });
  return (
    <>
      <TextField label="First name" required value={value.firstName} onChange={set("firstName")} onBlur={() => onBlur(`${prefix}.firstName`)} error={errors[`${prefix}.firstName`]} autoComplete="off" maxLength={80} />
      <TextField label="Last name" required value={value.lastName} onChange={set("lastName")} onBlur={() => onBlur(`${prefix}.lastName`)} error={errors[`${prefix}.lastName`]} autoComplete="off" maxLength={80} />
      <TextField
        label={emailLabel}
        required
        type="email"
        inputMode="email"
        autoComplete="off"
        value={value.email}
        onChange={set("email")}
        onBlur={() => {
          onChange({ ...value, email: value.email.trim() });
          onBlur(`${prefix}.email`);
        }}
        error={errors[`${prefix}.email`]}
        maxLength={254}
      />
      <TextField
        label="Phone number"
        required
        type="tel"
        inputMode="tel"
        autoComplete="off"
        value={value.phone}
        onChange={set("phone")}
        onBlur={() => {
          onChange({ ...value, phone: tidyPhone(value.phone) });
          onBlur(`${prefix}.phone`);
        }}
        error={errors[`${prefix}.phone`]}
        hint={PHONE_HINT}
        maxLength={25}
      />
    </>
  );
}

/** The optional bank details: a bank from GET /competitions/banks and the account number (its instruction below it). */
export function BankFields({
  prefix, title, value, onChange, banks, errors, onBlur, banksError,
}: {
  prefix: string;
  title: string;
  value: BankInput;
  onChange: (v: BankInput) => void;
  banks: readonly CompetitionBank[];
  errors: FieldErrors;
  onBlur: (path: string) => void;
  banksError?: boolean;
}) {
  const bank = banks.find((b) => b.name === value.bankName);
  return (
    <>
      <Wide>
        <h3 className="text-sm font-bold text-slate-800">{title} <span className="font-normal text-slate-600">(optional)</span></h3>
        {banksError && <p className="mt-1 text-xs text-red-600" role="alert">Couldn&apos;t load the bank list. You can leave the bank details empty.</p>}
      </Wide>
      <SelectField
        label="Bank"
        required={false}
        value={value.bankName}
        onChange={(v) => {
          onChange({ ...value, bankName: v });
          onBlur(`${prefix}.bankName`);
        }}
        options={banks.map((b) => ({ value: b.name, label: b.name }))}
        placeholder="No bank details"
        error={errors[`${prefix}.bankName`]}
      />
      <TextField
        label="Account number (optional)"
        value={value.accountNumber}
        onChange={(e) => onChange({ ...value, accountNumber: e.target.value })}
        onBlur={() => onBlur(`${prefix}.accountNumber`)}
        inputMode={bank && bank.minDigits !== null ? "numeric" : "text"}
        autoComplete="off"
        maxLength={50}
        error={errors[`${prefix}.accountNumber`]}
        hint={bank?.instruction || (value.bankName ? undefined : "Choose the bank first.")}
      />
    </>
  );
}

/** A directory row; newer backends may add the school's levels and ownership (additive). */
export type SchoolRow = DirectorySchool & { levels?: Array<string | { code: string }> | null; ownership?: string | null };

/**
 * The school: province → district → sector (official list), then the school of that sector — searchable — or
 * "My school is not listed" (its name, 6-digit code and optional cell are asked by the form).
 */
export function SchoolPicker({
  place, onPlace, schoolId, notListed, onSchool, onNotListed, errors, placeErrors, allowNotListed = true,
}: {
  /** Offer "My school is not listed" (not when linking a registration to the directory). */
  allowNotListed?: boolean;
  place: Place;
  onPlace: (p: Place) => void;
  schoolId: string;
  notListed: boolean;
  onSchool: (row: SchoolRow | null) => void;
  onNotListed: () => void;
  errors: FieldErrors;
  placeErrors: Partial<Record<keyof Place, string>>;
}) {
  const schools = useSchoolsInSector(place);
  const list = (schools.data ?? []) as SchoolRow[];
  const value = notListed ? NOT_LISTED : schoolId;
  return (
    <>
      <Wide>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          {(["province", "district", "sector"] as const).map((level) => (
            <PlaceSelects key={level} only={level} value={place} onChange={onPlace} errors={placeErrors} testIdPrefix="competition" />
          ))}
        </div>
      </Wide>
      <Wide>
        {schools.isError ? (
          <p className="text-xs text-red-600" role="alert">
            Couldn&apos;t load the schools of {place.sector}.{" "}
            <button type="button" className="font-semibold underline" onClick={() => void schools.refetch()}>Try again</button>
          </p>
        ) : (
          <SearchableSelect
            label="School"
            value={value}
            onChange={(v) => (v === NOT_LISTED ? onNotListed() : onSchool(list.find((s) => s.id === v) ?? null))}
            options={[
              ...list.map((s) => ({ value: s.id, label: s.code ? `${s.name} (${s.code})` : s.name })),
              ...(allowNotListed && placeComplete(place) && !schools.isPending ? [{ value: NOT_LISTED, label: "My school is not listed" }] : []),
            ]}
            disabled={!placeComplete(place) || schools.isPending}
            placeholder={!placeComplete(place) ? "Choose the sector first" : schools.isPending ? "Loading schools…" : "Type the school's name or code"}
            error={errors["school.schoolId"]}
            hint={placeComplete(place) && !schools.isPending && list.length === 0 ? `No school is listed in ${place.sector} yet.${allowNotListed ? " Choose “My school is not listed”." : ""}` : undefined}
            testId="competition-school"
          />
        )}
      </Wide>
    </>
  );
}
