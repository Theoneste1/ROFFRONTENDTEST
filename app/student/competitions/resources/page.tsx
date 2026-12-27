"use client";

/**
 * Competition resources: the student's own category (owner 2026-12-27: Juniors open on the Juniors resources, Seniors
 * on the Seniors'; studentCategory). The other categories stay one tab away.
 */
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "@/lib/auth/session";
import { slugOf, studentCategory } from "@/lib/competitions/rules";
import { LoadingBlock } from "@/app/components/ui/feedback";

export default function StudentCompetitionResourcesPage() {
  const { user, status } = useSession();
  const router = useRouter();
  const ready = status !== "loading";
  useEffect(() => {
    if (ready) router.replace(`/student/competitions/resources/${slugOf(studentCategory(user))}`);
  }, [ready, user, router]);
  return <LoadingBlock label="Opening your resources…" />;
}
