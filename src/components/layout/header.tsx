"use client";

/**
 * The HeyPsych header: the brand, four destinations and search.
 *
 * Destinations are what people come to do, never who they are: Explore the
 * work of mental health practice, plan with Practice Architect, look things
 * up in the Reference, find care. Reference and Find care open small,
 * described menus; search opens over the page from anywhere (⌘K or "/").
 * On a phone the menu is a full sheet with the four destinations as large
 * tiles, the reference beneath, and the crisis line always in reach.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { BookOpen, ChevronDown, Compass, LayoutGrid, LifeBuoy, MapPin, Menu, Phone, Search, X } from "lucide-react";
import { Wordmark } from "@/components/brand/Wordmark";
import { PathIndicator } from "@/components/path/PathIndicator";
import { SearchBox } from "@/components/search/SearchBox";

interface MenuLink {
  label: string;
  href: string;
  note: string;
}

const REFERENCE: { title: string; links: MenuLink[] }[] = [
  {
    title: "Understand",
    links: [
      { label: "Conditions", href: "/conditions", note: "What it can feel like, how it is assessed and treated" },
      { label: "Symptoms", href: "/symptoms", note: "Start from what you are noticing" },
      { label: "Learn", href: "/learn", note: "Short guides and research, explained" },
    ],
  },
  {
    title: "Treatment",
    links: [
      { label: "Treatments", href: "/treatments", note: "Therapy, medication and other approaches" },
      { label: "Medications", href: "/treatments/medications", note: "Uses, effects and safety" },
      { label: "Therapies", href: "/treatments/therapy", note: "How the talk therapies work" },
      { label: "Compare", href: "/treatments/compare", note: "Two treatments side by side" },
    ],
  },
  {
    title: "Measure and support",
    links: [
      { label: "Assessments", href: "/resources/assessments-screeners", note: "Validated questionnaires, explained" },
      { label: "Apps and online care", href: "/tools", note: "Matched to what you need and how you pay" },
      { label: "Clinician resources", href: "/for-clinicians", note: "Clinical reference and patient education" },
    ],
  },
];

const CARE: MenuLink[] = [
  { label: "Find support", href: "/find-support", note: "A short guided start, for you or someone you care about" },
  { label: "Find a psychiatrist", href: "/psychiatrists", note: "Search a directory by location" },
  { label: "Apps and online care", href: "/tools", note: "Online therapy, psychiatry and apps" },
  { label: "Support and community", href: "/resources/support-community", note: "Helplines, organizations and groups, including for families" },
];

const TILES = [
  { label: "Explore", href: "/explore", note: "Every part of running a practice, and what does it", icon: Compass, tone: "bg-mist-100 text-mist-800" },
  { label: "Practice Architect", href: "/architect", note: "Work out a practice decision", icon: LayoutGrid, tone: "bg-evergreen-50 text-evergreen-800" },
  { label: "Reference", href: "/browse", note: "Conditions, treatments, medications", icon: BookOpen, tone: "bg-botanical-100 text-botanical-800" },
  { label: "Find care", href: "/find-support", note: "Care, support and crisis help", icon: MapPin, tone: "bg-terracotta-50 text-terracotta-800" },
];

type Drop = "reference" | "care" | null;

export function Header() {
  const pathname = usePathname();
  const [scrolled, setScrolled] = useState(false);
  const [drop, setDrop] = useState<Drop>(null);
  const [menu, setMenu] = useState(false);
  const [search, setSearch] = useState(false);
  const navRef = useRef<HTMLElement>(null);
  const closeTimer = useRef<number | null>(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Close everything when the page changes.
  useEffect(() => {
    setDrop(null);
    setMenu(false);
    setSearch(false);
  }, [pathname]);

  // ⌘K / Ctrl+K anywhere, or "/" outside a field, opens search.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const typing = e.target instanceof HTMLElement && (e.target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(e.target.tagName));
      if ((e.key === "k" && (e.metaKey || e.ctrlKey)) || (e.key === "/" && !typing)) {
        e.preventDefault();
        setSearch(true);
      }
      if (e.key === "Escape") setDrop(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (!drop) return;
    const onDown = (e: MouseEvent) => {
      if (navRef.current && !navRef.current.contains(e.target as Node)) setDrop(null);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [drop]);

  useEffect(() => {
    document.body.style.overflow = menu || search ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [menu, search]);

  const hover = (d: Drop) => {
    if (closeTimer.current) window.clearTimeout(closeTimer.current);
    setDrop(d);
  };
  const leave = () => {
    closeTimer.current = window.setTimeout(() => setDrop(null), 140);
  };
  const isActive = useCallback((href: string) => pathname === href || (href !== "/" && pathname?.startsWith(`${href}/`)), [pathname]);
  const inReference = ["/conditions", "/symptoms", "/learn", "/treatments", "/resources/assessments-screeners", "/browse", "/for-clinicians"].some((h) => isActive(h));
  const inCare = ["/find-support", "/psychiatrists", "/resources/support-community"].some((h) => isActive(h));

  const linkClass = (active: boolean) =>
    `relative rounded-full px-3.5 py-2 text-[14.5px] font-medium transition-colors ${active ? "text-label-primary" : "text-label-secondary hover:text-label-primary"} after:absolute after:inset-x-3.5 after:-bottom-[13px] after:h-[2px] after:rounded-full after:bg-evergreen-700 after:transition-opacity ${active ? "after:opacity-100" : "after:opacity-0"}`;

  return (
    <header
      id="site-header"
      className={`sticky top-0 z-50 w-full transition-[background-color,border-color,box-shadow] duration-200 ${scrolled || drop || menu ? "border-b border-separator bg-canvas/95 backdrop-blur-md" : "border-b border-transparent bg-canvas/80 backdrop-blur-sm"}`}
    >
      <div className="mx-auto flex h-[68px] max-w-[1320px] items-center gap-4 px-5 sm:px-8">
        <Link href="/" aria-label="HeyPsych home" className="shrink-0 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-4">
          <Wordmark size={23} />
        </Link>

        <nav ref={navRef} aria-label="Main" className="ml-6 hidden items-center gap-0.5 lg:flex">
          <Link href="/explore" className={linkClass(isActive("/explore"))} aria-current={isActive("/explore") ? "page" : undefined}>
            Explore
          </Link>
          <Link href="/architect" className={linkClass(isActive("/architect"))} aria-current={isActive("/architect") ? "page" : undefined}>
            Practice Architect
          </Link>
          {(["reference", "care"] as const).map((d) => (
            <div key={d} className="relative" onMouseEnter={() => hover(d)} onMouseLeave={leave}>
              <button
                type="button"
                aria-expanded={drop === d}
                aria-controls={`menu-${d}`}
                onClick={() => setDrop(drop === d ? null : d)}
                className={`${linkClass(d === "reference" ? inReference : inCare)} inline-flex items-center gap-1`}
              >
                {d === "reference" ? "Reference" : "Find care"}
                <ChevronDown aria-hidden className={`h-3.5 w-3.5 transition-transform ${drop === d ? "rotate-180" : ""}`} />
              </button>
              {drop === d && (
                <div id={`menu-${d}`} className="hp-panel-in absolute left-1/2 top-full z-50 mt-3 -translate-x-1/2">
                  {d === "reference" ? <ReferenceMenu /> : <CareMenu />}
                </div>
              )}
            </div>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-1.5">
          <PathIndicator />
          <button
            type="button"
            onClick={() => setSearch(true)}
            className="hidden items-center gap-2.5 rounded-full border border-separator-opaque bg-white py-2 pl-3.5 pr-2 text-[14px] text-label-tertiary transition-colors hover:border-label-quaternary hover:text-label-secondary sm:inline-flex"
          >
            <Search aria-hidden className="h-4 w-4" />
            <span className="pr-6">Search</span>
            <kbd className="rounded-md border border-separator-opaque bg-canvas px-1.5 py-0.5 font-sans text-[11px] text-label-tertiary">⌘K</kbd>
          </button>
          <button type="button" onClick={() => setSearch(true)} aria-label="Search HeyPsych" className="rounded-full p-2.5 text-label-primary hover:bg-fill-quaternary sm:hidden">
            <Search aria-hidden className="h-5 w-5" />
          </button>
          <button type="button" onClick={() => setMenu((m) => !m)} aria-label={menu ? "Close menu" : "Open menu"} aria-expanded={menu} className="rounded-full p-2.5 text-label-primary hover:bg-fill-quaternary lg:hidden">
            {menu ? <X aria-hidden className="h-5 w-5" /> : <Menu aria-hidden className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* The header's backdrop blur makes it the containing block for fixed children, so the menu and
          the search overlay render at the top of the page instead. Both open only after a click, so
          they never render on the server. */}
      {menu && typeof document !== "undefined" && createPortal(<MobileMenu onNavigate={() => setMenu(false)} onSearch={() => { setMenu(false); setSearch(true); }} />, document.body)}
      {search && typeof document !== "undefined" && createPortal(<SearchOverlay onClose={() => setSearch(false)} />, document.body)}
    </header>
  );
}

function MenuItem({ link }: { link: MenuLink }) {
  return (
    <Link href={link.href} className="group block rounded-2xl px-3 py-2.5 transition-colors hover:bg-ivory">
      <span className="block text-[14.5px] font-medium text-label-primary group-hover:text-evergreen-800">{link.label}</span>
      <span className="mt-0.5 block text-[12.5px] leading-snug text-label-secondary">{link.note}</span>
    </Link>
  );
}

function ReferenceMenu() {
  return (
    <div className="w-[760px] overflow-hidden rounded-[26px] border border-separator bg-white shadow-floating">
      <div className="grid grid-cols-3 gap-2 p-4">
        {REFERENCE.map((col) => (
          <div key={col.title}>
            <p className="hp-eyebrow px-3 pb-1 pt-2">{col.title}</p>
            {col.links.map((l) => (
              <MenuItem key={l.href} link={l} />
            ))}
          </div>
        ))}
      </div>
      <Link href="/about/review-methodology" className="flex items-center justify-between border-t border-separator bg-ivory/60 px-7 py-3.5 text-[13.5px] text-label-secondary hover:text-label-primary">
        <span>Clinical pages are written in plain language, reviewed by clinicians and cite their sources.</span>
        <span className="font-medium text-evergreen-700">How we review</span>
      </Link>
    </div>
  );
}

function CareMenu() {
  return (
    <div className="w-[420px] overflow-hidden rounded-[26px] border border-separator bg-white shadow-floating">
      <div className="p-3">
        {CARE.map((l) => (
          <MenuItem key={l.href} link={l} />
        ))}
      </div>
      <a href="tel:988" className="flex items-center gap-3 border-t border-terracotta-100 bg-terracotta-50 px-6 py-3.5 text-[14px] text-label-primary">
        <Phone aria-hidden className="h-4 w-4 text-terracotta-700" />
        <span>
          <strong className="font-semibold">In crisis?</strong> Call or text 988, any time (US).
        </span>
      </a>
    </div>
  );
}

function MobileMenu({ onNavigate, onSearch }: { onNavigate: () => void; onSearch: () => void }) {
  return (
    <div className="hp-fade fixed inset-x-0 bottom-0 top-[68px] z-40 overflow-y-auto bg-canvas lg:hidden">
      <div className="mx-auto max-w-[640px] px-5 pb-16 pt-4">
        <button type="button" onClick={onSearch} className="flex w-full items-center gap-3 rounded-full border border-separator-opaque bg-white px-4 py-3 text-left text-[15px] text-label-tertiary">
          <Search aria-hidden className="h-4 w-4" /> Search conditions, treatments, care and tools
        </button>
        <div className="mt-5 grid grid-cols-2 gap-3">
          {TILES.map((t) => (
            <Link key={t.href} href={t.href} onClick={onNavigate} className={`flex min-h-[124px] flex-col justify-between rounded-[22px] p-4 ${t.tone}`}>
              <t.icon aria-hidden className="h-6 w-6" />
              <span>
                <span className="block text-[16px] font-semibold leading-tight">{t.label}</span>
                <span className="mt-1 block text-[12.5px] leading-snug opacity-80">{t.note}</span>
              </span>
            </Link>
          ))}
        </div>
        <div className="mt-8 space-y-6">
          {REFERENCE.map((col) => (
            <div key={col.title}>
              <p className="hp-eyebrow">{col.title}</p>
              <ul className="mt-2 divide-y divide-separator border-y border-separator">
                {col.links.map((l) => (
                  <li key={l.href}>
                    <Link href={l.href} onClick={onNavigate} className="flex items-center justify-between py-3 text-[15.5px] text-label-primary">
                      {l.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <PathIndicator variant="menu" onNavigate={onNavigate} />
        <a href="tel:988" className="mt-8 flex items-center gap-3 rounded-[20px] bg-terracotta-50 px-5 py-4 text-[14.5px] text-label-primary">
          <LifeBuoy aria-hidden className="h-5 w-5 text-terracotta-700" />
          <span>
            <strong className="font-semibold">In crisis?</strong> Call or text 988, any time (US).
          </span>
        </a>
        <p className="mt-6 text-center text-[13px] text-label-tertiary">
          <Link href="/about" onClick={onNavigate} className="underline decoration-separator underline-offset-4">
            About HeyPsych
          </Link>
        </p>
      </div>
    </div>
  );
}

function SearchOverlay({ onClose }: { onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    // The page behind stays put while searching.
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
    };
  }, [onClose]);
  return (
    <div role="dialog" aria-modal="true" aria-label="Search HeyPsych" className="fixed inset-0 z-[60]">
      <button type="button" aria-label="Close search" onClick={onClose} className="hp-fade absolute inset-0 bg-ink/30 backdrop-blur-[2px]" />
      <div className="hp-panel-in relative mx-auto h-full w-full max-w-[680px] sm:mt-[12vh] sm:h-auto sm:px-5">
        <div className="h-full overflow-y-auto bg-canvas p-3 sm:h-auto sm:overflow-visible sm:rounded-[28px] sm:p-4 sm:shadow-floating">
          <div className="flex items-center gap-2">
            <div className="min-w-0 flex-1">
              <SearchBox variant="overlay" autoFocus onNavigate={onClose} />
            </div>
            <button type="button" onClick={onClose} aria-label="Close search" className="rounded-full p-2.5 text-label-secondary hover:bg-fill-quaternary">
              <X aria-hidden className="h-5 w-5" />
            </button>
          </div>
          <p className="px-3 pb-1 pt-3 text-[12.5px] text-label-tertiary">Conditions, symptoms, medications, therapies, assessments, care, apps, practice software and the work of a practice.</p>
        </div>
      </div>
    </div>
  );
}
