/**
 * Competitions administration: the edition shown by default, the edition form's rules and the correction form's
 * changed sections. Pure; tested in tests/competitions-admin.test.mjs.
 */
import type { CompetitionEditionStatus, Edition, EditionInput } from "../api/competitions";

/** The edition a list opens on: the OPEN one, else the most recent year; none when there is no edition. */
export function defaultEdition<T extends Pick<Edition, "id" | "year" | "status">>(editions: readonly T[] | undefined): T | null {
  if (!editions?.length) return null;
  const open = editions.find((e) => e.status === "OPEN");
  return open ?? [...editions].sort((a, b) => b.year - a.year)[0];
}

export const EDITION_STATUSES: readonly CompetitionEditionStatus[] = ["DRAFT", "OPEN", "CLOSED", "ARCHIVED"];
export const EDITION_STATUS_LABEL: Readonly<Record<CompetitionEditionStatus, string>> = { DRAFT: "Draft", OPEN: "Open", CLOSED: "Closed", ARCHIVED: "Archived" };

export interface EditionDraft {
  year: string;
  name: string;
  status: CompetitionEditionStatus;
  /** Kigali local "YYYY-MM-DDTHH:mm" (datetime-local). */
  opensAt: string;
  closesAt: string;
  closedMessage: string;
}

export type EditionField = "year" | "name" | "opensAt" | "closesAt" | "closedMessage";

/** Year 2020–2100, a name, both dates (ISO from Kigali time), the closing after the opening. */
export function validateEdition(d: EditionDraft, toIso: (local: string) => string | null): Partial<Record<EditionField, string>> {
  const e: Partial<Record<EditionField, string>> = {};
  const y = Number(d.year);
  if (!/^\d{4}$/.test(d.year.trim()) || y < 2020 || y > 2100) e.year = "Enter a year from 2020 to 2100.";
  const name = d.name.trim();
  if (name.length < 3 || name.length > 120) e.name = "Enter a name of 3 to 120 characters.";
  const opens = toIso(d.opensAt);
  const closes = toIso(d.closesAt);
  if (!opens) e.opensAt = "Choose when registration opens.";
  if (!closes) e.closesAt = "Choose when registration closes.";
  if (opens && closes && Date.parse(closes) <= Date.parse(opens)) e.closesAt = "Registration must close after it opens.";
  if (d.closedMessage.trim().length > 1000) e.closedMessage = "Use at most 1000 characters.";
  return e;
}

export function editionBody(d: EditionDraft, toIso: (local: string) => string | null): EditionInput {
  return {
    year: Number(d.year),
    name: d.name.trim(),
    status: d.status,
    registrationOpensAt: toIso(d.opensAt)!,
    registrationClosesAt: toIso(d.closesAt)!,
    closedMessage: d.closedMessage.trim() || null,
  };
}

/** The top-level sections whose value changed (compared as JSON), for a correction that sends only what changed. */
export function changedSections<T extends Record<string, unknown>>(before: T, after: T): (keyof T)[] {
  return (Object.keys(after) as (keyof T)[]).filter((k) => JSON.stringify(before[k] ?? null) !== JSON.stringify(after[k] ?? null));
}
