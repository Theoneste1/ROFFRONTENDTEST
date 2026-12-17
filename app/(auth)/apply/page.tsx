import { redirect } from "next/navigation";
import { joinHref } from "@/lib/accounts/join-role";

/**
 * The former coach application address (links shared with coaches keep working): /apply → the coach form,
 * /apply?as=teacher → the teacher form, on the one registration page (/register, owner 2026-12-17). The form itself is
 * ./ApplyForm, shown there.
 */
export default async function ApplyPage({ searchParams }: PageProps<"/apply">) {
  const { as } = await searchParams;
  redirect(joinHref(as === "teacher" ? "teacher" : "coach"));
}
