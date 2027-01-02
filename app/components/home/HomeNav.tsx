"use client";

import { useEffect, useRef, useState } from "react";
import LogoLink from "@/app/components/shell/LogoLink";
import Image from "@/app/components/ui/Image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ChevronDown, Menu, X } from "lucide-react";
import { useSession } from "@/lib/auth/session";
import { portalHome } from "@/lib/auth/roles";
import { useBackendCapabilities } from "@/lib/queries/capabilities";
import { hasFeature } from "@/lib/api/capabilities";
import { homeCompetitionLinks, homeResourceLinks } from "@/lib/competitions/rules";

/** Owner 2026-12-29: Our community, Why join and Partners sit under one "About Us" menu. */
// "/#…" (owner 2027-01-02): the home page's sections, also from another public page (the Gallery).
const ABOUT_LINKS = [
  { href: "/#impact", label: "Our community" },
  { href: "/#why-join", label: "Why join" },
  { href: "/#partners", label: "Partners" },
];
const LINKS = [{ href: "/#contact", label: "Contact" }];
/** The Gallery (owner 2027-01-02): its own item, last — next to the Log in button. */
const GALLERY_LINK = { href: "/gallery", label: "Gallery" };

/**
 * Sticky public navigation: section links and sign in / join. Signed-in users
 * do not stay on the public homepage (owner decision, 2026-11-07): once the
 * session check confirms them they are sent to their portal, as on /login.
 */
export default function HomeNav() {
  const session = useSession();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const signedIn = session.status === "authenticated" && session.role;
  // Only the home page sends a signed-in user on to their portal; the Gallery stays open to everyone.
  const pathname = usePathname();
  const onHome = pathname === "/";
  useEffect(() => {
    if (onHome && session.status === "authenticated" && session.role) router.replace(portalHome(session.role));
  }, [onHome, session.status, session.role, router]);
  const solid = scrolled || open;
  // About Us (owner 2026-12-29), Competitions (2026-12-08) and Resources (owner 2026-12-29: its own item, easier to find): menus just before
  // Contact, only on a backend with the feature.
  const { detection } = useBackendCapabilities();
  const competitions = homeCompetitionLinks(detection);
  const resources = homeResourceLinks(detection);
  const dropdowns: DropdownMenu[] = [
    { key: "about", label: "About Us", links: ABOUT_LINKS },
    ...(competitions.length ? [{ key: "competitions", label: "Competitions", links: competitions }] : []),
    ...(resources.length ? [{ key: "resources", label: "Resources", links: resources }] : []),
  ];
  const gallery = hasFeature(detection, "gallery") ? [GALLERY_LINK] : [];
  // Owner 2027-01-02: Gallery sits last, next to the Log in button.
  const menu: (typeof LINKS[number] | DropdownMenu)[] = [...dropdowns, ...LINKS, ...gallery];

  return (
    <header className={`fixed inset-x-0 top-0 z-50 transition-colors duration-300 ${solid ? "bg-brand-950/95 shadow-lg backdrop-blur" : "bg-transparent"}`}>
      <nav className="mx-auto flex h-16 md:h-20 max-w-7xl items-center justify-between gap-6 px-4 sm:px-6 lg:px-8" aria-label="Main">
        <LogoLink testId="rof-logo-link" className="flex items-center gap-3 rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300">
          <Image src="/logo.png" alt="" width={44} height={44} className="h-10 w-10 md:h-11 md:w-11 rounded-full" priority />
          <span className="leading-tight text-white">
            <span className="block text-lg font-extrabold tracking-tight">ROF LMS</span>
            <span className="hidden sm:block lg:hidden xl:block whitespace-nowrap text-[11px] font-medium uppercase tracking-[0.18em] text-blue-100/80">Rwanda Olympiad Foundation</span>
          </span>
        </LogoLink>

        <ul className="hidden lg:flex items-center gap-5 xl:gap-8 whitespace-nowrap text-sm font-medium text-blue-50">
          {menu.map((l) =>
            "href" in l ? (
              <li key={l.href}>
                <a href={l.href} aria-current={pathname === l.href ? "page" : undefined} className={`rounded transition-colors hover:text-amber-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 ${pathname === l.href ? "text-amber-300" : ""}`}>
                  {l.label}
                </a>
              </li>
            ) : (
              <li key={l.key}>
                <CompetitionsMenu menu={l} />
              </li>
            ),
          )}
        </ul>

        <div className="hidden lg:flex flex-none items-center gap-3 whitespace-nowrap">
          {signedIn ? (
            <Link href={portalHome(session.role!)} className="rounded-md bg-amber-400 px-5 py-2.5 text-sm font-semibold text-brand-950 hover:bg-amber-300 transition-colors">
              My dashboard
            </Link>
          ) : (
            <>
              <Link href="/login" className="rounded-md px-5 py-2.5 text-sm font-semibold text-white ring-1 ring-white/40 hover:bg-white/10 transition-colors">
                Log in
              </Link>
              <Link href="/#join" className="rounded-md bg-amber-400 px-5 py-2.5 text-sm font-semibold text-brand-950 hover:bg-amber-300 transition-colors">
                Join the community
              </Link>
            </>
          )}
        </div>

        <button
          type="button"
          className="lg:hidden rounded-lg p-2 text-white hover:bg-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
          aria-label={open ? "Close menu" : "Open menu"}
          aria-expanded={open}
          aria-controls="home-mobile-menu"
          onClick={() => setOpen((o) => !o)}
        >
          {open ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
        </button>
      </nav>

      {open && (
        <div id="home-mobile-menu" className="lg:hidden border-t border-white/10 bg-brand-950 px-4 pb-6 pt-2">
          <ul className="space-y-1">
            {menu.map((l) =>
              "href" in l ? (
                <li key={l.href}>
                  <a href={l.href} onClick={() => setOpen(false)} className="block rounded-lg px-3 py-3 text-base font-medium text-blue-50 hover:bg-white/10">
                    {l.label}
                  </a>
                </li>
              ) : (
                <li key={l.key}>
                  <MobileCompetitions menu={l} onNavigate={() => setOpen(false)} />
                </li>
              ),
            )}
          </ul>
          <div className="mt-4 grid gap-3">
            {signedIn ? (
              <Link href={portalHome(session.role!)} className="rounded-md bg-amber-400 px-5 py-3 text-center font-semibold text-brand-950">
                My dashboard
              </Link>
            ) : (
              <>
                <Link href="/login" className="rounded-md px-5 py-3 text-center font-semibold text-white ring-1 ring-white/40">
                  Log in
                </Link>
                <Link href="/#join" onClick={() => setOpen(false)} className="rounded-md bg-amber-400 px-5 py-3 text-center font-semibold text-brand-950">
                  Join the community
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}

type CompetitionLink = { href: string; label: string; group?: string };
/** A drop-down item of the menu: Competitions or Resources. */
type DropdownMenu = { key: string; label: string; links: CompetitionLink[] };

/** The grouped links under their headings, in order ("Resources", then "Camp", owner 2026-12-22). */
function linkGroups(links: CompetitionLink[]): { group: string; links: CompetitionLink[] }[] {
  const out: { group: string; links: CompetitionLink[] }[] = [];
  for (const l of links) {
    if (!l.group) continue;
    const g = out.find((x) => x.group === l.group);
    if (g) g.links.push(l); else out.push({ group: l.group, links: [l] });
  }
  return out;
}

/** Desktop: "Competitions" / "Resources" opens a menu (Escape, a click outside or choosing a link closes it; ↓ / ↑ move through it). */
function CompetitionsMenu({ menu: { key, label, links } }: { menu: DropdownMenu }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onDown);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onDown);
    };
  }, [open]);
  const focusItem = (delta: number) => {
    const items = Array.from(ref.current?.querySelectorAll<HTMLAnchorElement>("[data-competitions-item]") ?? []);
    if (!items.length) return;
    const i = items.indexOf(document.activeElement as HTMLAnchorElement);
    items[(i + delta + items.length) % items.length].focus();
  };
  const plain = links.filter((l) => !l.group);
  const grouped = linkGroups(links);
  return (
    <div
      ref={ref}
      className="relative"
      onBlur={(e) => {
        if (!ref.current?.contains(e.relatedTarget as Node | null)) setOpen(false);
      }}
    >
      <button
        ref={buttonRef}
        type="button"
        aria-expanded={open}
        aria-controls={`home-${key}-menu`}
        onClick={() => setOpen((o) => !o)}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setOpen(true);
            setTimeout(() => focusItem(1), 0);
          }
        }}
        className="inline-flex items-center gap-1 rounded hover:text-amber-300 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
        data-testid={`home-${key}-toggle`}
      >
        {label}
        <ChevronDown className={`h-4 w-4 transition-transform ${open ? "rotate-180" : ""}`} aria-hidden="true" />
      </button>
      <div
        id={`home-${key}-menu`}
        hidden={!open}
        className="absolute left-1/2 top-full z-50 mt-3 w-64 -translate-x-1/2 rounded-xl bg-white p-2 text-slate-800 shadow-xl ring-1 ring-slate-200"
        onKeyDown={(e) => {
          if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            focusItem(e.key === "ArrowDown" ? 1 : -1);
          }
        }}
      >
        <ul>
          {plain.map((l) => (
            <li key={l.href}>
              <Link href={l.href} data-competitions-item onClick={() => setOpen(false)} className="block rounded-lg px-3 py-2.5 text-sm font-semibold hover:bg-brand-50 focus:bg-brand-50 focus:outline-none">
                {l.label}
              </Link>
            </li>
          ))}
        </ul>
        {grouped.map((g) => (
          <div key={g.group}>
            <p className="mt-1 border-t border-slate-200 px-3 pb-1 pt-2.5 text-[11px] font-semibold uppercase tracking-wide text-slate-500">{g.group}</p>
            <ul>
              {g.links.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} data-competitions-item onClick={() => setOpen(false)} className="block rounded-lg px-3 py-2.5 text-sm hover:bg-brand-50 focus:bg-brand-50 focus:outline-none">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
}

/** Phones and tablets: "Competitions" / "Resources" expands its links inside the menu. */
function MobileCompetitions({ menu: { key, label, links }, onNavigate }: { menu: DropdownMenu; onNavigate: () => void }) {
  const [open, setOpen] = useState(false);
  const plain = links.filter((l) => !l.group);
  const grouped = linkGroups(links);
  const item = "block rounded-lg px-3 py-3 text-base text-blue-50 hover:bg-white/10";
  return (
    <div>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={`home-mobile-${key}`}
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center justify-between rounded-lg px-3 py-3 text-left text-base font-medium text-blue-50 hover:bg-white/10"
      >
        {label}
        <ChevronDown className={`h-5 w-5 transition-transform ${open ? "rotate-180" : ""}`} aria-hidden="true" />
      </button>
      <div id={`home-mobile-${key}`} hidden={!open} className="ml-3 border-l border-white/15 pl-2">
        {plain.map((l) => (
          <Link key={l.href} href={l.href} onClick={onNavigate} className={item}>
            {l.label}
          </Link>
        ))}
        {grouped.map((g) => (
          <div key={g.group}>
            <p className="px-3 pt-3 text-xs font-semibold uppercase tracking-wide text-blue-200">{g.group}</p>
            {g.links.map((l) => (
              <Link key={l.href} href={l.href} onClick={onNavigate} className={item}>
                {l.label}
              </Link>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
