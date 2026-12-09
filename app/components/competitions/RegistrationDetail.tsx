"use client";

/**
 * One competition registration: every section of the submission, its flags and status history. With
 * competitions.registrations.manage: change the status (with a reason), correct the details (with a reason), and link a
 * not-listed school to the directory, and remove the registration for good (owner 2026-12-09: the school can then register
 * again). View-only holders see what the backend sends (contacts and bank numbers masked).
 */
import { useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Link2, Pencil, Trash2 } from "lucide-react";
import type { CompetitionRegistrationStatus, RegistrationDetail as Detail } from "@/lib/api/competitions";
import { errorMessage } from "@/lib/api/errors";
import { useSession } from "@/lib/auth/session";
import { useChangeRegistrationStatus, useCompetitionBanks, useCorrectRegistration, useLinkSchool, useRegistration, useRemoveRegistration } from "@/lib/queries/competitions";
import {
  CONTACT_ROLES, CONTACT_ROLE_LABEL, COORDINATOR_ACCOUNT_LABEL, COUNT_FIELDS, COUNT_LABEL, COUNTS_TITLE, FLAG_LABEL, REGISTRATIONS_MANAGE, REGISTRATIONS_VIEW, REGISTRATION_STATUSES,
  REGISTRATION_STATUS_BADGE, REGISTRATION_STATUS_LABEL, SCHOOL_TYPES, SCHOOL_TYPE_LABEL, formatDateTime, statusReasonRequired,
} from "@/lib/competitions/rules";
import { buildRegistration, emptyDraft, validateRegistration, type FieldErrors, type RegistrationDraft } from "@/lib/competitions/registration";
import { changedSections } from "@/lib/competitions/admin";
import { emptyPlace, type Place } from "@/lib/schools/school-cascade";
import { AdminPage, Badge, Card, ConfirmDialog, Modal, Notice, btnPrimary, btnSecondary } from "@/app/admin/components/adminUi";
import { Alert, ErrorState, LoadingBlock, Spinner } from "@/app/components/ui/feedback";
import { TextField } from "@/app/components/ui/form";
import CompetitionsGate from "./CompetitionsGate";
import { BankFields, FIELDS_CLASS, PersonFields, SchoolPicker, SelectField, TextArea, Wide, type SchoolRow } from "./RegistrationFields";

export default function RegistrationDetailPage({ id, portal }: { id: string; portal: "/admin" | "/mentor" }) {
  return (
    <CompetitionsGate anyOf={[REGISTRATIONS_VIEW, REGISTRATIONS_MANAGE]} title="Competition registration">
      <RegistrationView id={id} portal={portal} />
    </CompetitionsGate>
  );
}

function Rows({ rows }: { rows: [string, ReactNode][] }) {
  return (
    <dl className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2">
      {rows.map(([k, v]) => (
        <div key={k} className="min-w-0">
          <dt className="text-xs text-gray-600">{k}</dt>
          <dd className="break-words text-sm text-gray-900">{v === null || v === undefined || v === "" ? "—" : v}</dd>
        </div>
      ))}
    </dl>
  );
}

function Panel({ title, children, action }: { title: string; children: ReactNode; action?: ReactNode }) {
  return (
    <Card className="p-5">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="text-base font-bold text-gray-900">{title}</h2>
        {action}
      </div>
      {children}
    </Card>
  );
}

const name = (p?: { firstName?: string; lastName?: string } | null) => (p ? `${p.firstName ?? ""} ${p.lastName ?? ""}`.trim() : "");
const bank = (b?: { bankName: string; accountNumber: string } | null) => (b?.bankName ? `${b.bankName} · ${b.accountNumber}` : "Not given");

function RegistrationView({ id, portal }: { id: string; portal: "/admin" | "/mentor" }) {
  const { can } = useSession();
  const manage = can(REGISTRATIONS_MANAGE);
  const q = useRegistration(id, true);
  const [toStatus, setToStatus] = useState<CompetitionRegistrationStatus | "">("");
  const [confirmStatus, setConfirmStatus] = useState(false);
  const [correcting, setCorrecting] = useState(false);
  const [linking, setLinking] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const changeStatus = useChangeRegistrationStatus(id);
  const remove = useRemoveRegistration(id);
  const router = useRouter();
  const back = (
    <Link href={`${portal}/competitions/registrations`} className="inline-flex items-center gap-1 text-sm font-medium text-brand hover:underline">
      <ArrowLeft className="h-4 w-4" aria-hidden="true" /> All registrations
    </Link>
  );
  if (q.isPending) return <LoadingBlock />;
  if (q.isError) {
    return (
      <AdminPage title="Competition registration" actions={back}>
        <ErrorState error={q.error} title="Couldn't load this registration" onRetry={() => void q.refetch()} />
      </AdminPage>
    );
  }
  const r = q.data;
  const proposed = r.proposedSchool;
  return (
    <AdminPage
      title={r.school?.name ?? "Competition registration"}
      description={
        <span className="flex flex-wrap items-center gap-2">
          <span className="font-mono">{r.reference}</span> · {r.edition?.name}
          <Badge className={REGISTRATION_STATUS_BADGE[r.status] ?? "bg-gray-100"}>{REGISTRATION_STATUS_LABEL[r.status] ?? r.status}</Badge>
        </span>
      }
      actions={back}
    >
      {notice && <Notice onClose={() => setNotice(null)}>{notice}</Notice>}
      {r.masked && <Notice tone="info">Contacts and bank numbers are partly hidden: you can view registrations but not manage them.</Notice>}

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
        <div className="space-y-5 xl:col-span-2">
          <Panel title="Overview">
            <Rows
              rows={[
                ["Reference", <span key="r" className="font-mono">{r.reference}</span>],
                ["Edition", r.edition?.name],
                ["Submitted", formatDateTime(r.submittedAt)],
                ["Last updated", formatDateTime(r.updatedAt)],
                [
                  "Flags",
                  r.flags?.length ? (
                    <span className="flex flex-wrap gap-1">
                      {r.flags.map((f) => <Badge key={f} className={f === "SAME_PERSON_CONTACTS" ? "bg-gray-100 text-gray-700" : "bg-amber-50 text-amber-800"}>{FLAG_LABEL[f] ?? f}</Badge>)}
                    </span>
                  ) : "None",
                ],
              ]}
            />
          </Panel>
          <Panel
            title="School"
            action={
              manage && r.notListed ? (
                <button type="button" className={btnSecondary} onClick={() => setLinking(true)}>
                  <Link2 className="h-4 w-4" aria-hidden="true" /> Link to a directory school
                </button>
              ) : undefined
            }
          >
            <Rows
              rows={[
                ["School", r.school?.name],
                ["Code", r.school?.code],
                ["Province", r.school?.province],
                ["District", r.school?.district],
                ["Sector", r.school?.sector],
                ["Cell", r.school?.cell ?? proposed?.cell],
                ["Type of school", SCHOOL_TYPE_LABEL[r.schoolType] ?? r.schoolType],
                ["In the directory", r.notListed ? "No — proposed by the school" : "Yes"],
                ["Head teacher", name(r.headTeacher)],
                ["Head teacher's e-mail", r.headTeacher?.email],
                ["Head teacher's phone", r.headTeacher?.phone],
                ["School bank", bank(r.schoolBank)],
              ]}
            />
            {proposed && !r.notListed && (
              <p className="mt-4 text-xs text-gray-600">
                Proposed at registration: {proposed.name} ({proposed.code}), {[proposed.sector, proposed.district, proposed.province].filter(Boolean).join(", ")}.
              </p>
            )}
          </Panel>
          <Panel title="Contact person">
            <Rows
              rows={[
                ["Name", name(r.contact)],
                ["Role", r.contact?.role === "OTHER" ? r.contact.roleOther : CONTACT_ROLE_LABEL[r.contact?.role] ?? r.contact?.role],
                ["E-mail", r.contact?.email],
                ["Phone", r.contact?.phone],
              ]}
            />
          </Panel>
          <Panel title="Coordinating teacher">
            <Rows
              rows={[
                ["Name", name(r.coordinator)],
                ["E-mail", r.coordinator?.email],
                ["Phone", r.coordinator?.phone],
                ["E-mail for receiving the tests", r.coordinator?.testDeliveryEmail],
                ["Source", r.coordinator?.fromLmsAccount ? "Our records (the school's primary teacher in the LMS)" : "Typed in the form"],
                ...(r.coordinator?.lmsAccount ? [["Teacher account", COORDINATOR_ACCOUNT_LABEL[r.coordinator.lmsAccount]] as [string, ReactNode]] : []),
                ["Teacher's bank", bank(r.coordinatorBank)],
              ]}
            />
          </Panel>
          <Panel title={COUNTS_TITLE}>
            <Rows rows={[...COUNT_FIELDS.map((f) => [COUNT_LABEL[f], String(r.studentCounts?.[f] ?? 0)] as [string, ReactNode]), ["Estimated total", String(r.totalStudents ?? 0)]]} />
          </Panel>
          <Panel title="Extra">
            <Rows rows={[["Comments", r.comments ? <span className="whitespace-pre-line">{r.comments}</span> : "None"], ["Additional information", r.additionalInfo ? <span className="whitespace-pre-line">{r.additionalInfo}</span> : "None"]]} />
          </Panel>
        </div>

        <div className="space-y-5">
          {manage && (
            <Panel title="Manage">
              <div className="space-y-3">
                <label className="block text-xs font-semibold text-gray-600">
                  Change the status to
                  <select
                    className="mt-1 w-full min-h-10 rounded-lg border border-gray-300 bg-white px-3 text-sm"
                    value={toStatus}
                    onChange={(e) => setToStatus(e.target.value as CompetitionRegistrationStatus | "")}
                  >
                    <option value="">Choose a status</option>
                    {REGISTRATION_STATUSES.filter((s) => s !== r.status).map((s) => <option key={s} value={s}>{REGISTRATION_STATUS_LABEL[s]}</option>)}
                  </select>
                </label>
                <button type="button" className={`${btnPrimary} w-full`} disabled={!toStatus} onClick={() => setConfirmStatus(true)}>Change status</button>
                <button type="button" className={`${btnSecondary} w-full`} onClick={() => setCorrecting(true)}>
                  <Pencil className="h-4 w-4" aria-hidden="true" /> Correct details
                </button>
                <button
                  type="button"
                  className={`${btnSecondary} w-full !border-red-200 !text-red-700 hover:!bg-red-50`}
                  onClick={() => setRemoving(true)}
                  data-testid="registration-remove"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" /> Remove registration
                </button>
              </div>
            </Panel>
          )}
          <Panel title="Status history">
            {r.history?.length ? (
              <ol className="space-y-3">
                {[...r.history].reverse().map((h, i) => (
                  <li key={`${h.at}-${i}`} className="border-l-2 border-gray-200 pl-3">
                    <p className="text-sm font-semibold text-gray-900">
                      {h.fromStatus ? `${REGISTRATION_STATUS_LABEL[h.fromStatus] ?? h.fromStatus} → ` : ""}
                      {REGISTRATION_STATUS_LABEL[h.toStatus] ?? h.toStatus}
                    </p>
                    <p className="text-xs text-gray-600">{formatDateTime(h.at)}{h.changedBy ? ` · ${h.changedBy.name}` : ""}</p>
                    {h.reason && <p className="mt-1 whitespace-pre-line text-xs text-gray-800">{h.reason}</p>}
                  </li>
                ))}
              </ol>
            ) : (
              <p className="text-sm text-gray-600">No change yet.</p>
            )}
          </Panel>
        </div>
      </div>

      {confirmStatus && toStatus && (
        <ConfirmDialog
          title={`Change the status to ${REGISTRATION_STATUS_LABEL[toStatus]}`}
          body={`From ${REGISTRATION_STATUS_LABEL[r.status]} to ${REGISTRATION_STATUS_LABEL[toStatus]}. The change is recorded in the status history.`}
          confirmLabel="Change status"
          tone={toStatus === "REJECTED" || toStatus === "WITHDRAWN" ? "danger" : "primary"}
          note={{ label: "Reason", required: statusReasonRequired(toStatus), min: 3, max: 500 }}
          onConfirm={async (reason) => {
            await changeStatus.mutateAsync({ toStatus, reason: reason || undefined });
            setNotice(`Status changed to ${REGISTRATION_STATUS_LABEL[toStatus]}.`);
            setToStatus("");
          }}
          onClose={() => setConfirmStatus(false)}
        />
      )}
      {removing && (
        <ConfirmDialog
          title="Remove this registration"
          body={`${r.school?.name ?? "This school"} (${r.reference}) will be deleted for good, with its status history, and the school can register again. This cannot be undone.`}
          confirmLabel="Remove registration"
          tone="danger"
          note={{ label: "Reason", required: true, min: 3, max: 500 }}
          onConfirm={async (reason) => {
            await remove.mutateAsync(reason);
            router.replace(`${portal}/competitions/registrations`);
          }}
          onClose={() => setRemoving(false)}
        />
      )}
      {correcting && <CorrectDialog registration={r} onClose={() => setCorrecting(false)} onDone={() => setNotice("Details corrected.")} />}
      {linking && <LinkSchoolDialog registration={r} onClose={() => setLinking(false)} onDone={(n) => setNotice(`Linked to ${n}.`)} />}
    </AdminPage>
  );
}

// ─── Correct details ────────────────────────────────────────────────────────

function draftFrom(r: Detail): RegistrationDraft {
  const d = emptyDraft();
  const p = (x?: { firstName?: string; lastName?: string; email?: string; phone?: string } | null) => ({
    firstName: x?.firstName ?? "", lastName: x?.lastName ?? "", email: x?.email ?? "", phone: x?.phone ?? "",
  });
  return {
    ...d,
    contact: { ...p(r.contact), role: r.contact?.role ?? "", roleOther: r.contact?.roleOther ?? "" },
    // The school is never changed here (link a school instead): a placeholder keeps the form's rules satisfied.
    school: { ...d.school, mode: "listed", schoolId: r.school?.id ?? "unchanged" },
    schoolType: r.schoolType ?? "",
    headTeacher: p(r.headTeacher),
    coordinator: { ...p(r.coordinator), testDeliveryEmail: r.coordinator?.testDeliveryEmail ?? "", record: null },
    schoolBank: { bankName: r.schoolBank?.bankName ?? "", accountNumber: r.schoolBank?.accountNumber ?? "" },
    coordinatorBank: { bankName: r.coordinatorBank?.bankName ?? "", accountNumber: r.coordinatorBank?.accountNumber ?? "" },
    studentCounts: { primaryP5P6: String(r.studentCounts?.primaryP5P6 ?? 0), juniorS1S3: String(r.studentCounts?.juniorS1S3 ?? 0), seniorS4S5: String(r.studentCounts?.seniorS4S5 ?? 0) },
    comments: r.comments ?? "",
    additionalInfo: r.additionalInfo ?? "",
  };
}

/** The editable part of the body (no edition, no school). */
function editable(d: RegistrationDraft) {
  const { editionId: _e, school: _s, ...rest } = buildRegistration(d, "");
  void _e;
  void _s;
  return { comments: "", additionalInfo: "", schoolBank: null, coordinatorBank: null, ...rest } as Record<string, unknown>;
}

function CorrectDialog({ registration, onClose, onDone }: { registration: Detail; onClose: () => void; onDone: () => void }) {
  const [original] = useState(() => draftFrom(registration));
  const [d, setD] = useState(original);
  const [reason, setReason] = useState("");
  const [shown, setShown] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const banks = useCompetitionBanks(true);
  const correct = useCorrectRegistration(registration.id);
  const all = validateRegistration(d, banks.data ?? []);
  const errors: FieldErrors = shown ? Object.fromEntries(Object.entries(all).filter(([k]) => !k.startsWith("school."))) : {};
  if (shown && (reason.trim().length < 3 || reason.trim().length > 500)) errors.reason = "Give the reason for the correction (3 to 500 characters).";
  const noop = () => undefined;

  async function save() {
    setShown(true);
    setError(null);
    const problems = Object.keys(all).filter((k) => !k.startsWith("school."));
    if (problems.length || reason.trim().length < 3 || reason.trim().length > 500) return;
    const before = editable(original);
    const after = editable(d);
    const changed = changedSections(before, after);
    if (!changed.length) return setError("Nothing was changed.");
    const body: Record<string, unknown> = { reason: reason.trim() };
    for (const k of changed) body[k as string] = after[k as string] ?? null;
    try {
      await correct.mutateAsync(body as never);
      onDone();
      onClose();
    } catch (e) {
      setError(errorMessage(e));
    }
  }

  return (
    <Modal title="Correct details" onClose={correct.isPending ? noop : onClose} wide>
      <div className={`space-y-6 ${FIELDS_CLASS}`}>
        <p className="text-sm text-gray-600">The same rules as the public form apply. Only the parts you change are sent, with your reason; the school is changed with “Link to a directory school”.</p>
        <Group title="Contact person">
          <PersonFields prefix="contact" value={d.contact} onChange={(v) => setD({ ...d, contact: v })} errors={errors} onBlur={noop} />
          <SelectField label="Role" value={d.contact.role} onChange={(v) => setD({ ...d, contact: { ...d.contact, role: v as RegistrationDraft["contact"]["role"] } })} options={CONTACT_ROLES.map((x) => ({ value: x, label: CONTACT_ROLE_LABEL[x] }))} error={errors["contact.role"]} />
          {d.contact.role === "OTHER" && <TextField label="Describe the role" value={d.contact.roleOther} onChange={(e) => setD({ ...d, contact: { ...d.contact, roleOther: e.target.value } })} error={errors["contact.roleOther"]} />}
        </Group>
        <Group title="School">
          <SelectField label="Type of school" value={d.schoolType} onChange={(v) => setD({ ...d, schoolType: v as RegistrationDraft["schoolType"] })} options={SCHOOL_TYPES.map((t) => ({ value: t, label: SCHOOL_TYPE_LABEL[t] }))} error={errors.schoolType} />
          <Wide><h4 className="text-sm font-bold text-gray-800">Head teacher</h4></Wide>
          <PersonFields prefix="headTeacher" value={d.headTeacher} onChange={(v) => setD({ ...d, headTeacher: v })} errors={errors} onBlur={noop} />
          <BankFields prefix="schoolBank" title="School bank details" value={d.schoolBank} onChange={(v) => setD({ ...d, schoolBank: v })} banks={banks.data ?? []} banksError={banks.isError} errors={errors} onBlur={noop} />
        </Group>
        <Group title="Coordinating teacher">
          <PersonFields prefix="coordinator" value={d.coordinator} onChange={(v) => setD({ ...d, coordinator: v })} errors={errors} onBlur={noop} />
          <Wide>
            <TextField label="E-mail for receiving the tests" type="email" value={d.coordinator.testDeliveryEmail} onChange={(e) => setD({ ...d, coordinator: { ...d.coordinator, testDeliveryEmail: e.target.value } })} error={errors["coordinator.testDeliveryEmail"]} />
          </Wide>
          <BankFields prefix="coordinatorBank" title="Teacher's bank details" value={d.coordinatorBank} onChange={(v) => setD({ ...d, coordinatorBank: v })} banks={banks.data ?? []} banksError={banks.isError} errors={errors} onBlur={noop} />
        </Group>
        <Group title={COUNTS_TITLE}>
          {COUNT_FIELDS.map((f) => (
            <TextField key={f} label={COUNT_LABEL[f]} inputMode="numeric" value={d.studentCounts[f]} onChange={(e) => setD({ ...d, studentCounts: { ...d.studentCounts, [f]: e.target.value } })} error={errors[`studentCounts.${f}`]} />
          ))}
          {errors.studentCounts && <Wide><p className="text-sm text-red-600">{errors.studentCounts}</p></Wide>}
        </Group>
        <Group title="Extra">
          <Wide><TextArea label="Comments" value={d.comments} onChange={(v) => setD({ ...d, comments: v })} error={errors.comments} max={2000} /></Wide>
          <Wide><TextArea label="Additional information" value={d.additionalInfo} onChange={(v) => setD({ ...d, additionalInfo: v })} error={errors.additionalInfo} max={2000} /></Wide>
        </Group>
        <label className="block text-sm font-semibold text-gray-700">
          Reason for the correction <span className="text-red-500">*</span>
          <textarea className="mt-2 w-full rounded-lg border border-gray-300 p-3 text-sm" rows={3} value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} aria-invalid={!!errors.reason || undefined} />
          {errors.reason && <span className="mt-1 block text-xs text-red-600">{errors.reason}</span>}
        </label>
        {error && <Alert tone="error">{error}</Alert>}
        <div className="flex justify-end gap-3">
          <button type="button" className={btnSecondary} onClick={onClose} disabled={correct.isPending}>Cancel</button>
          <button type="button" className={btnPrimary} onClick={() => void save()} disabled={correct.isPending}>
            {correct.isPending && <Spinner className="h-3.5 w-3.5 !text-white" />} Save corrections
          </button>
        </div>
      </div>
    </Modal>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset>
      <legend className="mb-3 text-base font-bold text-gray-900">{title}</legend>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">{children}</div>
    </fieldset>
  );
}

// ─── Link a not-listed school ───────────────────────────────────────────────

function LinkSchoolDialog({ registration: r, onClose, onDone }: { registration: Detail; onClose: () => void; onDone: (name: string) => void }) {
  const p = r.proposedSchool;
  const [place, setPlace] = useState<Place>(() => (p ? { province: p.province ?? "", district: p.district ?? "", sector: p.sector ?? "" } : emptyPlace()));
  const [school, setSchool] = useState<SchoolRow | null>(null);
  const [error, setError] = useState<string | null>(null);
  const link = useLinkSchool(r.id);
  async function save() {
    if (!school) return setError("Choose the directory school.");
    setError(null);
    try {
      await link.mutateAsync(school.id);
      onDone(school.name);
      onClose();
    } catch (e) {
      setError(errorMessage(e));
    }
  }
  return (
    <Modal title="Link to a directory school" onClose={link.isPending ? () => undefined : onClose} wide>
      <div className={`space-y-4 ${FIELDS_CLASS}`}>
        {p && (
          <p className="text-sm text-gray-700">
            Proposed by the school: <strong>{p.name}</strong> ({p.code}), {[p.sector, p.district, p.province].filter(Boolean).join(", ")}.
          </p>
        )}
        <div className="grid grid-cols-1 gap-4">
          <SchoolPicker place={place} onPlace={(x) => { setPlace(x); setSchool(null); }} schoolId={school?.id ?? ""} notListed={false} onSchool={setSchool} onNotListed={() => setSchool(null)} allowNotListed={false} errors={{}} placeErrors={{}} />
        </div>
        <p className="text-xs text-gray-600">The proposed values are kept in the history. A school already registered for this edition cannot be linked.</p>
        {error && <Alert tone="error">{error}</Alert>}
        <div className="flex justify-end gap-3">
          <button type="button" className={btnSecondary} onClick={onClose} disabled={link.isPending}>Cancel</button>
          <button type="button" className={btnPrimary} onClick={() => void save()} disabled={link.isPending || !school}>
            {link.isPending && <Spinner className="h-3.5 w-3.5 !text-white" />} Link school
          </button>
        </div>
      </div>
    </Modal>
  );
}

