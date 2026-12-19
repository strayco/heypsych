"use client";

/**
 * Search on a treatment hub: type a name or a brand and the matches appear
 * directly under the box, each with its one-line description, while the
 * browsing view below steps aside. Every link of the browsing view stays in
 * the server HTML; searching only toggles what is visible.
 */

import { useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { Search, X } from "lucide-react";
import { searchItems, type HubItem } from "@/domains/hubs/model";

/** "therapies" → "therapy", "approaches" → "approach". */
const singular = (noun: string) => noun.replace(/ies$/, "y").replace(/ches$/, "ch").replace(/s$/, "");

export function HubSearch({ items, label, placeholder, noun, aside, children }: { items: HubItem[]; label: string; placeholder: string; noun: string; aside?: ReactNode; children: ReactNode }) {
  const [query, setQuery] = useState("");
  const searching = query.trim().length > 0;
  const matches = useMemo(() => (searching ? searchItems(items, query) : []), [items, query, searching]);
  return (
    <div>
      <div className="mx-auto max-w-[1320px] px-5 sm:px-8">
        <div className="flex max-w-[52rem] flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative min-w-0 flex-1">
            <label htmlFor="treatment-hub-search" className="sr-only">
              {label}
            </label>
            <Search aria-hidden className="pointer-events-none absolute left-5 top-1/2 h-5 w-5 -translate-y-1/2 text-label-tertiary" />
            <input
              id="treatment-hub-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={placeholder}
              autoComplete="off"
              enterKeyHint="search"
              // The results exist only while searching; a reference to nothing is not one.
              aria-controls={searching ? "treatment-hub-results" : undefined}
              className="hp-field h-14 w-full rounded-full border border-separator-opaque bg-surface pl-[3.25rem] pr-12 text-[16.5px] text-label-primary shadow-control placeholder:text-label-tertiary focus:border-evergreen-600 focus:outline-none [&::-webkit-search-cancel-button]:hidden"
            />
            {query && (
              <button type="button" onClick={() => setQuery("")} aria-label="Clear search" className="absolute right-2 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full text-label-tertiary hover:bg-fill-quaternary hover:text-label-primary">
                <X aria-hidden className="h-4 w-4" />
              </button>
            )}
          </div>
          {aside}
        </div>
      </div>

      {searching && (
        <section id="treatment-hub-results" aria-labelledby="treatment-hub-results-title" className="hp-fade mx-auto max-w-[1320px] px-5 pb-16 pt-8 sm:px-8">
          <h2 id="treatment-hub-results-title" data-heading="sans" className="text-[15px] font-semibold text-label-primary">
            <span aria-live="polite">
              {matches.length} {matches.length === 1 ? singular(noun) : noun} for “{query.trim()}”
            </span>
          </h2>
          {matches.length === 0 ? (
            <p className="mt-5 max-w-xl text-[16px] leading-relaxed text-label-secondary">
              Nothing matches “{query.trim()}”. Try another spelling or a brand name, or{" "}
              <Link href={`/search?q=${encodeURIComponent(query.trim())}`} className="hp-link font-medium">
                search all of HeyPsych
              </Link>
              .
            </p>
          ) : (
            <ul className="mt-3 grid gap-x-10 sm:grid-cols-2">
              {matches.slice(0, 60).map((item) => (
                <li key={item.href} className="border-t border-separator">
                  <Link href={item.href} className="group block py-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent">
                    <span className="block text-[16.5px] font-semibold leading-snug text-label-primary group-hover:text-evergreen-800">{item.title}</span>
                    {item.subtitle && <span className="mt-1 block text-[15px] leading-relaxed text-label-secondary">{item.subtitle}</span>}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      <div hidden={searching}>{children}</div>
    </div>
  );
}
