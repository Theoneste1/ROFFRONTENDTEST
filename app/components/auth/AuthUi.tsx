"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { ChevronDown, GraduationCap, Presentation, Trophy } from "lucide-react";
import { Button } from "@/app/components/ui/form";
import { joinHref, type JoinRole } from "@/lib/accounts/join-role";

/**
 * Shared pieces of the sign-in and account pages (inside app/components/shell/AuthShell): the page heading, and on the
 * one registration page (/register, owner 2026-12-17) the "I am registering as a" list that chooses the form.
 */

/** Title and short explanation at the top of every auth page (sign in, the registration forms, account pages). */
export function AuthHeading({ title, subtitle, eyebrow }: { title: ReactNode; subtitle?: ReactNode; eyebrow?: string }) {
  return (
    <div>
      {eyebrow && <p className="mb-2 text-xs font-semibold uppercase tracking-[0.18em] text-brand">{eyebrow}</p>}
      <h1 className="text-[26px] font-extrabold leading-tight tracking-tight text-slate-900 sm:text-[30px]">{title}</h1>
      {subtitle && <p className="mt-2 text-[15px] leading-relaxed text-slate-600">{subtitle}</p>}
    </div>
  );
}

export type { JoinRole } from "@/lib/accounts/join-role";

/** The roles of "I am registering as a", in order, with who each is for. */
export const JOIN_ROLES: readonly { role: JoinRole; label: string; description: string; icon: typeof GraduationCap }[] = [
  { role: "student", label: "Student", description: "I am a primary or secondary school learner.", icon: GraduationCap },
  { role: "teacher", label: "Teacher", description: "I teach at a school and want to follow my students.", icon: Presentation },
  { role: "coach", label: "Coach", description: "I want to mentor ROF students in a subject.", icon: Trophy },
];

const labelOf = (role: JoinRole) => JOIN_ROLES.find((r) => r.role === role)!.label;

/**
 * The registration page's state (app/(auth)/register/RegisterHub): the chosen role, and a switch waiting for the
 * person to confirm because they already typed into the open form (`pending`).
 */
export interface RegisterHubState {
  role: JoinRole | null;
  pending: JoinRole | null;
  choose: (role: JoinRole) => void;
  confirm: () => void;
  cancel: () => void;
}
export const RegisterHubContext = createContext<RegisterHubState | null>(null);

/**
 * The top of the registration page: the heading and "I am registering as a" (a list with a line on who each role is
 * for). Choosing shows that role's form under it on the same page; nothing is sent. Outside the page's state (never on
 * /register itself) choosing opens /register?as=<role>.
 */
export function JoinSwitch({ active }: { active: JoinRole | null }) {
  const hub = useContext(RegisterHubContext);
  const router = useRouter();
  const choose = hub?.choose ?? ((role: JoinRole) => router.push(joinHref(role)));
  return (
    <div className="space-y-5" data-testid="join-switch">
      <AuthHeading title="Create your ROF LMS account" subtitle="Choose who you are. The right form appears below." />
      <RoleSelect value={active} onChange={choose} />
      {hub?.pending && hub.role && <SwitchConfirm from={hub.role} to={hub.pending} onConfirm={hub.confirm} onCancel={hub.cancel} />}
    </div>
  );
}

/** An accessible single-choice list (button + listbox): arrow keys, Home / End, Enter or Space, Escape, a click outside closes it. */
function RoleSelect({ value, onChange }: { value: JoinRole | null; onChange: (role: JoinRole) => void }) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const wrap = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const current = JOIN_ROLES.find((r) => r.role === value);

  useEffect(() => {
    if (!open) return;
    list.current?.focus();
    const outside = (e: PointerEvent) => {
      if (!wrap.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [open]);

  const openList = () => {
    setActive(Math.max(0, JOIN_ROLES.findIndex((r) => r.role === value)));
    setOpen(true);
  };
  const close = () => {
    setOpen(false);
    button.current?.focus();
  };
  const pick = (role: JoinRole) => {
    close();
    if (role !== value) onChange(role);
  };

  const onListKey = (e: KeyboardEvent<HTMLUListElement>) => {
    const last = JOIN_ROLES.length - 1;
    if (e.key === "ArrowDown") setActive((i) => Math.min(last, i + 1));
    else if (e.key === "ArrowUp") setActive((i) => Math.max(0, i - 1));
    else if (e.key === "Home") setActive(0);
    else if (e.key === "End") setActive(last);
    else if (e.key === "Enter" || e.key === " ") pick(JOIN_ROLES[active].role);
    else if (e.key === "Escape") close();
    else if (e.key === "Tab") setOpen(false);
    else return;
    if (e.key !== "Tab") e.preventDefault();
  };

  return (
    <div ref={wrap} className="relative">
      <span id={`${id}-label`} className="mb-2 block text-[15px] font-semibold text-slate-900">I am registering as a</span>
      <button
        ref={button}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? `${id}-list` : undefined}
        aria-labelledby={`${id}-label ${id}-value`}
        onClick={() => (open ? setOpen(false) : openList())}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            openList();
          }
        }}
        className={`flex min-h-14 w-full items-center gap-3 rounded-xl border-2 bg-white px-4 py-2 text-left text-base transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/30 ${
          current ? "border-brand font-bold text-slate-900" : "border-slate-300 font-semibold text-slate-600 hover:border-slate-400"
        }`}
        data-testid="role-select"
      >
        {current && <RoleIcon icon={current.icon} />}
        <span id={`${id}-value`}>{current ? current.label : "Choose your role"}</span>
        <ChevronDown className={`ml-auto h-5 w-5 flex-shrink-0 text-slate-500 transition-transform ${open ? "rotate-180" : ""}`} aria-hidden="true" />
      </button>
      {open && (
        <ul
          ref={list}
          id={`${id}-list`}
          role="listbox"
          tabIndex={-1}
          aria-labelledby={`${id}-label`}
          aria-activedescendant={`${id}-option-${active}`}
          onKeyDown={onListKey}
          className="absolute inset-x-0 top-full z-20 mt-2 rounded-xl bg-white p-1.5 shadow-[0_12px_32px_-8px_rgba(16,24,40,0.22)] ring-1 ring-slate-200 focus:outline-none"
          data-testid="role-options"
        >
          {JOIN_ROLES.map((r, i) => (
            <li
              key={r.role}
              id={`${id}-option-${i}`}
              role="option"
              aria-selected={r.role === value}
              onPointerEnter={() => setActive(i)}
              onClick={() => pick(r.role)}
              className={`flex cursor-pointer items-start gap-3 rounded-lg p-3 ${i === active ? "bg-brand/[0.07]" : ""}`}
              data-testid={`role-option-${r.role}`}
            >
              <RoleIcon icon={r.icon} />
              <span className="min-w-0">
                <span className="block text-[15px] font-bold text-slate-900">{r.label}</span>
                <span className="block text-[13px] leading-snug text-slate-600">{r.description}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function RoleIcon({ icon: Icon }: { icon: typeof GraduationCap }) {
  return (
    <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg bg-brand/10 text-brand">
      <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
    </span>
  );
}

/** Switching away from a form already typed into: what was typed is cleared, so the person confirms first. */
function SwitchConfirm({ from, to, onConfirm, onCancel }: { from: JoinRole; to: JoinRole; onConfirm: () => void; onCancel: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => box.current?.querySelector<HTMLButtonElement>("button")?.focus(), [to]);
  return (
    <div ref={box} role="group" aria-label="Change the account type" className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-slate-800" data-testid="role-switch-confirm">
      <p>
        You have started filling in the {labelOf(from)} form. If you change to {labelOf(to)}, what you typed is cleared. Nothing has been sent.
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button type="button" variant="brand" className="py-2" onClick={onConfirm} data-testid="role-switch-yes">
          Change to {labelOf(to)}
        </Button>
        <Button type="button" variant="outline" className="py-2" onClick={onCancel} data-testid="role-switch-no">
          Keep the {labelOf(from)} form
        </Button>
      </div>
    </div>
  );
}

/** Built-in "Before you start" for each role (owner 2026-12-17), above the administrators' own instructions (Admin → Forms). */
const BEFORE_YOU_START: Record<JoinRole, { intro: string; items: string[] }> = {
  student: {
    intro: "Create your free student account. Have these ready:",
    items: [
      "your date of birth and your grade",
      "your school (find it by province, district and sector)",
      "the phone number of a parent or close family member",
      "a username and password you will remember: you sign in with them",
    ],
  },
  teacher: {
    intro:
      "If your school is in the list, your teacher account is created as soon as you finish and is linked to your school. If it is not listed, choose “My school is not listed”: an administrator reviews your application first. Have these ready:",
    items: [
      "your phone number and e-mail address",
      "your position at the school and the subjects you are interested in",
      "your school (find it by province, district and sector)",
    ],
  },
  coach: {
    intro:
      "Coaches mentor ROF students. The ROF Head Coach or an administrator reviews every application; your account is created once it is approved. Have these ready:",
    items: [
      "your occupation and your highest level of education",
      "the subjects you would like to coach",
      "a few words about your expertise and experience",
    ],
  },
};

export function RoleInstructions({ role }: { role: JoinRole }) {
  const { intro, items } = BEFORE_YOU_START[role];
  return (
    <div className="rounded-lg border-l-4 border-brand bg-brand/[0.05] px-4 py-3.5 text-sm leading-relaxed text-slate-800" data-testid="role-instructions">
      <p className="font-semibold text-slate-900">Before you start</p>
      <p className="mt-1">{intro}</p>
      <ul className="mt-1.5 list-disc space-y-0.5 pl-5">
        {items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </div>
  );
}

/** "Already have an account? Sign in" under the registration forms. */
export function SignInInstead() {
  return (
    <p className="text-center text-sm text-slate-700">
      Already have an account?{" "}
      <Link href="/login" className="font-semibold text-brand underline-offset-2 hover:underline">
        Sign in
      </Link>
    </p>
  );
}
