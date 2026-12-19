"use client";

/**
 * The HeyPsych header: the brand, the four destinations, search and urgent
 * help (docs/active/PRODUCT.md §2).
 *
 * Understand, Treatment, Find care and Practice are what people come to do,
 * never who they are; each links to its hub, which is the menu. Search opens
 * over the page from anywhere (⌘K or "/"). "Help now" reaches crisis lines in
 * one tap without crowding the page; on a phone it reads "Help" and stays in
 * the header beside search and the menu. The phone menu is a sheet: search,
 * the four destinations with their main routes, then the crisis line.
 */

import { useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LifeBuoy, Menu, Phone, Search, X } from "lucide-react";
import { Wordmark } from "@/components/brand/Wordmark";
import { PathIndicator } from "@/components/path/PathIndicator";
import { SearchBox } from "@/components/search/SearchBox";
import { DESTINATIONS, HELP_NOW, destinationFor } from "@/lib/navigation/destinations";

export function Header() {
  const pathname = usePathname();
  const [scrolled, setScrolled] = useState(false);
  const [menu, setMenu] = useState(false);
  const [search, setSearch] = useState(false);
  const current = destinationFor(pathname);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Close everything when the page changes.
  useEffect(() => {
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
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    document.body.style.overflow = menu || search ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [menu, search]);

  const openSearch = useCallback(() => {
    setMenu(false);
    setSearch(true);
  }, []);

  return (
    <header
      id="site-header"
      className={`sticky top-0 z-50 w-full transition-[background-color,border-color] duration-200 ${scrolled || menu ? "border-b border-separator bg-canvas/95 backdrop-blur-md" : "border-b border-transparent bg-canvas/80 backdrop-blur-sm"}`}
    >
      <div className="mx-auto flex h-[68px] max-w-[1320px] items-center gap-4 px-5 sm:px-8">
        <Link href="/" aria-label="HeyPsych home" className="shrink-0 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-4">
          <Wordmark size={23} />
        </Link>

        <nav aria-label="Main" className="ml-8 hidden items-center gap-1 lg:flex">
          {DESTINATIONS.map((d) => {
            const active = current === d.label;
            return (
              <Link
                key={d.href}
                href={d.href}
                aria-current={active ? "page" : undefined}
                className={`relative rounded-full px-3.5 py-2 text-[15px] font-medium transition-colors ${active ? "text-label-primary" : "text-label-secondary hover:text-label-primary"} after:absolute after:inset-x-3.5 after:-bottom-[13px] after:h-[2px] after:rounded-full after:bg-evergreen-700 after:transition-opacity ${active ? "after:opacity-100" : "after:opacity-0"}`}
              >
                {d.label}
              </Link>
            );
          })}
        </nav>

        <div className="ml-auto flex items-center gap-1.5">
          <PathIndicator />
          <button
            type="button"
            onClick={openSearch}
            className="hidden items-center gap-2.5 rounded-full border border-separator-opaque bg-white py-2 pl-3.5 pr-2 text-[14px] text-label-tertiary transition-colors hover:border-label-quaternary hover:text-label-secondary sm:inline-flex"
          >
            <Search aria-hidden className="h-4 w-4" />
            <span className="pr-6">Search</span>
            <kbd className="rounded-md border border-separator-opaque bg-canvas px-1.5 py-0.5 font-sans text-[11px] text-label-tertiary">⌘K</kbd>
          </button>
          <Link
            href={HELP_NOW}
            className="hidden items-center gap-1.5 rounded-full px-3 py-2 text-[14px] font-medium text-terracotta-700 transition-colors hover:bg-terracotta-50 hover:text-terracotta-800 md:inline-flex"
          >
            <LifeBuoy aria-hidden className="h-4 w-4" />
            Help now
          </Link>
          {/* On a phone urgent help stays one tap away in the header, not only at the foot of the menu. */}
          <Link
            href={HELP_NOW}
            className="inline-flex h-11 items-center gap-1.5 rounded-full px-2.5 text-[14.5px] font-semibold text-terracotta-700 hover:bg-terracotta-50 hover:text-terracotta-800 md:hidden"
          >
            <LifeBuoy aria-hidden className="h-[18px] w-[18px]" />
            Help
          </Link>
          <button type="button" onClick={openSearch} aria-label="Search HeyPsych" className="inline-flex h-11 w-11 items-center justify-center rounded-full text-label-primary hover:bg-fill-quaternary sm:hidden">
            <Search aria-hidden className="h-5 w-5" />
          </button>
          <button type="button" onClick={() => setMenu((m) => !m)} aria-label={menu ? "Close menu" : "Open menu"} aria-expanded={menu} className="inline-flex h-11 w-11 items-center justify-center rounded-full text-label-primary hover:bg-fill-quaternary lg:hidden">
            {menu ? <X aria-hidden className="h-5 w-5" /> : <Menu aria-hidden className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* The header's backdrop blur makes it the containing block for fixed children, so the menu and
          the search overlay render at the top of the page instead. Both open only after a click, so
          they never render on the server. */}
      {menu && typeof document !== "undefined" && createPortal(<MobileMenu current={current} onNavigate={() => setMenu(false)} onSearch={openSearch} />, document.body)}
      {search && typeof document !== "undefined" && createPortal(<SearchOverlay onClose={() => setSearch(false)} />, document.body)}
    </header>
  );
}

function MobileMenu({ current, onNavigate, onSearch }: { current: string | null; onNavigate: () => void; onSearch: () => void }) {
  return (
    <div className="hp-fade fixed inset-x-0 bottom-0 top-[68px] z-40 overflow-y-auto bg-canvas lg:hidden">
      <div className="mx-auto max-w-[640px] px-5 pb-16 pt-4">
        <button type="button" onClick={onSearch} className="flex w-full items-center gap-3 rounded-full border border-separator-opaque bg-white px-4 py-3 text-left text-[15px] text-label-tertiary">
          <Search aria-hidden className="h-4 w-4" /> Search conditions, treatments, care and tools
        </button>
        <nav aria-label="Main" className="mt-6 space-y-7">
          {DESTINATIONS.map((d) => (
            <div key={d.href}>
              <Link href={d.href} onClick={onNavigate} aria-current={current === d.label ? "page" : undefined} className="group block">
                <span className="hp-heading block text-[26px] group-hover:text-evergreen-800">{d.label}</span>
                <span className="mt-0.5 block text-[14px] text-label-secondary">{d.note}</span>
              </Link>
              <ul className="mt-2.5 flex flex-wrap gap-x-5 gap-y-1">
                {d.routes.map((r) => (
                  <li key={r.href}>
                    <Link href={r.href} onClick={onNavigate} className="inline-flex min-h-[44px] items-center text-[15px] font-medium text-evergreen-700">
                      {r.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
        <PathIndicator variant="menu" onNavigate={onNavigate} />
        <div className="mt-9 rounded-[20px] bg-terracotta-50 px-5 py-4">
          <p className="text-[15px] font-semibold text-label-primary">Need help right now?</p>
          <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-[15px]">
            <a href="tel:988" className="inline-flex min-h-[44px] items-center gap-2 font-medium text-terracotta-800">
              <Phone aria-hidden className="h-4 w-4" /> Call or text 988
            </a>
            <Link href={HELP_NOW} onClick={onNavigate} className="inline-flex min-h-[44px] items-center font-medium text-terracotta-800 underline decoration-terracotta-200 underline-offset-4">
              Other crisis lines
            </Link>
          </div>
        </div>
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
