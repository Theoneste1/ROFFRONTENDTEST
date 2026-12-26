import type { Metadata } from "next";
import PermissionsGate from "@/app/components/auth/PermissionsGate";
import ParentalFormFile from "@/app/components/camp-invitations/ParentalFormFile";

export const metadata: Metadata = { title: "Parental form" };

/** A student's uploaded parental release form, opened from the December Camp report (owner 2026-12-26). */
export default async function ParentalFormFilePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <PermissionsGate>
      <ParentalFormFile id={id} />
    </PermissionsGate>
  );
}
