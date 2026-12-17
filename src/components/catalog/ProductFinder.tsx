"use client";

/**
 * Find a product you already know by name: a small combobox over HeyPsych's
 * practice-software catalog, matched in the browser as each letter is
 * typed. Arrows move, Enter opens, Escape clears. Nothing is sent anywhere;
 * a name the catalog does not hold offers the site-wide search instead.
 */

import { useId, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Search } from "lucide-react";

export interface FinderProduct {
  slug: string;
  name: string;
  href: string;
  /** What kind of software it is, shown under the name. */
  kind: string;
}

const fold = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, " ").trim();

/** Names starting with the query first, then names with a word starting with it, then anywhere. */
export function findProducts(products: FinderProduct[], query: string, limit = 7): FinderProduct[] {
  const q = fold(query);
  if (!q) return [];
  const scored: { p: FinderProduct; score: number }[] = [];
  for (const p of products) {
    const name = fold(p.name);
    const squashed = name.replace(/ /g, "");
    let score = -1;
    if (name.startsWith(q) || squashed.startsWith(q.replace(/ /g, ""))) score = 3;
    else if (name.split(" ").some((w) => w.startsWith(q))) score = 2;
    else if (name.includes(q) || squashed.includes(q.replace(/ /g, ""))) score = 1;
    if (score > 0) scored.push({ p, score });
  }
  return scored
    .sort((a, b) => b.score - a.score || a.p.name.localeCompare(b.p.name))
    .slice(0, limit)
    .map((s) => s.p);
}

export function ProductFinder({
  products,
  placeholder = "Find a product by name",
  label = "Find a product by name",
  className = "",
  onPick,
  exclude,
}: {
  products: FinderProduct[];
  placeholder?: string;
  label?: string;
  className?: string;
  /** Called with the chosen product instead of opening its profile (a comparison adds it). */
  onPick?: (product: FinderProduct) => void;
  /** Slugs not to offer (already chosen). */
  exclude?: string[];
}) {
  const router = useRouter();
  const id = useId();
  const listId = `${id}-list`;
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const pool = useMemo(() => (exclude?.length ? products.filter((p) => !exclude.includes(p.slug)) : products), [products, exclude]);
  const matches = useMemo(() => findProducts(pool, query), [pool, query]);
  const showPanel = open && query.trim().length > 0;

  const go = (href: string) => {
    setOpen(false);
    router.push(href);
  };
  const choose = (p: FinderProduct) => {
    if (!onPick) return go(p.href);
    onPick(p);
    setQuery("");
    setActive(-1);
    setOpen(false);
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setOpen(true);
      setActive((a) => Math.min(matches.length - 1, a + 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => Math.max(-1, a - 1));
    } else if (e.key === "Enter") {
      e.preventDefault();
      const pick = matches[active >= 0 ? active : 0];
      if (pick) choose(pick);
      else if (query.trim() && !onPick) go(`/search?q=${encodeURIComponent(query.trim())}`);
    } else if (e.key === "Escape") {
      if (query) setQuery("");
      setOpen(false);
      setActive(-1);
    }
  };

  return (
    <div className={`relative w-full ${showPanel ? "z-40" : "z-10"} ${className}`}>
      <div className="hp-field flex items-center gap-2.5 rounded-full border border-separator-opaque bg-white py-1.5 pl-4 pr-2 transition-shadow focus-within:border-evergreen-700 focus-within:shadow-[0_0_0_4px_rgba(36,97,74,0.12)]">
        <Search aria-hidden className="h-4 w-4 shrink-0 text-label-tertiary" />
        <input
          ref={inputRef}
          type="search"
          role="combobox"
          aria-label={label}
          aria-expanded={showPanel}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={showPanel && active >= 0 ? `${id}-opt-${active}` : undefined}
          autoComplete="off"
          spellCheck={false}
          value={query}
          placeholder={placeholder}
          onFocus={() => setOpen(true)}
          onBlur={() => window.setTimeout(() => setOpen(false), 160)}
          onChange={(e) => {
            setQuery(e.target.value);
            setActive(-1);
            setOpen(true);
          }}
          onKeyDown={onKeyDown}
          className="min-h-[36px] min-w-0 flex-1 bg-transparent text-[15.5px] text-label-primary placeholder:text-label-tertiary focus:outline-none [&::-webkit-search-cancel-button]:hidden"
        />
      </div>
      {showPanel && (
        <div className="hp-panel-in absolute left-0 right-0 z-50 mt-2 overflow-hidden rounded-[20px] border border-separator bg-white shadow-floating">
          <ul id={listId} role="listbox" aria-label="Products" className="max-h-[min(60vh,420px)] overflow-y-auto py-1.5">
            {matches.map((p, i) => (
              <li
                key={p.slug}
                id={`${id}-opt-${i}`}
                role="option"
                aria-selected={active === i}
                onMouseDown={(e) => e.preventDefault()}
                onMouseEnter={() => setActive(i)}
                onClick={() => choose(p)}
                className={`mx-1.5 flex min-h-[48px] cursor-pointer flex-col justify-center rounded-[14px] px-3.5 py-2 ${active === i ? "bg-ivory" : ""}`}
              >
                <span className="text-[15.5px] font-medium leading-snug text-label-primary">{p.name}</span>
                <span className="text-[13px] leading-snug text-label-secondary">{p.kind}</span>
              </li>
            ))}
            {matches.length === 0 && (
              <li role="presentation" className="px-5 py-3 text-[14.5px] text-label-secondary">
                No product by that name in HeyPsych’s catalog.
              </li>
            )}
          </ul>
          {matches.length === 0 && !onPick && (
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => go(`/search?q=${encodeURIComponent(query.trim())}`)}
              className="flex min-h-[48px] w-full items-center justify-between border-t border-separator px-5 py-3 text-left text-[14.5px] font-medium text-evergreen-700 hover:bg-ivory"
            >
              <span>Search all of HeyPsych for “{query.trim()}”</span>
              <ArrowRight aria-hidden className="h-4 w-4" />
            </button>
          )}
        </div>
      )}
    </div>
  );
}
