"use client";

/**
 * Camp notices (owner 2026-12-11), for staff with campInvitations.send: whenever they choose, tell chosen people about
 * sent invitations — the students' schools (each school only its own students, with the school's letter), people in
 * the LMS (Teachers, Coaches, Head Coaches, ROF Staff, Administrators: e-mail, notification and a page in their
 * account) and any e-mail address (the letters attached). The history lists every notice and its recipients; what was
 * shared with a person in the LMS can be withdrawn. The backend checks every permission and every address again.
 */
import { useState } from "react";
import { Send, X } from "lucide-react";
import { ApiError, errorMessage } from "@/lib/api/errors";
import type { CampListItem, NoticeRecipientUser, NotifyResult } from "@/lib/api/camp-invitations";
import { roleLabel } from "@/lib/auth/role-rules";
import { DELIVERY_LABEL, MAX_ATTACHED_LETTERS, parseRecipients } from "@/lib/camp-invitations/rules";
import { newRequestKey } from "@/lib/camp-invitations/request-key";
import { formatDateTime } from "@/lib/format";
import { useCampNotices, useNoticeRecipientUsers, useNotifyCamp, useWithdrawCampNotice } from "@/lib/queries/camp-invitations";
import { Alert, ErrorState, LoadingBlock, Spinner } from "@/app/components/ui/feedback";
import Pagination from "@/app/components/ui/Pagination";
import { usePagedRows } from "@/app/components/ui/usePagedRows";
import { Badge, Card, ConfirmDialog, Modal, TableCard, TableMessage, btnPrimary, btnSecondary, td, th } from "@/app/admin/components/adminUi";

const field = "mt-1 block w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/30";
const label = "text-sm font-semibold text-gray-700";
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const KIND_LABEL = { SCHOOL: "School", USER: "Person in the LMS", EMAIL: "E-mail address" } as const;

/** What a notice did, in one sentence. */
export function noticeSummary(r: NotifyResult): string {
  const parts = [
    r.schools ? plural(r.schools, "school") : "",
    r.users ? plural(r.users, "person", "people") + " in the LMS" : "",
    r.emails ? plural(r.emails, "e-mail address", "e-mail addresses") : "",
  ].filter(Boolean);
  const to = parts.length > 1 ? `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}` : parts[0] ?? "nobody";
  const missing = r.schoolsWithoutAddress.length ? ` No e-mail address is known for ${r.schoolsWithoutAddress.join(", ")}: add one under Review & publish or type it as an e-mail address.` : "";
  if (r.repeated) return `This notice was already sent (${plural(r.students, "student")} shared with ${to}); nothing was sent again.`;
  const background = r.pending ? ` The e-mails of ${plural(r.pending, "recipient")} are being prepared in the background; follow them under Notices.` : "";
  return `${plural(r.students, "student")} shared with ${to}${r.lettersAttached ? ", letters attached" : ""}.${missing}${background}`;
}

/** Choose who to tell about the chosen sent invitations (or every sent invitation of a camp). */
export function NotifyDialog({ invitationIds, camp, count, onClose, onDone }: {
  invitationIds?: string[]; camp?: CampListItem | null; count: number; onClose: () => void; onDone: (text: string) => void;
}) {
  const notify = useNotifyCamp();
  const [schools, setSchools] = useState(true);
  const [people, setPeople] = useState<NoticeRecipientUser[]>([]);
  const [search, setSearch] = useState("");
  const found = useNoticeRecipientUsers(search);
  const [emailsText, setEmailsText] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState<string | null>(null);
  // One key per notice (owner 2026-12-11): a double-click or a retried request with it never sends twice.
  const [requestKey, setRequestKey] = useState(newRequestKey);
  // An identical notice went out minutes ago: the backend asks for a confirmation before sending it again.
  const [identical, setIdentical] = useState<{ sentAt: string | null } | null>(null);
  const emails = parseRecipients(emailsText);
  const contentKey = JSON.stringify([schools, people.map((p) => p.id), emailsText, message]);
  const [askedFor, setAskedFor] = useState(contentKey);
  if (identical && askedFor !== contentKey) { setIdentical(null); setAskedFor(contentKey); }
  if (!identical && askedFor !== contentKey) setAskedFor(contentKey);
  const nothing = !schools && !people.length && !emails.emails.length;
  const what = invitationIds ? plural(count, "ticked student") : `every student sent an invitation for ${camp?.campName ?? "this camp"}`;
  return (
    <Modal title="Notify about the invited students" onClose={onClose} wide>
      <div className="space-y-4">
        <Alert tone="info">
          About {what}. Only students whose invitation has been sent are included. Nothing is shared with anyone you do not choose here.
        </Alert>
        <label className="flex items-start gap-3 rounded-xl border border-gray-200 p-3 text-sm">
          <input type="checkbox" className="mt-1 accent-brand" checked={schools} onChange={(e) => setSchools(e.target.checked)} />
          <span>
            <span className="font-semibold text-gray-900">Their schools</span>
            <span className="block text-gray-600">Each school receives only its own students: the school letter (thanks for supporting the students, and who is invited to which camp) and every one of its students&apos; invitation letters, so a school without an LMS account has them all. Above {MAX_ATTACHED_LETTERS} students, the letters come in several numbered e-mails. It goes to the school&apos;s Olympiad coordinator, the school&apos;s e-mail address and the addresses chosen when publishing.</span>
          </span>
        </label>
        <div>
          <label className={`relative block ${label}`}>People in the LMS (teachers, coaches, staff)
            <input className={field} placeholder="Type a name or e-mail" value={search} onChange={(e) => setSearch(e.target.value)} />
            {search.trim().length >= 2 && (found.data?.length ?? 0) > 0 && (
              <ul className="absolute z-20 mt-1 max-h-60 w-full overflow-auto rounded-lg border border-gray-200 bg-white text-sm font-normal shadow-lg">
                {found.data!.map((u) => (
                  <li key={u.id}>
                    <button type="button" className="block w-full px-3 py-2 text-left hover:bg-gray-50 disabled:opacity-50" disabled={people.some((p) => p.id === u.id)}
                      onClick={() => { setPeople((p) => [...p, u]); setSearch(""); }}>
                      {u.name} <span className="text-gray-500">· {roleLabel(u.role)}{u.email ? ` · ${u.email}` : ""}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </label>
          {search.trim().length >= 2 && found.data?.length === 0 && <p className="mt-1 text-xs text-gray-500">Nobody found (students cannot be chosen).</p>}
          {people.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-2">
              {people.map((u) => (
                <span key={u.id} className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-3 py-1 text-xs font-medium text-blue-800">
                  {u.name}
                  <button type="button" aria-label={`Remove ${u.name}`} onClick={() => setPeople((p) => p.filter((x) => x.id !== u.id))}><X className="h-3 w-3" /></button>
                </span>
              ))}
            </div>
          )}
          <p className="mt-1 text-xs text-gray-500">They receive an e-mail and a notification, and see these students and their letters in their account until you withdraw it.</p>
        </div>
        <label className={`block ${label}`}>Other e-mail addresses
          <textarea className={`${field} font-mono text-xs`} rows={2} value={emailsText} onChange={(e) => setEmailsText(e.target.value)} placeholder="One or more addresses, separated by commas or new lines" />
          <span className="mt-1 block text-xs font-normal text-gray-500">
            They receive the list of students with their letters attached{count > MAX_ATTACHED_LETTERS ? ` (over several e-mails of up to ${MAX_ATTACHED_LETTERS} letters)` : ""}; no access to the LMS.
            {emails.invalid.length ? <span className="text-red-700"> Not an e-mail address: {emails.invalid.join(", ")}.</span> : null}
          </span>
        </label>
        <label className={`block ${label}`}>Message (optional)
          <textarea className={field} rows={3} maxLength={2000} value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Added at the top of every e-mail" />
        </label>
        {error && <Alert tone="error">{error}</Alert>}
        {identical && (
          <div data-testid="identical-notice"><Alert tone="info">
            You already sent this same notice (same students, recipients and message){identical.sentAt ? ` at ${formatDateTime(identical.sentAt)}` : " a few minutes ago"}. Send it again anyway? Change the message or the recipients to send a different notice.
          </Alert></div>
        )}
        <div className="flex justify-end gap-2">
          <button type="button" className={btnSecondary} onClick={onClose}>Cancel</button>
          <button type="button" className={btnPrimary} disabled={nothing || emails.invalid.length > 0 || notify.isPending} onClick={async () => {
            setError(null);
            try {
              const r = await notify.mutateAsync({
                ...(invitationIds ? { invitationIds } : { campId: camp?.id }),
                schools, userIds: people.map((p) => p.id), emails: emails.emails, ...(message.trim() && { message: message.trim() }),
                requestKey, ...(identical && { confirmRepeat: true }),
              });
              onDone(noticeSummary(r));
              onClose();
            } catch (e) {
              if (e instanceof ApiError && e.code === "DUPLICATE_NOTICE") {
                const d = (e.details ?? {}) as { sentAt?: string };
                setIdentical({ sentAt: d.sentAt ?? null });
                setRequestKey(newRequestKey());
                return;
              }
              setError(errorMessage(e));
            }
          }}>{notify.isPending ? <Spinner className="h-3.5 w-3.5 !text-white" /> : <Send className="h-3.5 w-3.5" aria-hidden="true" />} {identical ? "Send it again" : "Send the notice"}</button>
        </div>
      </div>
    </Modal>
  );
}

/** Every notice sent, its recipients and their e-mails; withdraw what was shared with a person in the LMS. */
export function NoticesTab({ camps }: { camps: CampListItem[] }) {
  const [campId, setCampId] = useState("");
  const notices = useCampNotices(campId || undefined);
  const withdraw = useWithdrawCampNotice();
  const [withdrawing, setWithdrawing] = useState<{ id: string; label: string } | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const campNames = (ids: string[]) => ids.map((id) => camps.find((c) => c.id === id)?.campName ?? "A camp").join(", ") || "—";
  const { pageRows, pager } = usePagedRows(notices.data ?? [], campId);
  return (
    <div className="space-y-4">
      <Alert tone="info">To send a notice, tick students under Invitations (or choose a camp there) and press Notify. Each school only ever receives its own students.</Alert>
      <label className={`block max-w-md ${label}`}>Camp
        <select className={field} value={campId} onChange={(e) => setCampId(e.target.value)}>
          <option value="">All camps</option>
          {camps.map((c) => <option key={c.id} value={c.id}>{c.campName}</option>)}
        </select>
      </label>
      {msg && <Alert tone="success">{msg}</Alert>}
      {notices.isPending ? <LoadingBlock /> : notices.isError ? <ErrorState error={notices.error} onRetry={() => notices.refetch()} /> : notices.data.length === 0 ? (
        <Card className="p-6 text-sm text-gray-600">No notice sent yet.</Card>
      ) : <>{pageRows.map((n) => (
        <div key={n.id} data-testid="camp-notice"><Card className="space-y-3 p-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="text-base font-bold text-gray-900">{plural(n.students, "student")} · {campNames(n.campIds)}{n.queued === false && <span className="ml-2 text-xs font-normal text-blue-700">(e-mails being prepared)</span>}</h3>
            <span className="text-xs text-gray-600">{formatDateTime(n.createdAt)}{n.createdBy ? ` · by ${n.createdBy}` : ""}</span>
          </div>
          {n.message && <p className="whitespace-pre-line text-sm text-gray-700">“{n.message}”</p>}
          <NoticeRecipients recipients={n.recipients} onWithdraw={setWithdrawing} />
        </Card></div>
      ))}<Pagination {...pager} /></>}
      {withdrawing && (
        <ConfirmDialog title={`Withdraw from ${withdrawing.label}?`} body="They no longer see these students and their letters in the LMS. E-mails already sent cannot be recalled." confirmLabel="Withdraw" tone="danger"
          onClose={() => setWithdrawing(null)} onConfirm={async () => { await withdraw.mutateAsync(withdrawing.id); setMsg(`Withdrawn from ${withdrawing.label}.`); }} />
      )}
    </div>
  );
}

type NoticeRecipient = NonNullable<ReturnType<typeof useCampNotices>["data"]>[number]["recipients"][number];

/** One notice's recipients, 15 at a time (owner 2026-12-23). */
function NoticeRecipients({ recipients, onWithdraw }: { recipients: NoticeRecipient[]; onWithdraw: (r: { id: string; label: string }) => void }) {
  const { pageRows, pager } = usePagedRows(recipients);
  return (
    <TableCard footer={<Pagination {...pager} />}>
      <thead><tr className="border-b border-gray-100 bg-gray-50/60 text-left"><th className={th}>Recipient</th><th className={th}>Kind</th><th className={th}>E-mail</th><th className={th}><span className="sr-only">Actions</span></th></tr></thead>
      <tbody className="divide-y divide-gray-100">
        {recipients.length === 0 ? <TableMessage colSpan={4}>No recipient.</TableMessage> : pageRows.map((r) => (
          <tr key={r.id}>
            <td className={td}><div className="font-semibold text-gray-900">{r.label}</div>{r.email && r.email !== r.label && <div className="text-xs text-gray-500">{r.email}</div>}</td>
            <td className={td}>{KIND_LABEL[r.kind]}{r.withdrawnAt && <div className="text-xs text-amber-700">Withdrawn {formatDateTime(r.withdrawnAt)}</div>}</td>
            <td className={td}><Badge className={r.delivery === "SENT" ? "bg-emerald-50 text-emerald-800" : r.delivery === "FAILED" ? "bg-red-50 text-red-800" : "bg-blue-50 text-blue-800"}>{DELIVERY_LABEL[r.delivery]}</Badge></td>
            <td className={`${td} text-right`}>
              {r.kind === "USER" && !r.withdrawnAt && <button type="button" className={btnSecondary} onClick={() => onWithdraw({ id: r.id, label: r.label })}><X className="h-3.5 w-3.5" aria-hidden="true" /> Withdraw</button>}
            </td>
          </tr>
        ))}
      </tbody>
    </TableCard>
  );
}
