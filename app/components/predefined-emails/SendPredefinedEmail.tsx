"use client";

/**
 * Predefined e-mails (owner 2026-12-09): sending, the same page in the administrators', coach and teacher portals
 * (emails.sendPredefined). The sender chooses the e-mail, then recipients — schools of the directory (their addresses
 * shown and ticked, any can be unticked), LMS people, typed addresses and, with emails.sendToGroups, whole groups (all
 * teachers, the news subscribers, …) — sees and edits the final list (up to 10,000 addresses), may add documents
 * for this sending, sees the e-mail exactly as recipients get it, confirms and sends. Then their sendings and each
 * recipient's delivery. Nothing is sent without the sender pressing Send; the backend checks everything again.
 */
import { useMemo, useRef, useState, type ChangeEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Check, Eye, Mail, Plus, Send, Trash2, Upload, UserPlus, Users, X } from "lucide-react";
import { UserFacingError, errorMessage, isApiError } from "@/lib/api/errors";
import { predefinedEmailsApi, type EmailGroup, type PredefinedAttachment, type PredefinedEmail, type SchoolRow, type Sending } from "@/lib/api/predefined-emails";
import { queryKeys } from "@/lib/query/keys";
import { useSession } from "@/lib/auth/session";
import { roleLabel } from "@/lib/auth/role-rules";
import { formatDateTime, formatFileSize } from "@/lib/format";
import { useBackendCapabilities } from "@/lib/queries/capabilities";
import { useSchoolLocations } from "@/lib/queries/school-directory";
import {
  useEmailGroups, useEmailPeople, useEmailPreview, useEmailSchools, useSendPredefinedEmail, useSendableEmails, useSending, useSendings,
} from "@/lib/queries/predefined-emails";
import {
  ATTACHMENT_ACCEPT, DELIVERY_STATUS, MAX_EXTRA_ATTACHMENTS, MAX_FILE_BYTES, MAX_RECIPIENTS, SENDING_STATUS, SOURCE_LABEL,
  addGroup, addPerson, addSchool, addTyped, allDistricts, emailKey, emptyRecipients, finalRecipients, groupsInList, listWindow,
  newIdempotencyKey, parseAddresses, predefinedAccess, rejectedAddresses, removeAddress, removeGroup, removeSchool, sendConfirmation,
  splitGroups, toSendRecipients, toggleSchoolAddress, type PredefinedPortal, type RecipientState,
} from "@/lib/predefined-emails/rules";
import Pagination from "@/app/components/ui/Pagination";
import { Alert, EmptyState, ErrorState, LoadingBlock, Spinner } from "@/app/components/ui/feedback";
import { AdminPage, Card, ConfirmDialog, FilterPills, Modal, SearchInput, btnPrimary, btnSecondary } from "@/app/admin/components/adminUi";
import { usePagedRows } from "@/app/components/ui/usePagedRows";
import { AttachmentFile, EmailPreviewFrame, ToneBadge, field, labelText, type Msg } from "./shared";

type View = "send" | "sendings";
type RecipientTab = "schools" | "people" | "typed" | "groups";

const plural = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString()} ${n === 1 ? one : many}`;

// ── Schools ────────────────────────────────────────────────────────────────────────────────────────────────────

/** Also used to add a school's addresses to a custom group (CustomGroups.tsx). */
export function SchoolsPanel({ state, setState }: { state: RecipientState; setState: (f: (s: RecipientState) => RecipientState) => void }) {
  const qc = useQueryClient();
  const [q, setQ] = useState("");
  const [district, setDistrict] = useState("");
  const [registered, setRegistered] = useState<"" | "true" | "false">("");
  const [page, setPage] = useState(1);
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const locations = useSchoolLocations();
  const districts = allDistricts(locations.data);
  const schools = useEmailSchools({ q, district, registered, page }, true);
  const chosen = new Set(state.schools.map((s) => s.id));

  async function choose(s: SchoolRow) {
    setError(null);
    setLoadingId(s.id);
    try {
      const r = await qc.fetchQuery({ queryKey: queryKeys.admin.predefinedEmails.addresses(s.id), queryFn: () => predefinedEmailsApi.schoolAddresses(s.id), staleTime: 60_000 });
      setState((st) => addSchool(st, { id: r.school.id, name: r.school.name, addresses: r.addresses }));
    } catch (e) {
      setError(`${s.name}: ${errorMessage(e)}`);
    } finally {
      setLoadingId(null);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        <SearchInput value={q} onChange={(v) => { setQ(v); setPage(1); }} placeholder="School name or code" label="Search schools" />
        <label className="text-xs font-semibold text-gray-700">
          District
          <select className={`${field} min-w-[10rem]`} value={district} onChange={(e) => { setDistrict(e.target.value); setPage(1); }}>
            <option value="">All districts</option>
            {districts.map((d) => <option key={d} value={d}>{d}</option>)}
          </select>
        </label>
        <label className="text-xs font-semibold text-gray-700">
          Competition
          <select className={`${field} min-w-[10rem]`} value={registered} onChange={(e) => { setRegistered(e.target.value as "" | "true" | "false"); setPage(1); }}>
            <option value="">All schools</option>
            <option value="true">Registered</option>
            <option value="false">Not registered</option>
          </select>
        </label>
      </div>
      {error && <Alert tone="error">{error}</Alert>}
      {schools.isPending ? <LoadingBlock label="Loading schools…" /> : schools.isError ? <ErrorState error={schools.error} onRetry={() => schools.refetch()} /> : schools.data.data.length === 0 ? (
        <p className="text-sm text-gray-600">No school matches.</p>
      ) : (
        <div>
          <ul className="divide-y divide-gray-100 rounded-lg border border-gray-200" aria-label="Schools">
            {schools.data.data.map((s) => (
              <li key={s.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-gray-900 break-words">{s.name}{s.code ? <span className="font-normal text-gray-600"> · {s.code}</span> : null}</p>
                  <p className="text-xs text-gray-600 break-words">
                    {[s.sector, s.district].filter(Boolean).join(", ") || "—"} · {plural(s.emailCount, "address", "addresses")}
                    {s.registered && <> · <span className="font-medium text-emerald-800">Registered for the competition</span></>}
                  </p>
                </div>
                {chosen.has(s.id) ? (
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-800"><Check className="h-3.5 w-3.5" aria-hidden="true" /> Added</span>
                ) : (
                  <button type="button" className={btnSecondary} disabled={loadingId === s.id} onClick={() => choose(s)} aria-label={`Add ${s.name}`}>
                    {loadingId === s.id ? <Spinner className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" aria-hidden="true" />} Add
                  </button>
                )}
              </li>
            ))}
          </ul>
          <Pagination page={schools.data.meta.page} totalPages={schools.data.meta.totalPages} total={schools.data.meta.total} pageSize={schools.data.meta.limit} onPage={setPage} disabled={schools.isFetching} />
        </div>
      )}
      {state.schools.length > 0 && (
        <div className="space-y-3">
          <h3 className="text-sm font-bold text-gray-900">Chosen schools ({state.schools.length})</h3>
          {state.schools.map((s) => {
            const off = new Set(s.unticked);
            const ticked = s.addresses.filter((a) => !off.has(emailKey(a.email))).length;
            return (
              <fieldset key={s.id} className="rounded-lg border border-gray-200 p-3 min-w-0">
                <legend className="px-1 text-sm font-semibold text-gray-900 break-words">{s.name}</legend>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs text-gray-600">{ticked} of {plural(s.addresses.length, "address", "addresses")} ticked</span>
                  <button type="button" className="text-xs font-medium text-red-700 hover:underline" onClick={() => setState((st) => removeSchool(st, s.id))} aria-label={`Remove ${s.name}`}>Remove school</button>
                </div>
                {s.addresses.length === 0 ? (
                  <p className="mt-2 text-sm text-amber-800">This school has no e-mail address yet. Add addresses by hand under E-mail addresses.</p>
                ) : (
                  <ul className="mt-2 space-y-1.5">
                    {s.addresses.map((a) => (
                      <li key={`${a.source}-${a.email}`}>
                        <label className="flex items-start gap-2 text-sm text-gray-900">
                          <input type="checkbox" className="mt-0.5 h-4 w-4 accent-brand" checked={!off.has(emailKey(a.email))} onChange={() => setState((st) => toggleSchoolAddress(st, s.id, a.email))} />
                          <span className="min-w-0">
                            <span className="break-all">{a.email}</span>
                            <span className="block text-xs text-gray-600">{SOURCE_LABEL[a.source] ?? "School"}{a.name ? ` · ${a.name}` : ""}</span>
                          </span>
                        </label>
                      </li>
                    ))}
                  </ul>
                )}
              </fieldset>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ── People ─────────────────────────────────────────────────────────────────────────────────────────────────────

function PeoplePanel({ state, setState }: { state: RecipientState; setState: (f: (s: RecipientState) => RecipientState) => void }) {
  const [q, setQ] = useState("");
  const people = useEmailPeople(q);
  const chosen = new Set(state.people.map((p) => p.id));
  return (
    <div className="space-y-4">
      <SearchInput value={q} onChange={setQ} placeholder="Name, username or e-mail (at least 2 letters)" label="Search people" />
      {q.length >= 2 && (
        <div aria-live="polite">
          {people.isPending ? <LoadingBlock label="Searching…" /> : people.isError ? <Alert tone="error">{errorMessage(people.error)}</Alert> : people.data.length === 0 ? (
            <p className="text-sm text-gray-600">Nobody found.</p>
          ) : (
            <ul className="divide-y divide-gray-100 rounded-lg border border-gray-200" aria-label="People found">
              {people.data.map((p) => (
                <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-gray-900 break-words">{p.name}</p>
                    <p className="text-xs text-gray-600 break-all">{p.email}</p>
                    <p className="text-xs text-gray-600 break-words">{roleLabel(p.role)}{p.school ? ` · ${p.school}` : ""}</p>
                  </div>
                  {chosen.has(p.id) ? (
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-800"><Check className="h-3.5 w-3.5" aria-hidden="true" /> Added</span>
                  ) : (
                    <button type="button" className={btnSecondary} onClick={() => setState((st) => addPerson(st, { id: p.id, name: p.name, email: p.email, school: p.school }))} aria-label={`Add ${p.name}`}>
                      <UserPlus className="h-3.5 w-3.5" aria-hidden="true" /> Add
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
      {state.people.length > 0 && (
        <p className="text-sm text-gray-700">{plural(state.people.length, "person", "people")} added. They appear in the final list below.</p>
      )}
    </div>
  );
}

// ── Typed addresses ────────────────────────────────────────────────────────────────────────────────────────────

function TypedPanel({ state, setState }: { state: RecipientState; setState: (f: (s: RecipientState) => RecipientState) => void }) {
  const [text, setText] = useState("");
  const [msg, setMsg] = useState<Msg>(null);
  function add() {
    const { valid, invalid } = parseAddresses(text);
    if (!valid.length && !invalid.length) return;
    setState((st) => addTyped(st, valid));
    setText(invalid.join("\n"));
    setMsg(
      invalid.length
        ? { tone: "error", text: `${valid.length ? `${plural(valid.length, "address", "addresses")} added. ` : ""}These are not e-mail addresses — correct them and click Add again: ${invalid.join(", ")}` }
        : { tone: "success", text: `${plural(valid.length, "address", "addresses")} added.` },
    );
  }
  return (
    <div className="space-y-3">
      <label className={labelText}>
        E-mail addresses
        <textarea className={field} rows={4} value={text} onChange={(e) => setText(e.target.value)} placeholder={"one@example.com, two@example.com\nor one per line"} />
      </label>
      <p className="text-xs text-gray-600">Separate addresses with commas or new lines. You can also write a name: Jane Uwase &lt;jane@example.com&gt;.</p>
      {msg && <Alert tone={msg.tone}>{msg.text}</Alert>}
      <div className="flex justify-end">
        <button type="button" className={btnSecondary} onClick={add} disabled={!text.trim()}><Plus className="h-3.5 w-3.5" aria-hidden="true" /> Add addresses</button>
      </div>
      {state.typed.length > 0 && <p className="text-sm text-gray-700">{plural(state.typed.length, "typed address", "typed addresses")} in the final list.</p>}
    </div>
  );
}

// ── Groups ─────────────────────────────────────────────────────────────────────────────────────────────────────

function GroupsPanel({ state, setState }: { state: RecipientState; setState: (f: (s: RecipientState) => RecipientState) => void }) {
  const qc = useQueryClient();
  const groups = useEmailGroups(true);
  const [loadingKey, setLoadingKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const chosen = new Map(state.groups.map((g) => [g.key, g]));
  const { builtIn, custom } = splitGroups(groups.data ?? []);

  async function choose(g: EmailGroup) {
    setError(null);
    setLoadingKey(g.key);
    try {
      const r = await qc.fetchQuery({ queryKey: queryKeys.admin.predefinedEmails.groupAddresses(g.key), queryFn: () => predefinedEmailsApi.groupAddresses(g.key), staleTime: 60_000 });
      setState((st) => addGroup(st, { key: r.group.key, label: r.group.label || g.label, addresses: r.addresses }));
    } catch (e) {
      setError(`${g.label}: ${errorMessage(e)}`);
    } finally {
      setLoadingKey(null);
    }
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-gray-700">Add everyone in a group at once. Their addresses go into the final list below, each address once, even when someone is in several groups.</p>
      {error && <Alert tone="error">{error}</Alert>}
      {groups.isPending ? <LoadingBlock label="Loading groups…" /> : groups.isError ? <ErrorState error={groups.error} onRetry={() => groups.refetch()} /> : groups.data.length === 0 ? (
        <p className="text-sm text-gray-600">No group is available.</p>
      ) : (
        [{ title: null, list: builtIn, label: "Groups" }, { title: "Your groups", list: custom, label: "Your groups" }].filter((part) => part.list.length > 0).map((part) => (
          <div key={part.label} className="space-y-2">
            {part.title && <h3 className="text-sm font-bold text-gray-900">{part.title}</h3>}
            <ul className="divide-y divide-gray-100 rounded-lg border border-gray-200" aria-label={part.label}>
              {part.list.map((g) => {
                const added = chosen.get(g.key);
                return (
                  <li key={g.key} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-gray-900 break-words">{g.label}<span className="font-normal text-gray-600"> · {plural(g.count, "address", "addresses")}</span></p>
                      {g.description && <p className="text-xs text-gray-600 break-words">{g.description}</p>}
                      {added && <p className="text-xs text-emerald-800">Added · {plural(added.addresses.length, "address", "addresses")} in the list</p>}
                    </div>
                    {added ? (
                      <button type="button" className="text-xs font-medium text-red-700 hover:underline" onClick={() => setState((st) => removeGroup(st, g.key))} aria-label={`Remove group ${g.label}`}>Remove group</button>
                    ) : (
                      <button type="button" className={btnSecondary} disabled={loadingKey !== null || g.count === 0} onClick={() => choose(g)} aria-label={`Add ${g.label}`}>
                        {loadingKey === g.key ? <Spinner className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" aria-hidden="true" />} Add
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        ))
      )}
    </div>
  );
}

// ── Final list ─────────────────────────────────────────────────────────────────────────────────────────────────

function FinalList({ state, setState, rejected }: { state: RecipientState; setState: (f: (s: RecipientState) => RecipientState) => void; rejected: readonly string[] }) {
  const list = useMemo(() => finalRecipients(state), [state]);
  const [filter, setFilter] = useState("");
  // Rows rendered (a list can hold 10,000 addresses: never all at once; "Show more" adds a page).
  const [rows, setRows] = useState(0);
  const bad = new Set(rejected.map(emailKey));
  const f = filter.trim().toLowerCase();
  const shown = f ? list.filter((r) => [r.email, r.name ?? "", r.schoolName ?? "", ...r.from].some((v) => v.toLowerCase().includes(f))) : list;
  const win = listWindow(shown.length, rows);
  const visible = shown.slice(0, win.end);
  return (
    <Card className="p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-bold text-gray-900">Final recipients ({list.length})</h2>
        {list.length > 0 && (
          <button type="button" className="text-xs font-medium text-red-700 hover:underline" onClick={() => setState(() => emptyRecipients())}>Remove everyone</button>
        )}
      </div>
      <p className="mt-1 text-xs text-gray-600">Exactly these addresses receive the e-mail, each once. Remove any you don&apos;t want; add more above.</p>
      {list.length > MAX_RECIPIENTS && <div className="mt-3"><Alert tone="error">At most {MAX_RECIPIENTS.toLocaleString()} recipients can be sent at once. Remove {(list.length - MAX_RECIPIENTS).toLocaleString()}, or send in two parts.</Alert></div>}
      {list.length === 0 ? (
        <p className="mt-3 text-sm text-gray-600">No recipients yet. Add schools, people or addresses above.</p>
      ) : (
        <>
          {list.length > 10 && (
            <label className="mt-3 block text-xs font-semibold text-gray-700">
              Find in the list
              <input type="search" className={field} value={filter} onChange={(e) => { setFilter(e.target.value); setRows(0); }} placeholder="Address, name, school or group" />
            </label>
          )}
          <ul className="mt-3 max-h-[28rem] overflow-y-auto divide-y divide-gray-100 rounded-lg border border-gray-200" aria-label="Final recipients">
            {visible.map((r) => (
              <li key={emailKey(r.email)} className={`flex items-start justify-between gap-2 px-3 py-2 ${bad.has(emailKey(r.email)) ? "bg-red-50" : ""}`}>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-gray-900 break-all">{r.email}</p>
                  <p className="text-xs text-gray-600 break-words">{[r.name, r.schoolName, r.from.join(", ")].filter(Boolean).join(" · ")}</p>
                  {bad.has(emailKey(r.email)) && <p className="text-xs font-medium text-red-700">This address was refused. Remove or correct it.</p>}
                </div>
                <button type="button" className="shrink-0 rounded-lg p-1.5 text-gray-700 hover:bg-red-50 hover:text-red-700" aria-label={`Remove ${r.email}`} title="Remove" onClick={() => setState((st) => removeAddress(st, r.email))}>
                  <X className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ul>
          {win.remaining > 0 && (
            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className="text-xs text-gray-600">Showing {win.end.toLocaleString()} of {shown.length.toLocaleString()}{f ? " found" : ""}. Use Find to reach a particular address.</span>
              <button type="button" className="text-xs font-medium text-brand hover:underline" onClick={() => setRows(win.end + win.next)}>Show {win.next.toLocaleString()} more</button>
            </div>
          )}
        </>
      )}
    </Card>
  );
}

// ── Extra documents ────────────────────────────────────────────────────────────────────────────────────────────

function ExtraDocuments({ extras, setExtras }: { extras: PredefinedAttachment[]; setExtras: (f: (e: PredefinedAttachment[]) => PredefinedAttachment[]) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<Msg>(null);
  const full = extras.length >= MAX_EXTRA_ATTACHMENTS;
  async function upload(e: ChangeEvent<HTMLInputElement>) {
    const files = [...(e.target.files ?? [])];
    e.target.value = "";
    setMsg(null);
    setBusy(true);
    let count = extras.length;
    try {
      for (const file of files) {
        if (count >= MAX_EXTRA_ATTACHMENTS) { setMsg({ tone: "error", text: `At most ${MAX_EXTRA_ATTACHMENTS} extra documents per sending.` }); break; }
        if (file.size > MAX_FILE_BYTES) { setMsg({ tone: "error", text: `“${file.name}” is larger than ${formatFileSize(MAX_FILE_BYTES)}.` }); continue; }
        try {
          const up = await predefinedEmailsApi.uploadExtra(file);
          count++;
          setExtras((list) => [...list, up]);
        } catch (err) {
          setMsg({ tone: "error", text: `“${file.name}”: ${errorMessage(err)}` });
        }
      }
    } finally {
      setBusy(false);
    }
  }
  return (
    <Card className="p-4 sm:p-5">
      <h2 className="text-base font-bold text-gray-900">Extra documents for this sending (optional)</h2>
      <p className="mt-1 text-xs text-gray-600">Sent with this sending only, besides the e-mail&apos;s own documents. Up to {MAX_EXTRA_ATTACHMENTS}, {formatFileSize(MAX_FILE_BYTES)} each.</p>
      {msg && <div className="mt-3"><Alert tone={msg.tone}>{msg.text}</Alert></div>}
      {extras.length > 0 && (
        <ul className="mt-3 space-y-2">
          {extras.map((x) => (
            <li key={x.id} className="flex items-center justify-between gap-2 rounded-lg border border-gray-200 px-3 py-2">
              <span className="min-w-0 text-sm text-gray-900"><span className="block truncate" title={x.name}>{x.name}</span><span className="text-xs text-gray-600">{formatFileSize(x.size)}</span></span>
              <button type="button" className="rounded-lg p-1.5 text-gray-700 hover:bg-red-50 hover:text-red-700" aria-label={`Remove ${x.name}`} title="Remove" onClick={() => setExtras((list) => list.filter((y) => y.id !== x.id))}>
                <Trash2 className="h-4 w-4" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="mt-3">
        <input ref={input} type="file" multiple accept={ATTACHMENT_ACCEPT} className="sr-only" onChange={upload} disabled={full || busy} tabIndex={-1} aria-hidden="true" />
        <button type="button" className={btnSecondary} disabled={full || busy} onClick={() => input.current?.click()}>
          {busy ? <Spinner className="h-3.5 w-3.5" /> : <Upload className="h-3.5 w-3.5" aria-hidden="true" />} Add documents
        </button>
      </div>
    </Card>
  );
}

// ── Composing a sending ────────────────────────────────────────────────────────────────────────────────────────

function Composer({ onSent, groups }: { onSent: (s: Sending) => void; groups: boolean }) {
  const emails = useSendableEmails(true);
  const [emailId, setEmailId] = useState("");
  const email: PredefinedEmail | undefined = emails.data?.find((e) => e.id === emailId);
  const [state, setRecipients] = useState<RecipientState>(emptyRecipients);
  const [extras, setExtras] = useState<PredefinedAttachment[]>([]);
  const [tab, setTab] = useState<RecipientTab>("schools");
  const [confirming, setConfirming] = useState(false);
  const [rejected, setRejected] = useState<string[]>([]);
  const key = useRef<string | null>(null);
  const send = useSendPredefinedEmail();
  const preview = useEmailPreview(email?.subject ?? "", email?.body ?? "", !!email);
  const list = useMemo(() => finalRecipients(state), [state]);
  const setState = (f: (s: RecipientState) => RecipientState) => setRecipients(f);
  const canSend = !!email && list.length > 0 && list.length <= MAX_RECIPIENTS;
  const docs = (email?.attachments.length ?? 0) + extras.length;
  const confirmation = email ? sendConfirmation({ emailName: email.name, recipients: list.length, documents: docs, groups: groupsInList(state) }) : [];

  async function doSend() {
    if (!email) return;
    const recipients = toSendRecipients(list);
    key.current ??= newIdempotencyKey();
    setRejected([]);
    try {
      const sending = await send.mutateAsync({ emailId: email.id, input: { idempotencyKey: key.current, recipients, ...(extras.length && { extraAttachmentIds: extras.map((x) => x.id) }) } });
      key.current = null;
      setRecipients(emptyRecipients());
      setExtras([]);
      onSent(sending);
    } catch (e) {
      if (isApiError(e) && e.status === 422) {
        const bad = rejectedAddresses(e.details as Record<string, string> | undefined, recipients);
        if (bad.length) {
          setRejected(bad);
          throw new UserFacingError(`${plural(bad.length, "address is", "addresses are")} not valid: ${bad.slice(0, 5).join(", ")}${bad.length > 5 ? "…" : ""}. Remove or correct ${bad.length === 1 ? "it" : "them"} in the final list, then send again.`);
        }
      }
      throw new UserFacingError(errorMessage(e));
    }
  }

  if (emails.isPending) return <LoadingBlock />;
  if (emails.isError) return <ErrorState error={emails.error} onRetry={() => emails.refetch()} />;
  if (emails.data.length === 0) return <Card><EmptyState title="No e-mail is ready to send" description="An Administrator has not prepared any e-mail yet." /></Card>;

  return (
    <div className="space-y-4">
      <Card className="p-4 sm:p-5">
        <h2 className="text-base font-bold text-gray-900">1. Choose the e-mail</h2>
        <label className={`${labelText} mt-3`}>
          E-mail
          <select className={field} value={emailId} onChange={(e) => setEmailId(e.target.value)}>
            <option value="">Choose an e-mail…</option>
            {emails.data.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
          </select>
        </label>
        {email && (
          <div className="mt-3 space-y-2">
            <p className="text-sm text-gray-800 break-words"><span className="font-semibold">Subject:</span> {email.subject}</p>
            {email.attachments.length > 0 && (
              <div>
                <p className="text-sm font-semibold text-gray-800">Documents sent with it</p>
                <ul className="mt-1 grid gap-2 sm:grid-cols-2">
                  {email.attachments.map((a) => <li key={a.id} className="min-w-0"><AttachmentFile emailId={email.id} file={a} /></li>)}
                </ul>
              </div>
            )}
          </div>
        )}
      </Card>

      <Card className="p-4 sm:p-5">
        <h2 className="text-base font-bold text-gray-900">2. Add recipients</h2>
        <div className="mt-3 mb-4">
          <FilterPills label="Add recipients from" value={tab} onChange={setTab} options={[
            { value: "schools" as RecipientTab, label: "Schools", count: state.schools.length || undefined },
            { value: "people" as RecipientTab, label: "People", count: state.people.length || undefined },
            { value: "typed" as RecipientTab, label: "E-mail addresses", count: state.typed.length || undefined },
            ...(groups ? [{ value: "groups" as RecipientTab, label: "Groups", count: state.groups.length || undefined }] : []),
          ]} />
        </div>
        {tab === "schools" && <SchoolsPanel state={state} setState={setState} />}
        {tab === "people" && <PeoplePanel state={state} setState={setState} />}
        {tab === "typed" && <TypedPanel state={state} setState={setState} />}
        {tab === "groups" && groups && <GroupsPanel state={state} setState={setState} />}
      </Card>

      <FinalList state={state} setState={setState} rejected={rejected} />

      <ExtraDocuments extras={extras} setExtras={setExtras} />

      <div className="space-y-2">
        <h2 className="flex items-center gap-2 text-base font-bold text-gray-900"><Eye className="h-4 w-4" aria-hidden="true" /> Preview</h2>
        {email ? (
          <>
            <EmailPreviewFrame preview={preview.data} loading={preview.isFetching} error={preview.isError ? preview.error : undefined} height={520} />
            {docs > 0 && <p className="text-xs text-gray-600">With {plural(docs, "document")} attached.</p>}
          </>
        ) : (
          <p className="text-sm text-gray-600">Choose an e-mail to see it as recipients will.</p>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-end gap-3">
        {!email ? <span className="text-sm text-gray-700">Choose the e-mail first.</span> : list.length === 0 ? <span className="text-sm text-gray-700">Add at least one recipient.</span> : null}
        <button type="button" className={btnPrimary} disabled={!canSend || send.isPending} onClick={() => setConfirming(true)}>
          <Send className="h-4 w-4" aria-hidden="true" /> Send to {plural(list.length, "recipient")}
        </button>
      </div>

      {confirming && email && (
        <ConfirmDialog
          title="Send this e-mail?"
          confirmLabel={`Send to ${plural(list.length, "recipient")}`}
          onClose={() => setConfirming(false)}
          onConfirm={doSend}
          body={
            <div className="space-y-2 text-gray-800">
              {confirmation.map((line, i) => <p key={i} className={i === 0 ? "font-semibold text-gray-900 break-words" : "break-words"}>{line}</p>)}
            </div>
          }
        />
      )}
    </div>
  );
}

// ── Sendings ───────────────────────────────────────────────────────────────────────────────────────────────────

function SendingDetail({ id, onClose }: { id: string; onClose: () => void }) {
  const sending = useSending(id);
  const [filter, setFilter] = useState<"all" | "FAILED" | "PENDING" | "SENT">("all");
  const d = sending.data;
  const rows = d ? (filter === "all" ? d.deliveries : d.deliveries.filter((x) => x.status === filter)) : [];
  const { pageRows, pager } = usePagedRows(rows, filter);
  return (
    <Modal title={d ? d.emailName : "Sending"} onClose={onClose} wide>
      {sending.isPending ? <LoadingBlock /> : sending.isError ? <ErrorState error={sending.error} onRetry={() => sending.refetch()} /> : d && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <ToneBadge tone={SENDING_STATUS[d.status]?.tone ?? "gray"}>{SENDING_STATUS[d.status]?.label ?? d.status}</ToneBadge>
            <span className="text-sm text-gray-800">{d.sent} sent · {d.failed} failed · {d.total} in all</span>
          </div>
          <p className="text-sm text-gray-800 break-words"><span className="font-semibold">Subject:</span> {d.subject}</p>
          <p className="text-xs text-gray-600">Sent by {d.sentBy} on {formatDateTime(d.createdAt)}{d.completedAt ? ` · finished ${formatDateTime(d.completedAt)}` : ""}</p>
          {d.attachments.length > 0 && <p className="text-xs text-gray-700 break-words">Documents: {d.attachments.join(", ")}</p>}
          <FilterPills label="Show" value={filter} onChange={setFilter} options={[
            { value: "all" as const, label: "All", count: d.deliveries.length },
            { value: "FAILED" as const, label: "Failed", count: d.deliveries.filter((x) => x.status === "FAILED").length },
            { value: "PENDING" as const, label: "Waiting", count: d.deliveries.filter((x) => x.status === "PENDING").length },
            { value: "SENT" as const, label: "Sent", count: d.deliveries.filter((x) => x.status === "SENT").length },
          ]} />
          {rows.length === 0 ? <p className="text-sm text-gray-600">Nothing here.</p> : (
            <ul className="max-h-[50vh] overflow-y-auto divide-y divide-gray-100 rounded-lg border border-gray-200">
              {pageRows.map((x) => (
                <li key={x.email} className="flex flex-wrap items-start justify-between gap-2 px-3 py-2">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-gray-900 break-all">{x.email}</p>
                    {x.name && <p className="text-xs text-gray-600 break-words">{x.name}</p>}
                    {x.error && <p className="text-xs text-red-700 break-words">{x.error}</p>}
                  </div>
                  <div className="text-right">
                    <ToneBadge tone={DELIVERY_STATUS[x.status]?.tone ?? "gray"}>{DELIVERY_STATUS[x.status]?.label ?? x.status}</ToneBadge>
                    {x.sentAt && <p className="mt-1 text-[11px] text-gray-600">{formatDateTime(x.sentAt)}</p>}
                  </div>
                </li>
              ))}
            </ul>
          )}
          <Pagination {...pager} />
        </div>
      )}
    </Modal>
  );
}

function Sendings({ everyone }: { everyone: boolean }) {
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState<string | null>(null);
  const sendings = useSendings(page, true);
  if (sendings.isPending) return <LoadingBlock />;
  if (sendings.isError) return <ErrorState error={sendings.error} onRetry={() => sendings.refetch()} />;
  const { data, meta } = sendings.data;
  return (
    <div className="space-y-3">
      {everyone && <p className="text-sm text-gray-700">As an Administrator you see every sending, by everyone.</p>}
      {data.length === 0 ? <Card><EmptyState title="Nothing sent yet" description="Your sendings and each recipient's delivery appear here." /></Card> : (
        <ul className="space-y-3">
          {data.map((s) => (
            <li key={s.id}>
              <Card className="p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm font-semibold text-gray-900 break-words">{s.emailName}</h3>
                      <ToneBadge tone={SENDING_STATUS[s.status]?.tone ?? "gray"}>{SENDING_STATUS[s.status]?.label ?? s.status}</ToneBadge>
                    </div>
                    <p className="mt-1 text-xs text-gray-700">{s.sent} sent · {s.failed} failed · {s.total} in all</p>
                    <p className="mt-0.5 text-xs text-gray-600">{formatDateTime(s.createdAt)}{everyone ? ` · by ${s.sentBy}` : ""}</p>
                  </div>
                  <button type="button" className={btnSecondary} onClick={() => setOpen(s.id)} aria-label={`Deliveries of ${s.emailName}, ${formatDateTime(s.createdAt)}`}>
                    <Users className="h-3.5 w-3.5" aria-hidden="true" /> Deliveries
                  </button>
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}
      <Pagination page={meta.page} totalPages={meta.totalPages} total={meta.total} pageSize={meta.limit} onPage={setPage} disabled={sendings.isFetching} />
      {open && <SendingDetail id={open} onClose={() => setOpen(null)} />}
    </div>
  );
}

// ── The page ───────────────────────────────────────────────────────────────────────────────────────────────────

/** Only the sending part, for a page that already has its frame (the Administrators' page when they cannot manage). */
export function SendPredefinedEmailBody({ portal, groups = false }: { portal: PredefinedPortal; groups?: boolean }) {
  const [view, setView] = useState<View>("send");
  const [sent, setSent] = useState<Sending | null>(null);
  const [openSent, setOpenSent] = useState<string | null>(null);
  const everyone = portal === "admin";
  return (
    <div className="space-y-4">
      <FilterPills label="Section" value={view} onChange={setView} options={[
        { value: "send" as View, label: "Send" },
        { value: "sendings" as View, label: everyone ? "Sendings" : "My sendings" },
      ]} />
      {sent && (
        <Alert tone="success">
          <span className="block">
            {sent.alreadyExisted ? "This sending was already made: nothing was sent twice." : `“${sent.emailName}” is on its way to ${plural(sent.total, "recipient")}.`}{" "}
            <button type="button" className="font-semibold underline" onClick={() => setOpenSent(sent.id)}>Follow the deliveries</button>
          </span>
        </Alert>
      )}
      {view === "send" ? <Composer groups={groups} onSent={(s) => { setSent(s); window.scrollTo({ top: 0, behavior: "smooth" }); }} /> : <Sendings everyone={everyone} />}
      {openSent && <SendingDetail id={openSent} onClose={() => setOpenSent(null)} />}
    </div>
  );
}

export default function SendPredefinedEmail({ portal }: { portal: PredefinedPortal }) {
  const { knownPermissions, permissionsStatus } = useSession();
  const { detection } = useBackendCapabilities();
  const access = predefinedAccess(detection, knownPermissions);
  return (
    <AdminPage
      title="Send e-mails"
      description={<span className="inline-flex items-center gap-1.5"><Mail className="h-4 w-4" aria-hidden="true" /> E-mails prepared by the Rwanda Olympiad Foundation, sent to the schools, people and addresses you choose.</span>}
    >
      {permissionsStatus === "loading" || !detection ? <LoadingBlock /> : !access.send ? (
        <Alert tone="info">You can&apos;t send predefined e-mails. Ask an Administrator if you need to.</Alert>
      ) : (
        <SendPredefinedEmailBody portal={portal} groups={access.groups} />
      )}
    </AdminPage>
  );
}
