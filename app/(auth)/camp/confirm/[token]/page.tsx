import type { Metadata } from "next";
import CampConfirmation from "./CampConfirmation";

export const metadata: Metadata = { title: "Olympiad Camp invitation", robots: { index: false, follow: false } };

/** The private link in a camp invitation e-mail: APP_URL + /camp/confirm/<code> (no sign-in). */
export default function CampConfirmationPage() {
  return <CampConfirmation />;
}
