"use client";

/** The light public header of the competition pages (owner 2026-12-22): the ROF logo → home, then Sign in or "Open my LMS". */
import Image from "next/image";
import Link from "next/link";
import { useOptionalSession } from "@/lib/auth/session";

export default function PublicCompetitionsHeader() {
  const session = useOptionalSession();
  const signedIn = session?.status === "authenticated";
  return (
    <header className="border-b border-gray-200 bg-white">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <Link href="/" className="inline-flex items-center gap-3 rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-brand" aria-label="ROF LMS home page">
          <Image src="/logo.png" alt="" width={80} height={80} className="h-10 w-10 rounded-lg" priority />
          <span className="leading-tight">
            <span className="block text-base font-bold text-brand">ROF Competitions</span>
            <span className="hidden text-xs text-gray-600 sm:block">Rwanda Olympiad Foundation</span>
          </span>
        </Link>
        <Link href={signedIn ? "/" : "/login"} className="inline-flex min-h-10 items-center rounded-lg bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-dark">
          {signedIn ? "Open my LMS" : "Sign in"}
        </Link>
      </div>
    </header>
  );
}
