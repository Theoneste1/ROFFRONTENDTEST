// Competitions (2026-12-08): lib/competitions/rules.ts — gating, navigation, home menu, slugs.
import { test } from "node:test";
import assert from "node:assert/strict";
import { KNOWN_FEATURES } from "../lib/api/capabilities.ts";
import { ADMIN_COMPETITIONS, MENTOR_COMPETITIONS, STUDENT_COMPETITIONS, TEACHER_COMPETITIONS } from "../lib/auth/navigation.ts";
import { SIDEBAR_CATALOGUE, effectiveHidden, withoutHidden } from "../lib/navigation/sidebar-visibility.ts";
import { postLoginPath } from "../lib/auth/roles.ts";
import {
  CATEGORY_LABEL, CATEGORY_SLUG, COUNT_LABEL, COUNTS_HELP, COUNTS_TITLE, RESOURCES_MANAGE, RESOURCES_VIEW, REGISTRATIONS_MANAGE, REGISTRATIONS_VIEW,
  RESOURCE_TYPE_LABEL, categoryFromSlug, competitionsSupported, homeCompetitionLinks, homeResourceLinks, publicResourcesSupported, resourcesDestination, signInForResources, slugOf, statusReasonRequired,
  visibleCompetitionChildren,
} from "../lib/competitions/rules.ts";

const NEW = { state: "NEW", schemaVersion: 1, features: ["competitions"], roles: [] };
const NEW_WITHOUT = { state: "NEW", schemaVersion: 1, features: ["campInvitations"], roles: [] };
const LEGACY = { state: "LEGACY" };
const UNKNOWN = { state: "UNKNOWN", reason: "timeout" };
const ALL = new Set([REGISTRATIONS_VIEW, REGISTRATIONS_MANAGE, RESOURCES_VIEW, RESOURCES_MANAGE]);

test("the feature is known; only a NEW backend listing it supports Competitions", () => {
  assert.ok(KNOWN_FEATURES.includes("competitions"));
  assert.equal(competitionsSupported(NEW), true);
  for (const d of [NEW_WITHOUT, LEGACY, UNKNOWN, undefined, null]) assert.equal(competitionsSupported(d), false);
});

test("no Competitions UI without the backend feature: no menus in any portal and no home-page entry", () => {
  for (const d of [NEW_WITHOUT, LEGACY, UNKNOWN, undefined]) {
    for (const portal of ["/admin", "/mentor", "/student", "/teacher"]) assert.deepEqual(visibleCompetitionChildren(portal, d, ALL), [], `${portal} ${d?.state}`);
    assert.deepEqual(homeCompetitionLinks(d), []);
  }
});

test("staff portals: Registrations and Resources follow their view or manage permission", () => {
  const hrefs = (portal, perms) => visibleCompetitionChildren(portal, NEW, perms).map((c) => c.href);
  assert.deepEqual(hrefs("/admin", ALL), ["/admin/competitions/registrations", "/admin/competitions/resources"]);
  // Head Coach / ROF Staff defaults: registrations.view, resources.view and .manage.
  assert.deepEqual(hrefs("/mentor", new Set([REGISTRATIONS_VIEW, RESOURCES_VIEW, RESOURCES_MANAGE])), ["/mentor/competitions/registrations", "/mentor/competitions/resources"]);
  // A coach (MENTOR): resources.view only — browse.
  assert.deepEqual(hrefs("/mentor", new Set([RESOURCES_VIEW])), ["/mentor/competitions/resources"]);
  // Manage without view still shows the page.
  assert.deepEqual(hrefs("/admin", new Set([REGISTRATIONS_MANAGE])), ["/admin/competitions/registrations"]);
  // Nothing held, or permissions not known yet: the group is hidden.
  assert.deepEqual(hrefs("/mentor", new Set(["courses.view"])), []);
  assert.deepEqual(hrefs("/admin", null), []);
});

test("student and teacher portals: Primary School, Juniors and Seniors with competitions.resources.view", () => {
  for (const portal of ["/student", "/teacher"]) {
    const items = visibleCompetitionChildren(portal, NEW, new Set([RESOURCES_VIEW]));
    assert.deepEqual(items.map((i) => i.label), ["Primary School", "Juniors", "Seniors"]);
    assert.deepEqual(items.map((i) => i.href), [`${portal}/competitions/resources/primary`, `${portal}/competitions/resources/juniors`, `${portal}/competitions/resources/seniors`]);
    assert.deepEqual(visibleCompetitionChildren(portal, NEW, new Set()), []);
  }
});

test("Sidebar Menu Management: the Competitions group is in every catalogue and can be hidden per role", () => {
  for (const [portal, nav] of [["/admin", ADMIN_COMPETITIONS], ["/mentor", MENTOR_COMPETITIONS], ["/student", STUDENT_COMPETITIONS], ["/teacher", TEACHER_COMPETITIONS]]) {
    assert.equal(nav.label, "Competitions");
    assert.equal(nav.href, `${portal}/competitions`);
    const entry = SIDEBAR_CATALOGUE[portal].find((i) => i.href === nav.href);
    assert.ok(entry, `${portal}: Competitions is not in the catalogue`);
    assert.equal(entry.label, "Competitions");
    assert.deepEqual(withoutHidden([nav], effectiveHidden([nav.href], portal)), []);
  }
});

test("home menu: Competitions has Register and Check; Resources is its own item with the three categories (owner 2026-12-29)", () => {
  const PUBLIC = { ...NEW, features: [...NEW.features, "competitionPublicResources"] };
  assert.equal(publicResourcesSupported(NEW), false);
  assert.equal(publicResourcesSupported(PUBLIC), true);
  assert.deepEqual(homeCompetitionLinks(PUBLIC), [
    { href: "/competitions/register", label: "Register your school" },
    { href: "/competitions/check", label: "Check registered schools" },
  ]);
  assert.deepEqual(homeResourceLinks(PUBLIC), [
    { href: "/competitions/resources?category=primary", label: "Primary School" },
    { href: "/competitions/resources?category=juniors", label: "Juniors" },
    { href: "/competitions/resources?category=seniors", label: "Seniors" },
  ]);
  // Sign in required (under a heading) until the backend has the public library; nothing without competitions.
  assert.deepEqual(homeResourceLinks(NEW).map((l) => l.group), ["Sign in required", "Sign in required", "Sign in required"]);
});

test("category slugs ↔ categories, and the labels of the contract", () => {
  assert.deepEqual(CATEGORY_SLUG, { PRIMARY: "primary", JUNIOR: "juniors", SENIOR: "seniors" });
  assert.deepEqual(CATEGORY_LABEL, { PRIMARY: "Primary School", JUNIOR: "Juniors", SENIOR: "Seniors" });
  for (const c of ["PRIMARY", "JUNIOR", "SENIOR"]) assert.equal(categoryFromSlug(slugOf(c)), c);
  assert.equal(categoryFromSlug(" Juniors "), "JUNIOR");
  for (const bad of ["junior", "JUNIOR", "", null, undefined, "../x"]) assert.equal(categoryFromSlug(bad), null, String(bad));
  assert.deepEqual(RESOURCE_TYPE_LABEL, { MODEL_QUESTIONS: "Model Questions", PAST_PAPER: "Past Paper", OTHER: "Other Competition Resources" });
});

test("student numbers are labelled as estimates (amendment B)", () => {
  assert.equal(COUNTS_TITLE, "Estimated number of students");
  assert.equal(COUNTS_HELP, "An estimate is fine — you can tell us the final number later");
  assert.deepEqual(Object.values(COUNT_LABEL), ["Estimated students in P4–P6", "Estimated students in S1–S3", "Estimated students in S4–S5"]);
});

test("/competitions/resources: signed in → the portal's page of that category; signed out → the public library, or sign in, then back", () => {
  assert.equal(resourcesDestination("STUDENT", "/student", "juniors"), "/student/competitions/resources/juniors");
  assert.equal(resourcesDestination("TEACHER", "/teacher", "seniors"), "/teacher/competitions/resources/seniors");
  assert.equal(resourcesDestination("HEAD_COACH", "/mentor", "primary"), "/mentor/competitions/resources?category=primary");
  assert.equal(resourcesDestination("ADMIN", "/admin", "nonsense"), "/admin/competitions/resources?category=primary");
  assert.equal(resourcesDestination(null, null, "juniors", true), "/competitions/resources/juniors");   // signed out: the public library (owner 2026-12-08)
  assert.equal(resourcesDestination(null, null, "nonsense", true), "/competitions/resources/primary");
  assert.equal(resourcesDestination(null, null, "juniors"), "/login?next=%2Fcompetitions%2Fresources%3Fcategory%3Djuniors");   // a backend without it: sign in
  assert.equal(resourcesDestination("STUDENT", "/student", "juniors", true), "/student/competitions/resources/juniors");   // signed in: unchanged
  assert.equal(signInForResources("SENIOR"), "/login?next=%2Fcompetitions%2Fresources%3Fcategory%3Dseniors");
  // After signing in, that link is honoured (it then sends the person to their own portal).
  assert.equal(postLoginPath("STUDENT", "/competitions/resources?category=juniors"), "/competitions/resources?category=juniors");
  assert.equal(postLoginPath("STUDENT", "/competitions/register"), "/student/dashboard");
});

test("a status change needs a reason except to Under review or Approved", () => {
  assert.equal(statusReasonRequired("UNDER_REVIEW"), false);
  assert.equal(statusReasonRequired("APPROVED"), false);
  for (const s of ["SUBMITTED", "NEEDS_CORRECTION", "REJECTED", "WITHDRAWN"]) assert.equal(statusReasonRequired(s), true, s);
});
