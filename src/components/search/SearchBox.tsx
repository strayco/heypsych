"use client";

/**
 * HeyPsych search: one box for everything, from a worried parent's words to
 * a clinician's shorthand.
 *
 * The catalog (/api/search-index) loads the first time the box is focused
 * and is matched in the browser as each letter is typed, so suggestions are
 * instant and cost nothing to serve. Results are grouped by kind; arrows
 * move, Enter opens, Escape closes. A query that may mean someone is in
 * danger shows the crisis line first. Enter with nothing chosen opens the
 * full results page.
 */

import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  BookOpen,
  ClipboardCheck,
  Compass,
  HeartPulse,
  Laptop,
  LifeBuoy,
  MapPin,
  MessagesSquare,
  Pill,
  Search,
  Smartphone,
  Sprout,
  Waypoints,
  Activity,
  ArrowLeftRight,
  CornerDownRight,
} from "lucide-react";
import { isCrisisQuery, searchCatalog, type SearchEntry, type SearchGroup, type SearchKind } from "@/lib/search/match";
import { resolveIntent } from "@/lib/search/intent";
import { loadCatalog } from "@/lib/search/client-catalog";

export const ICON: Record<SearchKind, React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>> = {
  condition: HeartPulse,
  symptom: Activity,
  medication: Pill,
  therapy: MessagesSquare,
  treatment: Sprout,
  assessment: ClipboardCheck,
  support: LifeBuoy,
  care: MapPin,
  resource: BookOpen,
  app: Smartphone,
  software: Laptop,
  workflow: Waypoints,
  comparison: ArrowLeftRight,
  "condition-treatments": Sprout,
  page: Compass,
};

export const POPULAR: { label: string; href: string }[] = [
  { label: "ADHD", href: "/conditions/attention-deficit-hyperactivity-disorder" },
  { label: "Depression", href: "/conditions/major-depressive-disorder" },
  { label: "Anxiety", href: "/conditions/generalized-anxiety-disorder" },
  { label: "Sertraline", href: "/treatments/sertraline-zoloft" },
  { label: "CBT", href: "/treatments/cognitive-behavioral-therapy" },
  { label: "Find a psychiatrist", href: "/psychiatrists" },
];

export interface SearchBoxProps {
  variant?: "hero" | "overlay" | "compact";
  autoFocus?: boolean;
  placeholder?: string;
  /** Called after navigating, so an overlay can close. */
  onNavigate?: () => void;
  /** Label for screen readers. */
  label?: string;
}

export function SearchBox({ variant = "compact", autoFocus = false, placeholder = "Search conditions, treatments, care and tools", onNavigate, label = "Search HeyPsych" }: SearchBoxProps) {
  const router = useRouter();
  const id = useId();
  const listId = `${id}-list`;
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [entries, setEntries] = useState<SearchEntry[] | null>(null);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);

  const prime = useCallback(() => {
    if (entries) return;
    loadCatalog().then(setEntries);
  }, [entries]);

  useEffect(() => {
    if (autoFocus) {
      inputRef.current?.focus();
      prime();
    }
  }, [autoFocus, prime]);

  const groups: SearchGroup[] = useMemo(() => (entries && query.trim() ? searchCatalog(entries, query, variant === "hero" ? 3 : 4) : []), [entries, query, variant]);
  const intent = useMemo(() => (entries && query.trim() ? resolveIntent(entries, query) : null), [entries, query]);
  // A clear destination is the first option; the grouped matches follow it.
  const flat = useMemo(() => [...(intent ? [{ href: intent.href }] : []), ...groups.flatMap((g) => g.entries)], [groups, intent]);
  const crisis = query.trim().length > 2 && isCrisisQuery(query);

  const go = (href: string) => {
    setOpen(false);
    onNavigate?.();
    router.push(href);
  };
  const submit = () => {
    const q = query.trim();
    if (!q) return;
    if (active >= 0 && flat[active]) go(flat[active].href);
    // A clear destination ("adhd", "zoloft vs prozac") is where Enter goes; otherwise every page is searched.
    else if (intent) go(intent.href);
    else go(`/search?q=${encodeURIComponent(q)}`);
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setOpen(true);
      setActive((a) => Math.min(flat.length - 1, a + 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => Math.max(-1, a - 1));
    } else if (e.key === "Enter") {
      e.preventDefault();
      submit();
    } else if (e.key === "Escape") {
      if (query) setQuery("");
      else setOpen(false);
    }
  };

  const hero = variant === "hero";
  const showPanel = open && (query.trim().length > 0 || variant !== "compact");
  let index = -1;

  return (
    // Its own layer, so the suggestions open over whatever follows the field on the page.
    <div className={`relative w-full ${showPanel ? "z-40" : "z-10"} ${hero ? "max-w-[860px]" : ""}`}>
      <form
        role="search"
        action="/search"
        method="get"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
        className={`hp-field group flex items-center gap-3 rounded-full border bg-white transition-shadow focus-within:border-evergreen-700 focus-within:shadow-[0_0_0_4px_rgba(36,97,74,0.12)] ${
          hero ? "border-label-primary/25 py-2 pl-5 pr-2 shadow-elevated" : "border-separator-opaque py-1.5 pl-4 pr-1.5"
        }`}
      >
        <Search aria-hidden className={`shrink-0 text-label-tertiary ${hero ? "h-5 w-5" : "h-4 w-4"}`} />
        <input
          ref={inputRef}
          name="q"
          type="search"
          role="combobox"
          aria-label={label}
          aria-expanded={showPanel}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={active >= 0 ? `${id}-opt-${active}` : undefined}
          autoComplete="off"
          spellCheck={false}
          value={query}
          placeholder={placeholder}
          onFocus={() => {
            prime();
            setOpen(true);
          }}
          onBlur={() => window.setTimeout(() => setOpen(false), 160)}
          onChange={(e) => {
            setQuery(e.target.value);
            setActive(-1);
            setOpen(true);
          }}
          onKeyDown={onKeyDown}
          className={`min-w-0 flex-1 bg-transparent text-label-primary placeholder:text-label-tertiary focus:outline-none [&::-webkit-search-cancel-button]:hidden ${hero ? "py-2 text-[17px]" : "py-1 text-[15px]"}`}
        />
        <button
          type="submit"
          className={`shrink-0 rounded-full bg-evergreen-700 font-medium text-white transition-colors hover:bg-evergreen-800 ${hero ? "px-5 py-2.5 text-[15.5px]" : "px-3.5 py-1.5 text-[13.5px]"}`}
        >
          Search
        </button>
      </form>

      {showPanel && (
        <div
          className={`hp-panel-in absolute left-0 right-0 z-50 mt-2 overflow-hidden rounded-[22px] border border-separator bg-white shadow-floating ${variant === "overlay" ? "max-h-[min(70vh,560px)]" : "max-h-[min(64vh,520px)]"} overflow-y-auto`}
        >
          {crisis && (
            <a href="tel:988" className="flex items-start gap-3 border-b border-terracotta-200 bg-terracotta-50 px-5 py-4 text-[14.5px] text-label-primary">
              <LifeBuoy aria-hidden className="mt-0.5 h-5 w-5 shrink-0 text-terracotta-600" />
              <span>
                <strong className="font-semibold">If you are thinking about suicide or might act on thoughts of harming yourself, call or text 988</strong> (US, any time). If you are in immediate danger, call 911.
              </span>
            </a>
          )}
          <ul id={listId} role="listbox" aria-label="Suggestions" className="py-2">
            {!query.trim() && (
              <li role="presentation" className="px-5 pb-3 pt-2">
                <p className="hp-eyebrow">Common starting points</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {POPULAR.map((p) => (
                    <button key={p.href} type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => go(p.href)} className="rounded-full bg-ivory px-3.5 py-1.5 text-[13.5px] text-label-primary transition-colors hover:bg-ivory-deep">
                      {p.label}
                    </button>
                  ))}
                </div>
              </li>
            )}
            {query.trim() && entries === null && <li role="presentation" className="px-5 py-4 text-[14px] text-label-tertiary">Loading…</li>}
            {query.trim() && entries !== null && groups.length === 0 && !intent && (
              <li role="presentation" className="px-5 py-4 text-[14px] text-label-secondary">
                Nothing matches “{query.trim()}” by name. Press Enter to search every page.
              </li>
            )}
            {intent && (
              <li role="presentation" className="px-2 pb-1 pt-1">
                {(() => {
                  index += 1;
                  const i = index;
                  return (
                    <div
                      id={`${id}-opt-${i}`}
                      role="option"
                      aria-selected={active === i}
                      onMouseDown={(ev) => ev.preventDefault()}
                      onMouseEnter={() => setActive(i)}
                      onClick={() => go(intent.href)}
                      className={`flex cursor-pointer items-start gap-3 rounded-2xl border px-3 py-3 ${active === i ? "border-evergreen-200 bg-evergreen-50" : "border-separator bg-canvas"}`}
                    >
                      <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-evergreen-700 text-white">
                        <CornerDownRight aria-hidden className="h-4 w-4" />
                      </span>
                      <span className="min-w-0">
                        <span className="block text-[15px] font-semibold leading-snug text-label-primary">{intent.title}</span>
                        <span className="mt-0.5 block text-[13px] leading-snug text-label-secondary">{intent.note}</span>
                      </span>
                    </div>
                  );
                })()}
              </li>
            )}
            {groups.map((g) => (
              <li key={g.kind} role="presentation">
                <p role="presentation" className="hp-eyebrow px-5 pb-1.5 pt-3">
                  {g.label}
                </p>
                <ul role="group" aria-label={g.label}>
                  {g.entries.map((e) => {
                    index += 1;
                    const i = index;
                    const Icon = ICON[e.kind];
                    return (
                      <li
                        key={e.id}
                        id={`${id}-opt-${i}`}
                        role="option"
                        aria-selected={active === i}
                        onMouseDown={(ev) => ev.preventDefault()}
                        onMouseEnter={() => setActive(i)}
                        onClick={() => go(e.href)}
                        className={`mx-2 flex cursor-pointer items-start gap-3 rounded-2xl px-3 py-2.5 ${active === i ? "bg-ivory" : ""}`}
                      >
                        <span className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${e.id === "page:crisis" ? "bg-terracotta-100 text-terracotta-700" : "bg-evergreen-50 text-evergreen-700"}`}>
                          <Icon aria-hidden className="h-4 w-4" />
                        </span>
                        <span className="min-w-0">
                          <span className="block text-[15px] font-medium leading-snug text-label-primary">{e.title}</span>
                          {e.subtitle && <span className="mt-0.5 block line-clamp-2 text-[13px] leading-snug text-label-secondary">{e.subtitle}</span>}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </li>
            ))}
          </ul>
          {query.trim() && (
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => go(`/search?q=${encodeURIComponent(query.trim())}`)}
              className="flex w-full items-center justify-between border-t border-separator px-5 py-3.5 text-left text-[14px] font-medium text-evergreen-700 hover:bg-ivory"
            >
              <span>Search every page for “{query.trim()}”</span>
              <ArrowRight aria-hidden className="h-4 w-4" />
            </button>
          )}
        </div>
      )}
    </div>
  );
}
