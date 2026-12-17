import type { Metadata } from "next";
import RegisterHub from "./RegisterHub";
import { joinRoleOf } from "@/lib/accounts/join-role";

export const metadata: Metadata = { title: "Create your account" };

/**
 * The one public registration page (owner 2026-12-17): choose Student, Teacher or Coach, then that role's form.
 * `?as=student|teacher|coach` opens a role's form directly (read here on the server, so the page is rendered once and
 * hydrated). /register/teacher and /apply lead here.
 */
export default async function RegisterPage({ searchParams }: PageProps<"/register">) {
  const { as } = await searchParams;
  return <RegisterHub initialRole={joinRoleOf(as)} />;
}
