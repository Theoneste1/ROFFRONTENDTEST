// Communication Groups (owner 2026-12-13): the website's rules and the group links of notifications.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  avatarUserOf, emailProblem, fileProblem, fileSize, groupHref, groupScopes, groupTabs, groupsNavVisible, messageProblem, tabFrom,
} from "../lib/communication-groups/rules.ts";
import { resolveLink, isDeepLinkPath } from "../lib/notifications/links.ts";
import { KNOWN_FEATURES } from "../lib/api/capabilities.ts";
import { ADMIN_COMMUNICATION_GROUPS, MENTOR_COMMUNICATION_GROUPS, STUDENT_COMMUNICATION_GROUPS, TEACHER_COMMUNICATION_GROUPS } from "../lib/auth/navigation.ts";

const detection = (features) => ({ kind: "new", schemaVersion: 1, features: new Set(features) });

test("the feature is known; the menu item exists in every portal and shows only with the feature", () => {
  assert.ok(KNOWN_FEATURES.includes("communicationGroups"));
  assert.deepEqual([ADMIN_COMMUNICATION_GROUPS, MENTOR_COMMUNICATION_GROUPS, TEACHER_COMMUNICATION_GROUPS, STUDENT_COMMUNICATION_GROUPS].map((n) => n.href),
    ["/admin/communication-groups", "/mentor/communication-groups", "/teacher/communication-groups", "/student/communication-groups"]);
  assert.equal(groupsNavVisible(null), false);
});

test("lists: every group only for administrators; my groups and groups I manage for everyone", () => {
  assert.deepEqual(groupScopes(true).map((s) => s.value), ["all", "mine", "managed"]);
  assert.deepEqual(groupScopes(false).map((s) => s.value), ["mine", "managed"]);
});

test("a group's sections follow the access: emails, reports and settings only when allowed; the tab falls back to the overview", () => {
  const member = { moderate: false, emailHistory: false, manage: false, archive: false };
  assert.deepEqual(groupTabs(member).map((t) => t.value), ["overview", "discussions", "members", "announcements"]);
  const admin = { moderate: true, emailHistory: true, manage: true, archive: false };
  assert.deepEqual(groupTabs(admin, 2).map((t) => t.label), ["Overview", "Discussions", "Members", "Announcements", "Emails", "Reports (2)", "Settings"]);
  assert.equal(tabFrom("emails", groupTabs(member)), "overview");
  assert.equal(tabFrom("members", groupTabs(member)), "members");
  assert.equal(tabFrom(null, groupTabs(member)), "overview");
});

test("messages and e-mails: plain reasons before sending", () => {
  assert.equal(messageProblem("   "), "Write a message first.");
  assert.match(messageProblem("x".repeat(5001)), /at most 5000 characters/);
  assert.equal(messageProblem("Hello"), null);
  assert.equal(emailProblem("", "Hello all", 3), "Write a subject.");
  assert.equal(emailProblem("Hi", "Hey", 3), "Write the message (at least 5 characters).");
  assert.equal(emailProblem("Hi", "Hello all", 0), "Choose at least one member, or send to everyone.");
  assert.equal(emailProblem("Hi", "Hello all", 1), null);
});

test("files: empty or too large are refused with their name; sizes are readable", () => {
  assert.match(fileProblem({ name: "a.pdf", size: 0 }), /"a\.pdf" is empty/);
  assert.match(fileProblem({ name: "big.pdf", size: 11 * 1024 * 1024 }), /larger than 10 MB/);
  assert.equal(fileProblem({ name: "ok.pdf", size: 1000 }), null);
  assert.match(fileProblem({ name: "pic.png", size: 3 * 1024 * 1024 }, 2 * 1024 * 1024), /larger than 2 MB/);
  assert.equal(fileSize(1536 * 1024), "1.5 MB");
  assert.equal(fileSize(10), "1 KB");
});

test("a member's avatar: initials from the display name, the picture through the group", () => {
  assert.deepEqual(avatarUserOf({ id: "u1", username: "aline", displayName: "Aline U.", avatarUrl: "/api/v1/communication-groups/g/members/u1/avatar?v=f" }),
    { id: "u1", username: "aline", firstName: "Aline", lastName: "U.", avatarUrl: "/api/v1/communication-groups/g/members/u1/avatar?v=f" });
});

test("group notifications open the group page in every portal, teachers included, with the section", () => {
  assert.equal(resolveLink("/communication-groups/g1", "STUDENT"), "/student/communication-groups/g1");
  assert.equal(resolveLink("/communication-groups/g1?tab=discussions", "TEACHER"), "/teacher/communication-groups/g1?tab=discussions");
  assert.equal(resolveLink("/communication-groups/g1?tab=announcements", "HEAD_COACH"), "/mentor/communication-groups/g1?tab=announcements");
  assert.equal(resolveLink("/communication-groups/g1?tab=reports", "ADMIN"), "/admin/communication-groups/g1?tab=reports");
  assert.equal(resolveLink("/communication-groups/g1?tab=<script>", "ADMIN"), "/admin/communication-groups/g1");
  assert.equal(resolveLink("/communication-groups/g1", null), null);
  assert.equal(groupHref("/student", "g1", "members"), "/student/communication-groups/g1?tab=members");
  assert.equal(isDeepLinkPath("/communication-groups/g1"), true);
});
