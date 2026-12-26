"use client";

/**
 * Role-neutral December Camp file links (owner 2026-12-26), as written into reports and their downloads:
 * `/camp-files/<kind>/<id>?report=<report>` → the same page in the signed-in role's portal (Administrators, Coaches
 * and Head Coaches, Teachers). Signed out: sign in, then back here. Students: a short explanation.
 */
import { useEffect } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useSession } from "@/lib/auth/session";
import { portalPrefix } from "@/lib/auth/role-rules";
import { LoadingBlock } from "@/app/components/ui/feedback";
import PublicCard from "@/app/components/shell/PublicCard";

/** The portal page of a camp-file link for a role, or null (no such page for that role). */
export function campFileTarget(pathname: string, search: string, role: string | null | undefined): string | null {
  const prefix = portalPrefix(role);
  if (!prefix || !["/admin", "/mentor", "/teacher"].includes(prefix)) return null;
  const m = pathname.match(/^\/camp-files\/(parental-form|letter)\/([\w-]{1,64})\/?$/);
  return m ? `${prefix}/camp-files/${m[1]}/${m[2]}${search ? `?${search}` : ""}` : null;
}

export default function CampFileRedirect() {
  const session = useSession();
  const router = useRouter();
  const pathname = usePathname();
  const search = useSearchParams().toString();
  const role = session.status === "authenticated" ? session.role : null;
  const target = role ? campFileTarget(pathname, search, role) : null;

  useEffect(() => {
    if (session.status === "unauthenticated") {
      const full = search ? `${pathname}?${search}` : pathname;
      router.replace(`/login?next=${encodeURIComponent(full)}`);
      return;
    }
    if (target) router.replace(target);
  }, [session.status, target, pathname, search, router]);

  if (role && !target) {
    return (
      <PublicCard>
        <h1 className="text-lg font-bold text-gray-900">This file is not available</h1>
        <p className="mt-2 text-sm text-gray-700">Camp files open from a December Camp report shared with you. Ask the Rwanda Olympiad Foundation team if you need this file.</p>
      </PublicCard>
    );
  }
  return <LoadingBlock label="Opening…" />;
}
