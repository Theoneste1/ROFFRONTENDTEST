"use client";

/**
 * A student names their school (registration and the profile, when the backend advertises
 * `schoolAffiliations`), with the standard selection (lib/schools/school-cascade.ts):
 *
 *   Country → Province → District → Sector → School          (Rwanda)
 *
 * Every step is a plain dropdown listing only what belongs to the step before it; changing a step
 * clears every step after it. The school dropdown lists the official directory's schools of that
 * sector (GET /schools/search with the place — no search box) and ends with "My school is not
 * listed", which asks for the school's name: a missing-school request an administrator reviews.
 * Once a school is chosen its official information is shown, and it is sent by its official code
 * (or its internal id when it has none; a code is never invented).
 *
 * Another country: the school's name (international schools are not in the Rwandan directory).
 */
import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { SCHOOL_CLAIM_RULES, type SchoolClaimDraft, type SchoolClaimField } from "@/lib/accounts/school-claim";
import { schoolDirectoryApi, type DirectorySchool } from "@/lib/api/accounts";
import { RWANDA } from "@/lib/schools/countries";
import { emptyPlace, placeComplete, type Place } from "@/lib/schools/school-cascade";
import { TextField } from "@/app/components/ui/form";
import { CountrySelect, PlaceSelects, SectorSchoolSelect } from "@/app/components/schools/SchoolCascade";

export const emptyDraft = (mode: SchoolClaimDraft["mode"]): SchoolClaimDraft =>
  mode === "directory"
    ? { mode, ...emptyPlace(), school: null }
    : mode === "notListed"
      ? { mode, name: "", ...emptyPlace() }
      : { mode, country: "", name: "" };

/** "Ngoma, Huye", or the school's location text when it has no sector / district. */
export const schoolPlace = (s: Pick<DirectorySchool, "sector" | "district" | "location">) => [s.sector, s.district].filter(Boolean).join(", ") || s.location;

/** One piece of the selection, for a form that places them separately (e.g. the registration steps). */
export type SchoolClaimPiece = "country" | "province" | "district" | "sector" | "school" | "name" | "note";

const placeOf = (d: SchoolClaimDraft): Place =>
  d.mode === "abroad" ? emptyPlace() : { province: d.province ?? "", district: d.district ?? "", sector: d.sector ?? "" };

export default function SchoolClaimFields({
  value,
  onChange,
  errors,
  hideLegend = false,
  countryOptions,
  only,
  labelPrefix = "",
  askCodeForCodeless = false,
  listOnly = false,
}: {
  value: SchoolClaimDraft;
  onChange: (d: SchoolClaimDraft) => void;
  errors: Partial<Record<SchoolClaimField, string>>;
  /** The form already titles this part (e.g. "Your school"): the legend stays for screen readers only. */
  hideLegend?: boolean;
  /** Every country from the reference list (capability `countries`); default: the built-in list. */
  countryOptions?: { value: string; label: string }[];
  /** Only this piece, without the fieldset (nothing when the piece does not apply, e.g. a province for a school abroad). */
  only?: SchoolClaimPiece;
  /** Before the labels of the country, province, district and sector (e.g. "School ": "School country", "School province"). */
  labelPrefix?: string;
  /** Registration (capability schoolCodeAtRegistration): a chosen school without a code asks for its code. */
  askCodeForCodeless?: boolean;
  /** Rwanda only from the list: no "My school is not listed" (student registration, owner 2026-12-19). */
  listOnly?: boolean;
}) {
  const country = value.mode === "abroad" ? value.country : RWANDA;
  const place = placeOf(value);
  if (only) {
    const abroad = value.mode === "abroad";
    switch (only) {
      case "country":
        return <CountrySelect label={labelPrefix ? `${labelPrefix}country` : undefined} options={countryOptions} value={country} onChange={(c) => onChange(c === RWANDA ? emptyDraft("directory") : { mode: "abroad", country: c, name: "" })} error={errors.country} />;
      case "province":
      case "district":
      case "sector":
        return abroad ? null : <PlaceSelects only={only} labelPrefix={labelPrefix} value={place} onChange={(p) => onChange({ mode: "directory", ...p, school: null })} errors={{ province: errors.province, district: errors.district, sector: errors.sector }} />;
      case "school":
        return !abroad && placeComplete(place) ? (
          <div className="space-y-3">
            <SchoolSelect place={place} value={value} onChange={onChange} errors={errors} listOnly={listOnly} />
            {askCodeForCodeless && <CodelessSchoolCode value={value} onChange={onChange} errors={errors} />}
          </div>
        ) : null;
      case "name":
        return value.mode === "abroad" ? (value.country ? <AbroadName value={value} onChange={onChange} errors={errors} /> : null) : value.mode === "notListed" ? <NotListedName place={place} value={value} onChange={onChange} errors={errors} /> : null;
      case "note":
        return <SchoolNote />;
    }
  }
  return (
    <fieldset className="space-y-4" data-testid="school-claim">
      <legend className={hideLegend ? "sr-only" : "mb-2 block text-sm font-semibold text-slate-700"}>
        School <span className="text-red-500">*</span>
      </legend>
      <CountrySelect
        options={countryOptions}
        value={country}
        // Changing the country clears every later step.
        onChange={(c) => onChange(c === RWANDA ? emptyDraft("directory") : { mode: "abroad", country: c, name: "" })}
        error={errors.country}
      />
      {value.mode === "abroad" ? (
        value.country && <AbroadName value={value} onChange={onChange} errors={errors} />
      ) : (
        <>
          {/* A new province / district / sector clears the school (and a not-listed name). */}
          <PlaceSelects value={place} onChange={(p) => onChange({ mode: "directory", ...p, school: null })} errors={{ province: errors.province, district: errors.district, sector: errors.sector }} />
          {placeComplete(place) && (
            <div className="space-y-3">
              <SchoolSelect place={place} value={value} onChange={onChange} errors={errors} listOnly={listOnly} />
              {askCodeForCodeless && <CodelessSchoolCode value={value} onChange={onChange} errors={errors} />}
              {value.mode === "notListed" && <NotListedName place={place} value={value} onChange={onChange} errors={errors} />}
            </div>
          )}
        </>
      )}
      <SchoolNote />
    </fieldset>
  );
}

/** A chosen school without a code: its code, required (owner 2026-11-23). */
function CodelessSchoolCode({ value, onChange, errors }: { value: SchoolClaimDraft; onChange: (d: SchoolClaimDraft) => void; errors: Partial<Record<SchoolClaimField, string>> }) {
  if (value.mode !== "directory" || !value.school || value.school.code !== null) return null;
  return (
    <TextField
      label="School code"
      name="newSchoolCode"
      required
      inputMode="numeric"
      maxLength={7}
      placeholder="6 digits"
      value={value.newCode ?? ""}
      onChange={(e) => onChange({ ...value, newCode: e.target.value.replace(/[^\d ]/g, "").slice(0, 7) })}
      error={errors.newSchoolCode}
      hint={`${value.school.name} has no code in our list yet. Enter its official 6-digit school code (the school's office has it).`}
      data-testid="new-school-code"
    />
  );
}

function SchoolNote() {
  return <p className="text-xs text-slate-600">An administrator verifies your school before it is shown as confirmed.</p>;
}

function AbroadName({ value, onChange, errors }: { value: Extract<SchoolClaimDraft, { mode: "abroad" }>; onChange: (d: SchoolClaimDraft) => void; errors: Partial<Record<SchoolClaimField, string>> }) {
  return <TextField label="School name" name="schoolName" required maxLength={SCHOOL_CLAIM_RULES.nameMax} value={value.name} onChange={(e) => onChange({ ...value, name: e.target.value })} error={errors.schoolName} hint="As it is written by the school." />;
}

function SchoolSelect({
  place,
  value,
  onChange,
  errors,
  listOnly = false,
}: {
  place: Place;
  value: Exclude<SchoolClaimDraft, { mode: "abroad" }>;
  onChange: (d: SchoolClaimDraft) => void;
  errors: Partial<Record<SchoolClaimField, string>>;
  listOnly?: boolean;
}) {
  // listOnly (student registration, owner 2026-12-19): "My school is not in this list" opens a search of the whole list
  // by name; the student still chooses a listed school (it may be in another sector than the one chosen).
  const [finding, setFinding] = useState(false);
  const pick = (s: DirectorySchool) => {
    setFinding(false);
    onChange({
      mode: "directory",
      province: s.province ?? place.province, district: s.district ?? place.district, sector: s.sector ?? place.sector,
      school: { id: s.id, code: s.code, name: s.name, place: schoolPlace(s), location: s.location, district: s.district, sector: s.sector },
    });
  };
  return (
    <>
    <SectorSchoolSelect
      place={place}
      schoolId={value.mode === "directory" && !finding ? value.school?.id ?? "" : ""}
      placeholder="Choose your school"
      notListed={listOnly
        ? { selected: finding, onSelect: () => { setFinding(true); onChange({ mode: "directory", ...place, school: null }); }, label: "My school is not in this list" }
        : { selected: value.mode === "notListed", onSelect: () => onChange({ mode: "notListed", name: "", ...place }) }}
      onChange={(s) =>
        onChange({
          mode: "directory",
          ...place,
          school: s ? { id: s.id, code: s.code, name: s.name, place: schoolPlace(s), location: s.location, district: s.district, sector: s.sector } : null,
        })
      }
      error={errors.school}
    />
    {listOnly && finding && <SchoolNameSearch onPick={pick} />}
    {listOnly && placeComplete(place) && !finding && (
      <p className="mt-1.5 text-xs text-slate-600" data-testid="school-list-only-hint">Not in this list? Choose &ldquo;My school is not in this list&rdquo; to search all schools by name.</p>
    )}
    </>
  );
}

/** Search every school of the list by name (or code); choosing one fills in its province, district and sector. */
function SchoolNameSearch({ onPick }: { onPick: (s: DirectorySchool) => void }) {
  const [text, setText] = useState("");
  const [q, setQ] = useState("");
  useEffect(() => {
    const t = setTimeout(() => setQ(text.trim()), 300);
    return () => clearTimeout(t);
  }, [text]);
  const results = useQuery({ queryKey: ["school-name-search", q], queryFn: () => schoolDirectoryApi.search({ q }), enabled: q.length >= 2, staleTime: 60_000 });
  return (
    <div className="mt-3 space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3" data-testid="school-name-search">
      <TextField label="Type your school's name" name="schoolSearch" value={text} onChange={(e) => setText(e.target.value)} placeholder="For example: African Olympiad Academy" autoComplete="off" />
      {q.length >= 2 && (
        results.isPending ? <p className="text-xs text-slate-600">Searching…</p>
        : results.isError ? <p className="text-xs text-red-700">The search did not work. Check your connection and try again.</p>
        : results.data.length === 0 ? (
          <p className="text-xs text-slate-700" data-testid="school-name-search-none">No school found with this name. Check the spelling, or ask your teacher or contact ROF before registering.</p>
        ) : (
          <ul className="space-y-1" data-testid="school-name-search-results">
            {results.data.map((s) => (
              <li key={s.id}>
                <button type="button" className="w-full rounded-lg bg-white px-3 py-2 text-left text-sm ring-1 ring-slate-200 hover:ring-brand" onClick={() => onPick(s)}>
                  <span className="block font-semibold text-slate-900">{s.name}</span>
                  <span className="block text-xs text-slate-600">{[s.sector, s.district, s.province].filter(Boolean).join(", ") || s.location}{s.code ? ` · code ${s.code}` : ""}</span>
                </button>
              </li>
            ))}
          </ul>
        )
      )}
    </div>
  );
}

function NotListedName({
  place,
  value,
  onChange,
  errors,
}: {
  place: Place;
  value: Extract<SchoolClaimDraft, { mode: "notListed" }>;
  onChange: (d: SchoolClaimDraft) => void;
  errors: Partial<Record<SchoolClaimField, string>>;
}) {
  return (
    <TextField
      label="School name"
      name="schoolName"
      required
      maxLength={SCHOOL_CLAIM_RULES.nameMax}
      value={value.name}
      onChange={(e) => onChange({ ...value, name: e.target.value })}
      error={errors.schoolName}
      hint={`Your school in ${place.sector}, ${place.district}. An administrator adds it to the directory and verifies it.`}
    />
  );
}
