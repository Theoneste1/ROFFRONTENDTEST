"use client";

/** /admin|/mentor/competitions: on to Registrations when permitted, else Resources. */
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "@/lib/auth/session";
import { REGISTRATIONS_MANAGE, REGISTRATIONS_VIEW } from "@/lib/competitions/rules";
import { LoadingBlock } from "@/app/components/ui/feedback";

export default function CompetitionsHome({ portal }: { portal: "/admin" | "/mentor" }) {
  const { can, permissionsStatus } = useSession();
  const router = useRouter();
  const ready = permissionsStatus !== "loading";
  const registrations = can(REGISTRATIONS_VIEW) || can(REGISTRATIONS_MANAGE) || permissionsStatus === "error";
  useEffect(() => {
    if (ready) router.replace(`${portal}/competitions/${registrations ? "registrations" : "resources"}`);
  }, [ready, registrations, portal, router]);
  return <LoadingBlock />;
}
