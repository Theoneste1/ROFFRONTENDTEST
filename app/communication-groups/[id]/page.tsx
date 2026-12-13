import type { Metadata } from "next";
import { Suspense } from "react";
import DeepLinkRedirect from "@/app/components/notifications/DeepLinkRedirect";
import { LoadingBlock } from "@/app/components/ui/feedback";

export const metadata: Metadata = { title: "Opening…" };

/** Role-neutral group link (notifications, e-mails): redirects to the group page of the signed-in role's portal. */
export default function GroupDeepLinkPage() {
  return (
    <Suspense fallback={<LoadingBlock />}>
      <DeepLinkRedirect />
    </Suspense>
  );
}
