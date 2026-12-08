"use client";

/**
 * Edition settings (competitions.registrations.manage): create or edit an edition — year, name, status, dates (Kigali
 * time), closed message; the competition date and the information for schools (owner 2026-12-08, both in the
 * confirmation e-mail).
 */
import { useState } from "react";
import { Pencil, Plus } from "lucide-react";
import type { Edition } from "@/lib/api/competitions";
import { errorMessage } from "@/lib/api/errors";
import { fromKigaliInput, toKigaliInput } from "@/lib/camp-invitations/rules";
import { EDITION_STATUSES, EDITION_STATUS_LABEL, editionBody, validateEdition, type EditionDraft, type EditionField } from "@/lib/competitions/admin";
import { formatDateTime } from "@/lib/competitions/rules";
import { useSaveEdition } from "@/lib/queries/competitions";
import { Modal, btnPrimary, btnSecondary } from "@/app/admin/components/adminUi";
import { Alert, Spinner } from "@/app/components/ui/feedback";

const input = "w-full min-h-10 rounded-lg border bg-white px-3 py-2 text-sm text-gray-800 focus:outline-none focus:ring-2 focus:ring-brand/20";

function draftOf(e: Edition | null): EditionDraft {
  if (!e) {
    const y = new Date().getFullYear() + 1;
    return { year: String(y), name: `ROF Competitions ${y}`, status: "DRAFT", opensAt: "", closesAt: "", closedMessage: "", competitionAt: "", schoolInformation: "" };
  }
  return { year: String(e.year), name: e.name, status: e.status, opensAt: toKigaliInput(e.registrationOpensAt), closesAt: toKigaliInput(e.registrationClosesAt), closedMessage: e.closedMessage ?? "",
    competitionAt: e.competitionDate ? toKigaliInput(e.competitionDate) : "", schoolInformation: e.schoolInformation ?? "",
  };
}

export default function EditionSettings({ editions, onClose }: { editions: Edition[]; onClose: () => void }) {
  const [editing, setEditing] = useState<Edition | "new" | null>(editions.length ? null : "new");
  const [saved, setSaved] = useState<string | null>(null);
  return (
    <Modal title="Edition settings" onClose={onClose} wide>
      {saved && <div className="mb-3"><Alert tone="success">{saved}</Alert></div>}
      {editing ? (
        <EditionForm
          edition={editing === "new" ? null : editing}
          onCancel={() => setEditing(null)}
          onSaved={(name) => {
            setSaved(`${name} saved.`);
            setEditing(null);
          }}
        />
      ) : (
        <>
          <ul className="divide-y divide-gray-200 rounded-xl border border-gray-200">
            {[...editions].sort((a, b) => b.year - a.year).map((e) => (
              <li key={e.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                <div className="min-w-0">
                  <p className="font-semibold text-gray-900">{e.name} <span className="text-xs font-medium text-gray-600">· {EDITION_STATUS_LABEL[e.status] ?? e.status}</span></p>
                  <p className="text-xs text-gray-600">Registration {formatDateTime(e.registrationOpensAt)} → {formatDateTime(e.registrationClosesAt)}</p>
                </div>
                <button type="button" className={btnSecondary} onClick={() => setEditing(e)}>
                  <Pencil className="h-4 w-4" aria-hidden="true" /> Edit
                </button>
              </li>
            ))}
            {editions.length === 0 && <li className="px-4 py-6 text-center text-sm text-gray-600">No edition yet.</li>}
          </ul>
          <div className="mt-4 flex justify-end">
            <button type="button" className={btnPrimary} onClick={() => { setSaved(null); setEditing("new"); }}>
              <Plus className="h-4 w-4" aria-hidden="true" /> New edition
            </button>
          </div>
        </>
      )}
    </Modal>
  );
}

function EditionForm({ edition, onCancel, onSaved }: { edition: Edition | null; onCancel: () => void; onSaved: (name: string) => void }) {
  const [d, setD] = useState<EditionDraft>(() => draftOf(edition));
  const [shown, setShown] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const save = useSaveEdition();
  const errors = shown ? validateEdition(d, fromKigaliInput) : {};
  const field = (k: keyof EditionDraft) => (e: { target: { value: string } }) => setD({ ...d, [k]: e.target.value });
  const err = (k: EditionField) => errors[k] && <p className="mt-1 text-[11px] text-red-600">{errors[k]}</p>;
  const cls = (k: EditionField) => `${input} ${errors[k] ? "border-red-400" : "border-gray-300"}`;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setShown(true);
    setError(null);
    if (Object.keys(validateEdition(d, fromKigaliInput)).length) return;
    try {
      const saved = await save.mutateAsync({ id: edition?.id, input: editionBody(d, fromKigaliInput) });
      onSaved(saved?.name ?? d.name.trim());
    } catch (x) {
      setError(errorMessage(x));
    }
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <h3 className="text-sm font-bold text-gray-900">{edition ? `Edit ${edition.name}` : "New edition"}</h3>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <label className="block text-xs font-semibold text-gray-600">
          Year
          <input className={cls("year")} inputMode="numeric" value={d.year} onChange={field("year")} maxLength={4} aria-invalid={!!errors.year || undefined} />
          {err("year")}
        </label>
        <label className="block text-xs font-semibold text-gray-600">
          Status
          <select className={`${input} border-gray-300`} value={d.status} onChange={field("status")}>
            {EDITION_STATUSES.map((s) => <option key={s} value={s}>{EDITION_STATUS_LABEL[s]}</option>)}
          </select>
        </label>
        <label className="block text-xs font-semibold text-gray-600 sm:col-span-2">
          Name
          <input className={cls("name")} value={d.name} onChange={field("name")} maxLength={120} aria-invalid={!!errors.name || undefined} />
          {err("name")}
        </label>
        <label className="block text-xs font-semibold text-gray-600">
          Registration opens (Kigali time)
          <input type="datetime-local" className={cls("opensAt")} value={d.opensAt} onChange={field("opensAt")} aria-invalid={!!errors.opensAt || undefined} />
          {err("opensAt")}
        </label>
        <label className="block text-xs font-semibold text-gray-600">
          Registration closes (Kigali time)
          <input type="datetime-local" className={cls("closesAt")} value={d.closesAt} onChange={field("closesAt")} aria-invalid={!!errors.closesAt || undefined} />
          {err("closesAt")}
        </label>
        <label className="block text-xs font-semibold text-gray-600 sm:col-span-2">
          Message shown when registration is closed (optional)
          <textarea className={cls("closedMessage")} rows={3} value={d.closedMessage} onChange={field("closedMessage")} maxLength={1100} />
          {err("closedMessage")}
        </label>
        <label className="block text-xs font-semibold text-gray-600">
          Competition date (Kigali time, optional)
          <input type="datetime-local" className={cls("competitionAt")} value={d.competitionAt} onChange={field("competitionAt")} aria-invalid={!!errors.competitionAt || undefined} />
          {err("competitionAt")}
          <span className="mt-1 block font-normal text-gray-500">The confirmation e-mail gives this date and says the tests are e-mailed 2 days before.</span>
        </label>
        <label className="block text-xs font-semibold text-gray-600 sm:col-span-2">
          Information for registered schools (optional)
          <textarea className={cls("schoolInformation")} rows={5} value={d.schoolInformation} onChange={field("schoolInformation")} maxLength={4100} placeholder="Venue, timetable, rules, who to contact…" />
          {err("schoolInformation")}
          <span className="mt-1 block font-normal text-gray-500">Included in every confirmation e-mail, with the links to the competition resources.</span>
        </label>
      </div>
      <p className="text-xs text-gray-600">Registration accepts schools only while the edition is Open and between these dates.</p>
      {error && <Alert tone="error">{error}</Alert>}
      <div className="flex justify-end gap-3">
        <button type="button" className={btnSecondary} onClick={onCancel} disabled={save.isPending}>Cancel</button>
        <button type="submit" className={btnPrimary} disabled={save.isPending}>
          {save.isPending && <Spinner className="h-3.5 w-3.5 !text-white" />} Save edition
        </button>
      </div>
    </form>
  );
}
