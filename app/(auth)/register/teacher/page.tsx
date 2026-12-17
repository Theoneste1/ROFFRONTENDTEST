import { redirect } from "next/navigation";
import { joinHref } from "@/lib/accounts/join-role";

/**
 * The former teacher registration address (links shared with schools keep working): the teacher form on the one
 * registration page (/register, owner 2026-12-17). The form itself is ./TeacherRegisterForm, shown there.
 */
export default function TeacherRegisterPage() {
  redirect(joinHref("teacher"));
}
