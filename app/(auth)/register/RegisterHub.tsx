"use client";

/**
 * The one public registration page (/register, owner 2026-12-17). "I am registering as a" (app/components/auth/AuthUi →
 * JoinSwitch) first; choosing shows that role's existing form under it on the same page — nothing is sent until the form
 * itself is submitted:
 *
 * - Student: RegisterForm (POST /auth/register/student).
 * - Teacher: TeacherRegisterForm (POST /auth/register/teacher) on a backend with `teacherSelfRegistration`; otherwise
 *   how teachers join (ApplyForm `teacher`).
 * - Coach: the coach application (ApplyForm, POST /mentor-requests).
 *
 * The address follows the choice (/register?as=student|teacher|coach, also where the old /register/teacher and /apply
 * links lead), so a role's form can be linked to, and Back returns to the previous choice. Changing the role after
 * typing into the form asks first, since only one form is on the page (the forms share field ids) and the other
 * clears what was typed; nothing is ever carried from one form into another.
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import RegisterForm from "./RegisterForm";
import TeacherRegisterForm from "./teacher/TeacherRegisterForm";
import ApplyForm from "../apply/ApplyForm";
import { JoinSwitch, RegisterHubContext, SignInInstead, type RegisterHubState } from "@/app/components/auth/AuthUi";
import { joinHref, joinRoleOf, type JoinRole } from "@/lib/accounts/join-role";
import { hasFeature } from "@/lib/api/capabilities";
import { useBackendCapabilities } from "@/lib/queries/capabilities";

export default function RegisterHub({ initialRole }: { initialRole: JoinRole | null }) {
  const [role, setRole] = useState<JoinRole | null>(initialRole);
  const [pending, setPending] = useState<JoinRole | null>(null);
  // Something was typed, chosen or dropped into the open form.
  const [dirty, setDirty] = useState(false);

  const showRole = useCallback((next: JoinRole | null) => {
    setRole(next);
    setPending(null);
    setDirty(false);
  }, []);

  // A link to /register?as=… from inside the page renders it again with new props: follow them.
  const [shownFor, setShownFor] = useState(initialRole);
  if (shownFor !== initialRole) {
    setShownFor(initialRole);
    showRole(initialRole);
  }
  // Back / Forward between choices.
  useEffect(() => {
    const onPop = () => showRole(joinRoleOf(new URLSearchParams(window.location.search).get("as")));
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [showRole]);

  const show = useCallback(
    (next: JoinRole) => {
      showRole(next);
      window.history.pushState(null, "", joinHref(next));
    },
    [showRole],
  );

  const state = useMemo<RegisterHubState>(
    () => ({
      role,
      pending,
      choose: (next) => (next === role ? setPending(null) : dirty ? setPending(next) : show(next)),
      confirm: () => pending && show(pending),
      cancel: () => setPending(null),
    }),
    [role, pending, dirty, show],
  );
  const started = () => !dirty && setDirty(true);

  return (
    <RegisterHubContext.Provider value={state}>
      {role === null ? (
        <div className="space-y-6" data-testid="register-choose">
          <JoinSwitch active={null} />
          <p className="text-sm text-slate-600">
            Registering a school for the ROC 2027 competition? That is a separate form:{" "}
            <Link href="/competitions/register" className="font-semibold text-brand hover:underline">ROC 2027 registration</Link>.
          </p>
          <SignInInstead />
        </div>
      ) : (
        // Typing, choosing or dropping a picture marks the open form as started (see `choose`).
        <div key={role} onInput={started} onChange={started} data-testid={`register-${role}`}>
          <RoleForm role={role} />
        </div>
      )}
    </RegisterHubContext.Provider>
  );
}

function RoleForm({ role }: { role: JoinRole }) {
  const detection = useBackendCapabilities().detection;
  if (role === "student") return <RegisterForm />;
  if (role === "coach") return <ApplyForm teacher={false} />;
  // A backend that answered without teacher self-registration: how teachers join. Still checking (or no answer): the
  // teacher form, which waits for the answer and offers a retry.
  const known = !!detection && detection.state !== "UNKNOWN";
  return known && !hasFeature(detection, "teacherSelfRegistration") ? <ApplyForm teacher /> : <TeacherRegisterForm />;
}
