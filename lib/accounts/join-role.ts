/**
 * The kinds of account anyone can create on the one registration page (/register, owner 2026-12-17): the only public
 * registrations are POST /auth/register/student, POST /auth/register/teacher and POST /mentor-requests. The choice only
 * decides which form is shown; each form's own endpoint decides what is created (the backend refuses a role sent with a
 * request). Head Coach, ROF Staff, Administrator and Super Admin accounts are never created here.
 */
export type JoinRole = "student" | "teacher" | "coach";

export const JOIN_ROLE_VALUES: readonly JoinRole[] = ["student", "teacher", "coach"];

/** `?as=` of /register → the role (anything else, or several values: none chosen yet). */
export function joinRoleOf(value: string | string[] | null | undefined): JoinRole | null {
  return typeof value === "string" && (JOIN_ROLE_VALUES as readonly string[]).includes(value) ? (value as JoinRole) : null;
}

/** Where a role's form is: /register?as=<role>. */
export const joinHref = (role: JoinRole) => `/register?as=${role}`;
