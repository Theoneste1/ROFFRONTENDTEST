"use client";

/**
 * Sidebar Menu Management (owner 2026-12-06): Platform settings → which menus appear in each role's left sidebar.
 * Navigation only: hiding a menu changes no permission and no page access, and leaves dashboard widgets and links inside
 * pages as they are. A portal's home and Platform settings always stay. Only the Super Administrator manages the Super
 * Administrator's sidebar (the backend does not list it for others).
 */
import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowLeft, RotateCcw } from "lucide-react";
import { errorMessage } from "@/lib/api/errors";
import { hasFeature } from "@/lib/api/capabilities";
import type { RoleSidebar } from "@/lib/api/sidebar-visibility";
import { useSession } from "@/lib/auth/session";
import { ROLE_LABEL, isKnownRole } from "@/lib/auth/role-rules";
import { MANAGED_ROLE_ORDER, PORTAL_OF, SIDEBAR_CATALOGUE, hiddenToSave, protectedMenus, unknownHidden, type Portal } from "@/lib/navigation/sidebar-visibility";
import { useBackendCapabilities } from "@/lib/queries/capabilities";
import { useChangeSidebarVisibility, useSidebarVisibilityList } from "@/lib/queries/sidebar-visibility";
import { formatDateTime } from "@/lib/format";
import { Alert, ErrorState, LoadingBlock, Spinner } from "@/app/components/ui/feedback";
import { AdminPage, Card, ConfirmDialog, FilterPills, btnPrimary, btnSecondary } from "../../components/adminUi";

/** Roles whose accounts exist only while their role is switched on (the same capabilities as the Users page). */
const ROLE_FEATURE = { TEACHER: "teacherAccounts", HEAD_COACH: "headCoachAccounts", ROF_STAFF: "rofStaffAccounts" } as const;

const labelOf = (role: string) => (isKnownRole(role) ? ROLE_LABEL[role] : role);

function RoleEditor({ entry }: { entry: RoleSidebar }) {
  const portal = (PORTAL_OF[entry.role] ?? entry.portal) as Portal;
  const catalogue = SIDEBAR_CATALOGUE[portal] ?? [];
  const locked = useMemo(() => new Set(protectedMenus(portal)), [portal]);
  const saved = useMemo(() => new Set(entry.hidden), [entry.hidden]);
  const [hidden, setHidden] = useState<Set<string>>(() => new Set(entry.hidden));
  const [message, setMessage] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const change = useChangeSidebarVisibility();

  const toSave = hiddenToSave(portal, hidden);
  const stale = unknownHidden(portal, entry.hidden);
  const changed = toSave.join("\n") !== [...saved].filter((h) => !stale.includes(h)).sort().join("\n") || stale.length > 0;
  const role = labelOf(entry.role);

  const toggle = (href: string) =>
    setHidden((prev) => {
      const next = new Set(prev);
      if (next.has(href)) next.delete(href);
      else next.add(href);
      return next;
    });

  async function save() {
    setMessage(null);
    try {
      const r = await change.mutateAsync({ kind: "save", role: entry.role, hidden: toSave });
      setHidden(new Set(r.hidden));
      setMessage({ tone: "success", text: r.hidden.length ? `Saved. ${r.hidden.length} menu${r.hidden.length === 1 ? " is" : "s are"} hidden for ${role}.` : `Saved. Every menu shows for ${role}.` });
    } catch (e) {
      setMessage({ tone: "error", text: errorMessage(e) });
    }
  }

  return (
    <Card className="p-4 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
        <div>
          <h2 className="text-base font-bold text-gray-900">{role}</h2>
          <p className="text-xs text-gray-600 mt-0.5">
            {entry.updatedAt ? `Last changed ${formatDateTime(entry.updatedAt)}.` : "Default: every menu shows."}
          </p>
        </div>
        <button type="button" className={btnSecondary} disabled={!entry.hidden.length || change.isPending} onClick={() => setConfirmReset(true)}>
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" /> Restore defaults
        </button>
      </div>

      {message && <div className="mb-4"><Alert tone={message.tone}>{message.text}</Alert></div>}
      {stale.length > 0 && (
        <div className="mb-4">
          <Alert tone="info">
            {stale.length === 1 ? "One saved menu no longer exists" : `${stale.length} saved menus no longer exist`} ({stale.join(", ")}). Saving clears {stale.length === 1 ? "it" : "them"}.
          </Alert>
        </div>
      )}

      <ul className="divide-y divide-gray-100" aria-label={`Sidebar menus for ${role}`}>
        {catalogue.map((m) => {
          const isLocked = locked.has(m.href);
          const shown = isLocked || !hidden.has(m.href);
          const id = `menu-${entry.role}-${m.href.replace(/\W+/g, "-")}`;
          return (
            <li key={m.href} className="flex items-center justify-between gap-4 py-3">
              <label htmlFor={id} className="min-w-0">
                <span className="block text-sm font-semibold text-gray-900">{m.label}</span>
                <span className="block text-xs text-gray-500 truncate">{m.href}</span>
              </label>
              <div className="flex items-center gap-3 shrink-0">
                <span className={`text-xs font-medium ${shown ? "text-gray-700" : "text-gray-500"}`}>{isLocked ? "Always shown" : shown ? "Shown" : "Hidden"}</span>
                <button
                  id={id}
                  type="button"
                  role="switch"
                  aria-checked={shown}
                  aria-label={`${m.label}: ${isLocked ? "always shown" : shown ? "shown" : "hidden"}`}
                  disabled={isLocked || change.isPending}
                  onClick={() => toggle(m.href)}
                  className={`relative inline-flex h-5 w-9 shrink-0 rounded-full border-2 border-transparent transition-colors ${shown ? "bg-indigo-600" : "bg-gray-300"} ${isLocked ? "opacity-50 cursor-not-allowed" : "cursor-pointer"}`}
                >
                  <span className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-xs transition ${shown ? "translate-x-4" : "translate-x-0"}`} />
                </button>
              </div>
            </li>
          );
        })}
      </ul>

      <div className="mt-4 flex flex-wrap justify-end gap-2">
        <button type="button" className={btnSecondary} disabled={!changed || change.isPending} onClick={() => { setHidden(new Set(entry.hidden)); setMessage(null); }}>
          Discard
        </button>
        <button type="button" className={btnPrimary} disabled={!changed || change.isPending} onClick={save}>
          {change.isPending && <Spinner className="h-3.5 w-3.5 !text-white" />}
          Save
        </button>
      </div>

      {confirmReset && (
        <ConfirmDialog
          title={`Restore the default sidebar for ${role}?`}
          body="Every menu will show again for this role."
          confirmLabel="Restore defaults"
          onClose={() => setConfirmReset(false)}
          onConfirm={async () => {
            const r = await change.mutateAsync({ kind: "reset", role: entry.role });
            setHidden(new Set(r.hidden));
            setMessage({ tone: "success", text: `Every menu shows again for ${role}.` });
          }}
        />
      )}
    </Card>
  );
}

export default function SidebarMenuManagementPage() {
  const { can, permissionsStatus } = useSession();
  const { detection } = useBackendCapabilities();
  const supported = hasFeature(detection, "sidebarVisibility");
  const allowed = permissionsStatus === "error" || can("settings.manage");
  const list = useSidebarVisibilityList(supported && allowed);
  const [picked, setPicked] = useState<string>("");

  const roles = useMemo(() => {
    const available = new Map((list.data?.roles ?? []).map((r) => [r.role, r]));
    return MANAGED_ROLE_ORDER.filter((r) => available.has(r) && (!(r in ROLE_FEATURE) || hasFeature(detection, ROLE_FEATURE[r as keyof typeof ROLE_FEATURE])))
      .map((r) => available.get(r)!);
  }, [list.data, detection]);
  const current = roles.find((r) => r.role === picked) ?? roles[0];

  let body;
  if (detection && !supported) body = <Alert tone="info">This needs a newer version of the LMS server.</Alert>;
  else if (permissionsStatus === "ready" && !allowed) body = <Alert tone="error">You don&apos;t have access to platform settings.</Alert>;
  else if (list.isPending) body = <LoadingBlock />;
  else if (list.isError) body = <ErrorState error={list.error} title="Couldn't load the sidebar settings" onRetry={() => list.refetch()} />;
  else
    body = (
      <>
        <div className="mb-4">
          <FilterPills label="Role" options={roles.map((r) => ({ value: r.role, label: labelOf(r.role) }))} value={current?.role ?? ""} onChange={setPicked} />
        </div>
        {/* Keyed by role only: a refetch after saving keeps the editor (and its confirmation message); a save or reset
            sets the switches from the server's answer. */}
        {current && <RoleEditor key={current.role} entry={current} />}
      </>
    );

  return (
    <AdminPage
      title="Sidebar Menu Management"
      description="Choose which menus appear in the left sidebar for each role, for example to keep only the marking menus during examination marking."
      actions={
        <Link href="/admin/settings" className={btnSecondary}>
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" /> Platform settings
        </Link>
      }
    >
      <div className="mb-4">
        <Alert tone="info">
          Hiding a menu only removes it from the sidebar. Permissions don&apos;t change: the page still opens from its address and from links inside other pages. The home page and Platform settings always stay. Some menus only appear for people who also have access to them. Changes reach users within about two minutes, without signing out.
        </Alert>
      </div>
      {body}
    </AdminPage>
  );
}
