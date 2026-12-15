import type { Metadata } from "next";
import { Suspense } from "react";
import GoogleContactsClient from "./GoogleContactsClient";

export const metadata: Metadata = { title: "Google Contacts" };

export default function Page() {
  return <Suspense><GoogleContactsClient /></Suspense>;
}
