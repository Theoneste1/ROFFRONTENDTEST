// Sidebar Menu Management (owner 2026-12-06): lib/navigation/sidebar-visibility.ts.
import { test } from "node:test";
import assert from "node:assert/strict";
import * as NAV from "../lib/auth/navigation.ts";
import { KNOWN_FEATURES } from "../lib/api/capabilities.ts";
import {
  MANAGED_ROLE_ORDER, PORTAL_OF, SIDEBAR_CATALOGUE, effectiveHidden, hiddenToSave, protectedMenus, unknownHidden, withoutHidden,
} from "../lib/navigation/sidebar-visibility.ts";

/** NavItems that are not sidebar menus (linked from pages instead), so not managed here. */
const NOT_SIDEBAR_MENUS = new Set([NAV.ADMIN_TEST_REPORTS.href, NAV.MENTOR_TEST_REPORTS.href, NAV.ADMIN_SUBSCRIBERS.href, NAV.STUDENT_PUBLIC_PROFILE.href /* in the profile menu (owner 2026-12-19) */]);

test("every role has its portal, as on the backend; the seven roles are managed", () => {
  assert.deepEqual({ ...PORTAL_OF }, {
    STUDENT: "/student", TEACHER: "/teacher", MENTOR: "/mentor", HEAD_COACH: "/mentor", ROF_STAFF: "/mentor", ADMIN: "/admin", SUPER_ADMIN: "/admin",
  });
  assert.deepEqual([...MANAGED_ROLE_ORDER].sort(), Object.keys(PORTAL_OF).sort());
  assert.ok(KNOWN_FEATURES.includes("sidebarVisibility"));
});

test("never hidden: each portal home, and Platform settings in the administrators' portal", () => {
  assert.deepEqual(protectedMenus("/admin"), ["/admin/dashboard", "/admin/settings"]);
  assert.deepEqual(protectedMenus("/mentor"), ["/mentor/dashboard"]);
  assert.deepEqual(protectedMenus("/teacher"), ["/teacher/dashboard"]);
  assert.deepEqual(protectedMenus("/student"), ["/student/dashboard"]);
  // The home of each portal is the first menu of its catalogue.
  for (const portal of Object.keys(SIDEBAR_CATALOGUE)) assert.equal(SIDEBAR_CATALOGUE[portal][0].href, `${portal}/dashboard`);
});

test("the catalogue reuses the menu definitions: every sidebar menu once, in its own portal", () => {
  const navItems = Object.values(NAV).flatMap((v) => (Array.isArray(v) ? v : [v])).filter((v) => v && typeof v === "object" && typeof v.href === "string");
  for (const [portal, items] of Object.entries(SIDEBAR_CATALOGUE)) {
    const hrefs = items.map((i) => i.href);
    assert.equal(new Set(hrefs).size, hrefs.length, `${portal}: a menu is listed twice`);
    for (const h of hrefs) assert.ok(h.startsWith(`${portal}/`), `${h} is not a ${portal} menu`);
  }
  // A new menu must be added to the catalogue (or named here as not a sidebar menu) — so it can be managed.
  const listed = new Set(Object.values(SIDEBAR_CATALOGUE).flat().map((i) => i.href));
  for (const n of navItems) assert.ok(listed.has(n.href) || NOT_SIDEBAR_MENUS.has(n.href), `${n.href} (${n.label}) is not in SIDEBAR_CATALOGUE`);
  // The labels are the sidebar's ("Platform settings" for the administrators' settings link).
  assert.equal(SIDEBAR_CATALOGUE["/admin"].find((i) => i.href === "/admin/settings").label, "Platform settings");
  assert.deepEqual(SIDEBAR_CATALOGUE["/student"].map((i) => i.label), [
    "Dashboard", "Camp invitations", "Leaderboard", "Courses", "Resources", "Assignments", "My tests", "My results", "Find students", "Communication Groups", "Competitions",
  ]);
});

test("by default (nothing hidden, not loaded, failed or an older backend) the sidebar is unchanged", () => {
  const items = SIDEBAR_CATALOGUE["/mentor"];
  for (const hidden of [null, undefined, []]) assert.deepEqual(withoutHidden(items, effectiveHidden(hidden, "/mentor")), [...items]);
  assert.equal(effectiveHidden(["/mentor/marking"], undefined).size, 0);   // role not known yet
});

test("hidden menus leave the sidebar, in order; the protected ones never do", () => {
  const hidden = effectiveHidden(["/mentor/reviews", "/mentor/dashboard", "/mentor/assignments"], "/mentor");
  assert.deepEqual([...hidden].sort(), ["/mentor/assignments", "/mentor/reviews"]);
  const out = withoutHidden(NAV.MENTOR_NAV, hidden).map((i) => i.href);
  assert.deepEqual(out, ["/mentor/dashboard", "/mentor/courses", "/mentor/programme"]);
  // Administrators: Platform settings and the home stay even if a stale list names them.
  const admin = effectiveHidden(["/admin/settings", "/admin/dashboard", "/admin/users"], "/admin");
  assert.deepEqual([...admin], ["/admin/users"]);
});

test("saving: only this portal's catalogue menus, never protected, sorted; removed menus are reported", () => {
  assert.deepEqual(hiddenToSave("/admin", new Set(["/admin/users", "/admin/settings", "/admin/tests", "/mentor/marking", "/admin/gone"])), ["/admin/tests", "/admin/users"]);
  assert.deepEqual(unknownHidden("/admin", ["/admin/users", "/admin/gone"]), ["/admin/gone"]);
});
