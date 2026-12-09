/**
 * Competition resources (contract v1 + amendment C): the manager's form rules and the library's grouping. Pure; tested
 * in tests/competitions-resources.test.mjs.
 */
import type { CompetitionCategory, CompetitionResource, CompetitionResourceLanguage, CompetitionResourceType, CompetitionSubject, EditionRef } from "../api/competitions";
import { SUBJECTS } from "./rules";

export const RESOURCE_FILE_RULES = {
  maxFiles: 1,
  maxFileBytes: 25 * 1024 * 1024,
  accept: ".pdf,.doc,.docx,.pptx,.png,.jpg,.jpeg",
  label: "PDF, Word, PowerPoint or an image (PNG, JPG) — up to 25 MB",
};

export interface ResourceDraft {
  title: string;
  description: string;
  category: CompetitionCategory | "";
  subject: CompetitionSubject | "";
  type: CompetitionResourceType | "";
  /** Owner 2026-12-09: English by default. */
  language: CompetitionResourceLanguage;
  academicYear: string;
  editionId: string;
  status: "DRAFT" | "PUBLISHED";
}

export const emptyResourceDraft = (year: number): ResourceDraft => ({
  title: "", description: "", category: "", subject: "", type: "", language: "ENGLISH", academicYear: String(year), editionId: "", status: "DRAFT",
});

/** Amendment C: choosing an edition sets the academic year to the edition's year (and the form locks it). */
export function withEdition(d: ResourceDraft, edition: EditionRef | null | undefined): ResourceDraft {
  if (!edition) return { ...d, editionId: "" };
  return { ...d, editionId: edition.id, academicYear: String(edition.year) };
}

export type ResourceField = "title" | "description" | "category" | "subject" | "type" | "academicYear" | "questionPaper";

export function validateResource(d: ResourceDraft, currentYear: number, opts: { needsQuestionPaper: boolean; hasQuestionPaper: boolean }): Partial<Record<ResourceField, string>> {
  const e: Partial<Record<ResourceField, string>> = {};
  const title = d.title.trim();
  if (title.length < 3 || title.length > 150) e.title = "Enter a title of 3 to 150 characters.";
  if (d.description.trim().length > 2000) e.description = "Use at most 2000 characters.";
  if (!d.category) e.category = "Choose the category.";
  if (!d.subject) e.subject = "Choose the subject.";
  if (!d.type) e.type = "Choose the type.";
  const y = Number(d.academicYear);
  if (!/^\d{4}$/.test(d.academicYear.trim()) || y < 2000 || y > currentYear + 1) e.academicYear = `Enter a year from 2000 to ${currentYear + 1}.`;
  if (opts.needsQuestionPaper && !opts.hasQuestionPaper) e.questionPaper = "Add the question paper.";
  return e;
}

/** The multipart body of POST /admin/competitions/resources. */
export function resourceFormData(d: ResourceDraft, questionPaper: File, markingGuide: File | null): FormData {
  const f = new FormData();
  f.append("title", d.title.trim());
  f.append("description", d.description.trim());
  f.append("category", d.category);
  f.append("subject", d.subject);
  f.append("type", d.type);
  f.append("language", d.language);
  f.append("academicYear", String(Number(d.academicYear)));
  if (d.editionId) f.append("editionId", d.editionId);
  f.append("status", d.status);
  f.append("questionPaper", questionPaper);
  if (markingGuide) f.append("markingGuide", markingGuide);
  return f;
}

export interface SubjectGroup<T> {
  subject: CompetitionSubject;
  years: { year: number; items: T[] }[];
}

/** The library: by subject (Mathematics, Physics, Computing), then by year (newest first), titles in order. */
export function groupResources<T extends Pick<CompetitionResource, "subject" | "academicYear" | "title">>(items: readonly T[]): SubjectGroup<T>[] {
  const out: SubjectGroup<T>[] = [];
  for (const subject of SUBJECTS) {
    const ofSubject = items.filter((i) => i.subject === subject);
    if (!ofSubject.length) continue;
    const years = [...new Set(ofSubject.map((i) => i.academicYear))].sort((a, b) => b - a);
    out.push({
      subject,
      years: years.map((year) => ({
        year,
        items: ofSubject.filter((i) => i.academicYear === year).sort((a, b) => a.title.localeCompare(b.title, "en", { sensitivity: "base" })),
      })),
    });
  }
  return out;
}
