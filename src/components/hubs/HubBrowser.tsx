"use client";

/**
 * HubBrowser
 *
 * The browsing half of a reference hub (conditions, treatments, a kind of
 * treatment, a condition topic). Three ways to find something, in the order
 * people reach for them:
 *
 * 1. Search: results appear directly under the box, each with its one-line
 *    description, while the browsing view steps aside.
 * 2. Areas: tiles in each area's tone that open its page, and optional
 *    "what it's for" chips that narrow the list to one condition.
 * 3. The whole list: an A–Z index of names (long lists), family shelves
 *    (medications), or an annotated list (short lists, e.g. one topic).
 *
 * Every item is rendered in the server HTML. Searching, filtering and
 * "show all" only toggle visibility, so every link stays crawlable.
 */

import { useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { ArrowRight, Check, ChevronDown, Search, X } from "lucide-react";
import { filterItems, type HubFacet, type HubGroup, type HubItem } from "@/domains/hubs/model";
import type { WaveTone } from "@/components/illustrations/Waves";
import { AZIndex, IndexName } from "@/components/directory/AZIndex";
import { TopicTile } from "@/components/directory/TopicTile";
import { TONE_STYLE } from "@/components/directory/tone";
import { countOf, splitName } from "@/components/directory/topics";

/** Names per family shelf before "Show all" on wide screens. */
const SHELF = 12;
/** Lists longer than this are an index of names; shorter ones are annotated. */
const ANNOTATE_UP_TO = 40;
/** Lists longer than this show one letter at a time. */
const SINGLE_LETTER_FROM = 200;

const CONTAINER = "mx-auto max-w-[1320px] px-5 sm:px-8";

export function HubBrowser({
  items,
  groups = [],
  facets = [],
  groupsTitle = "Browse by topic",
  facetsTitle = "What it's for",
  listTitle,
  searchLabel,
  searchPlaceholder,
  showSearch = true,
  noun = "results",
  sectioned = false,
  groupTones = {},
  groupShort = {},
  groupMeta,
  featured = 0,
  layout,
  footnote,
  searchExtras,
  embedded = false,
}: {
  items: HubItem[];
  groups?: HubGroup[];
  facets?: HubFacet[];
  groupsTitle?: string;
  facetsTitle?: string;
  listTitle: string;
  searchLabel: string;
  searchPlaceholder: string;
  showSearch?: boolean;
  noun?: string;
  /** Shelve the list by group (medication families) instead of A–Z. */
  sectioned?: boolean;
  /** The tone of each group's tile, by group id. */
  groupTones?: Record<string, WaveTone>;
  /** Shorter names for group tiles, by group id. */
  groupShort?: Record<string, string>;
  /** Noun for tile counts ("conditions" → "11 conditions"), or one per group id. */
  groupMeta?: string | Record<string, string>;
  /** How many leading group tiles are set larger. */
  featured?: number;
  /** "index": names by letter. "list": names with their descriptions. */
  layout?: "index" | "list";
  /** One quiet line under the search box. */
  footnote?: ReactNode;
  /** Shown beside the search box (e.g. a primary action). */
  searchExtras?: ReactNode;
  /** Inside a page's own column: no outer container or intro spacing. */
  embedded?: boolean;
}) {
  const [query, setQuery] = useState("");
  const [group, setGroup] = useState<string | null>(null);
  const [facet, setFacet] = useState<string | null>(null);
  const [openShelves, setOpenShelves] = useState<Set<string>>(() => new Set());

  const searching = query.trim().length > 0;
  const narrowing = Boolean(group || facet);
  const matches = useMemo(() => filterItems(items, { query, group, facet }), [items, query, group, facet]);
  const activeGroup = groups.find((g) => g.id === group);
  const activeFacet = facets.find((f) => f.id === facet);
  const mode = layout ?? (items.length > ANNOTATE_UP_TO ? "index" : "list");
  const wrap = embedded ? "" : CONTAINER;

  const clear = () => {
    setQuery("");
    setGroup(null);
    setFacet(null);
  };

  const resultsHeading = (
    <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-2">
      <h2 id="hub-results-title" data-heading="sans" className="scroll-mt-28 text-[15px] font-semibold text-label-primary">
        <span aria-live="polite">
          {countOf(matches.length, noun)}
          {searching && <> for “{query.trim()}”</>}
          {activeGroup && <> in {groupShort[activeGroup.id] ?? activeGroup.label}</>}
          {activeFacet && <> used for {activeFacet.label}</>}
        </span>
      </h2>
      <button type="button" onClick={clear} className="inline-flex min-h-10 items-center gap-1.5 rounded-full px-3 text-[14px] font-medium text-evergreen-700 hover:bg-evergreen-50">
        <X aria-hidden className="h-4 w-4" /> Clear
      </button>
    </div>
  );

  const noMatches = (
    <p className="mt-5 max-w-xl text-[16px] leading-relaxed text-label-secondary">
      Nothing matches “{query.trim()}”. Try a different spelling or a brand name, or{" "}
      <Link href={`/search?q=${encodeURIComponent(query.trim())}`} className="font-medium text-evergreen-700 underline decoration-evergreen-200 underline-offset-4">
        search all of HeyPsych
      </Link>
      .
    </p>
  );

  return (
    <div>
      {/* Search --------------------------------------------------------------- */}
      {showSearch && (
        <div className={wrap}>
          <div className={embedded ? "" : "max-w-[52rem]"}>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <div className="relative min-w-0 flex-1">
                <label htmlFor="hub-search" className="sr-only">
                  {searchLabel}
                </label>
                <Search aria-hidden className="pointer-events-none absolute left-5 top-1/2 h-5 w-5 -translate-y-1/2 text-label-tertiary" />
                <input
                  id="hub-search"
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={searchPlaceholder}
                  autoComplete="off"
                  enterKeyHint="search"
                  aria-controls="hub-results"
                  className="h-14 w-full rounded-full border border-separator-opaque bg-surface pl-[3.25rem] pr-12 text-[16.5px] text-label-primary shadow-control placeholder:text-label-tertiary focus:border-evergreen-600 focus:outline-none [&::-webkit-search-cancel-button]:hidden"
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => setQuery("")}
                    aria-label="Clear search"
                    className="absolute right-2 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full text-label-tertiary hover:bg-fill-quaternary hover:text-label-primary"
                  >
                    <X aria-hidden className="h-4 w-4" />
                  </button>
                )}
              </div>
              {searchExtras}
            </div>
            {footnote && <p className="mt-4 text-[13px] leading-relaxed text-label-tertiary">{footnote}</p>}
          </div>
        </div>
      )}

      {/* Search results, directly under the box -------------------------------- */}
      {searching && (
        <section id="hub-results" aria-labelledby="hub-results-title" className={`${wrap} hp-fade pb-16 ${showSearch ? "pt-8" : ""}`}>
          {resultsHeading}
          {matches.length === 0 ? noMatches : <EntryList items={matches} className="mt-3" />}
        </section>
      )}

      {/* Browsing --------------------------------------------------------------- */}
      <div hidden={searching}>
        {groups.length > 0 && !sectioned && (
          <section aria-labelledby="hub-groups-title" className={`${wrap} ${showSearch && !embedded ? "pt-12 sm:pt-16" : embedded ? "pt-10" : ""}`}>
            <h2 id="hub-groups-title" className="hp-heading text-[28px] sm:text-[34px]">
              {groupsTitle}
            </h2>
            <ul className="mt-6 grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-12">
              {groups.map((g, i) => {
                const tone = groupTones[g.id] ?? "sage";
                const isFeature = i < featured;
                const title = groupShort[g.id] ?? g.label;
                const metaNoun = typeof groupMeta === "string" ? groupMeta : groupMeta?.[g.id];
                const meta = metaNoun ? countOf(g.count, metaNoun) : String(g.count);
                const span = isFeature ? "col-span-2 lg:col-span-6" : featured > 0 ? "col-span-1 lg:col-span-3" : "col-span-1 lg:col-span-3";
                return (
                  <li key={g.id} className={span}>
                    {g.href ? (
                      <TopicTile title={title} href={g.href} tone={tone} description={g.description} meta={meta} seed={g.id} size={isFeature ? "feature" : "standard"} className="h-full" />
                    ) : (
                      <button
                        type="button"
                        onClick={() => setGroup(group === g.id ? null : g.id)}
                        aria-pressed={group === g.id}
                        aria-controls="hub-list"
                        className={`flex h-full min-h-[120px] w-full flex-col justify-between rounded-[24px] p-5 text-left ring-1 transition-colors ${TONE_STYLE[tone].ground} ${
                          group === g.id ? "ring-2 ring-evergreen-700" : "ring-black/[0.04] hover:ring-black/10"
                        }`}
                      >
                        <span className="hp-heading text-[21px]">{title}</span>
                        <span className={`mt-3 text-[13px] font-medium ${TONE_STYLE[tone].ink}`}>{meta}</span>
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        )}

        {facets.length > 0 && (
          <section aria-labelledby="hub-facets-title" className={`${wrap} pt-12 sm:pt-14`}>
            <h2 id="hub-facets-title" className="hp-heading text-[24px] sm:text-[28px]">
              {facetsTitle}
            </h2>
            <div role="group" aria-label={facetsTitle} className="-mx-5 mt-4 flex gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 [&::-webkit-scrollbar]:hidden">
              {facets.map((f) => {
                const on = f.id === facet;
                return (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setFacet(on ? null : f.id)}
                    aria-pressed={on}
                    aria-controls="hub-list"
                    className={`inline-flex min-h-10 shrink-0 items-center gap-2 rounded-full px-4 text-[14px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 ${
                      on ? "bg-evergreen-800 text-white" : "bg-surface text-label-primary ring-1 ring-separator hover:ring-evergreen-300"
                    }`}
                  >
                    {on && <Check aria-hidden className="h-3.5 w-3.5" />}
                    {f.label}
                    <span className={`tabular-nums ${on ? "text-white/70" : "text-label-tertiary"}`}>{f.count}</span>
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {/* The whole list ------------------------------------------------------- */}
        <section id="hub-list" aria-labelledby="hub-list-title" className={`${wrap} ${embedded ? "pb-4" : "pb-16"} ${groups.length || facets.length ? "pt-12 sm:pt-16" : showSearch ? (embedded ? "pt-8" : "pt-10") : ""}`}>
          {narrowing ? (
            <>
              {resultsHeading}
              <EntryList items={matches} className="mt-3" />
            </>
          ) : (
            <>
              {embedded ? (
                <h2 id="hub-list-title" data-heading="sans" className="scroll-mt-28 text-[14px] font-semibold uppercase tracking-[0.08em] text-label-tertiary">
                  {listTitle}
                </h2>
              ) : (
                <h2 id="hub-list-title" className="hp-heading scroll-mt-28 text-[28px] sm:text-[34px]">
                  {listTitle}
                </h2>
              )}
              {sectioned ? (
                <Shelves
                  items={items}
                  groups={groups}
                  open={openShelves}
                  onOpen={(id) => setOpenShelves((prev) => new Set(prev).add(id))}
                  label={groupsTitle}
                />
              ) : mode === "index" ? (
                <div className="mt-5">
                  <AZIndex items={items} mode={items.length > SINGLE_LETTER_FROM ? "single" : "all"} label={listTitle} />
                </div>
              ) : (
                <EntryList items={items} size="large" className="mt-4" />
              )}
            </>
          )}
        </section>
      </div>
    </div>
  );
}

/** A line cut short by the data ("a balanced g…") ends on a whole word instead. */
function tidy(line: string): string {
  if (!line.endsWith("…")) return line;
  return `${line.slice(0, -1).replace(/\s+\S*$/, "").replace(/[\s,;:–—-]+$/, "")}…`;
}

/** Names with their one-line descriptions: for results and short lists. */
export function EntryList({ items, size = "regular", className = "" }: { items: HubItem[]; size?: "regular" | "large"; className?: string }) {
  return (
    <ul className={`grid gap-x-10 sm:grid-cols-2 ${className}`}>
      {items.map((item) => {
        const [name, aside] = splitName(item.title);
        return (
          <li key={item.href} className="border-t border-separator">
            <Link
              href={item.href}
              className={`group flex items-start gap-4 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${size === "large" ? "py-5" : "py-4"}`}
            >
              <span className="min-w-0 flex-1">
                <span
                  className={`block text-label-primary group-hover:text-evergreen-800 ${
                    size === "large" ? "hp-heading text-[21px] sm:text-[23px]" : "text-[16px] font-semibold leading-snug"
                  }`}
                >
                  {name}
                  {aside && <span className={`text-label-tertiary ${size === "large" ? "" : "font-normal"}`}> ({aside})</span>}
                </span>
                {item.subtitle && (
                  <span className={`mt-1.5 block text-label-secondary ${size === "large" ? "text-[15px] leading-relaxed max-sm:line-clamp-3" : "line-clamp-2 text-[14.5px] leading-snug"}`}>
                    {tidy(item.subtitle)}
                  </span>
                )}
              </span>
              <ArrowRight aria-hidden className={`h-4 w-4 shrink-0 text-label-quaternary transition-transform group-hover:translate-x-0.5 group-hover:text-evergreen-700 ${size === "large" ? "mt-2" : "mt-1"}`} />
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

/**
 * Family shelves. Wide screens: a rail of families beside every family's
 * names in columns. Phones: the families are the list, and each opens in
 * place, so the page is a short index rather than two hundred names.
 */
function Shelves({
  items,
  groups,
  open,
  onOpen,
  label,
}: {
  items: HubItem[];
  groups: HubGroup[];
  open: Set<string>;
  onOpen: (id: string) => void;
  label: string;
}) {
  // Phone accordion state, separate from "show all" on wide screens.
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set());
  const toggle = (id: string) =>
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  return (
    <div className="mt-6 lg:grid lg:grid-cols-[230px_minmax(0,1fr)] lg:gap-14">
      <nav aria-label={label} className="hidden sm:mb-8 sm:block lg:mb-0">
        <ul className="flex flex-wrap gap-2 lg:sticky lg:top-24 lg:block lg:space-y-0.5">
          {groups.map((g) => (
            <li key={g.id}>
              <a
                href={`#shelf-${g.id}`}
                className="flex min-h-10 items-center gap-2 rounded-full bg-surface px-4 text-[14px] font-medium text-label-primary ring-1 ring-separator hover:ring-evergreen-300 lg:justify-between lg:rounded-lg lg:bg-transparent lg:px-3 lg:ring-0 lg:hover:bg-evergreen-50"
              >
                <span>{g.label}</span>
                <span className="tabular-nums text-label-tertiary">{g.count}</span>
              </a>
            </li>
          ))}
        </ul>
      </nav>
      <div className="max-sm:-mx-5 max-sm:border-b max-sm:border-separator">
        {groups.map((g) => {
          const members = items.filter((it) => it.groups.includes(g.id));
          const isOpen = open.has(g.id);
          const isExpanded = expanded.has(g.id);
          return (
            <section
              key={g.id}
              id={`shelf-${g.id}`}
              aria-labelledby={`shelf-${g.id}-title`}
              className="scroll-mt-24 border-t border-separator max-sm:px-5 sm:pb-10 sm:pt-6 sm:first:border-t-0 sm:first:pt-0"
            >
              <div className="hidden flex-wrap items-baseline gap-x-3 gap-y-1 sm:flex">
                <h3 id={`shelf-${g.id}-title`} className="hp-heading text-[24px] sm:text-[28px]">
                  {g.label}
                </h3>
                <span className="text-[14px] tabular-nums text-label-tertiary">{members.length}</span>
              </div>
              <h3 className="sm:hidden">
                <button
                  type="button"
                  onClick={() => toggle(g.id)}
                  aria-expanded={isExpanded}
                  aria-controls={`shelf-${g.id}-list`}
                  className="flex min-h-[60px] w-full items-center justify-between gap-3 py-3 text-left"
                >
                  <span className="hp-heading text-[21px]">{g.label}</span>
                  <span className="flex items-center gap-3 text-[14px] tabular-nums text-label-tertiary">
                    {members.length}
                    <ChevronDown aria-hidden className={`h-5 w-5 text-label-secondary transition-transform duration-200 ${isExpanded ? "rotate-180" : ""}`} />
                  </span>
                </button>
              </h3>
              <div id={`shelf-${g.id}-list`} className={isExpanded ? "max-sm:pb-5" : "max-sm:hidden"}>
                {g.description && <p className="max-w-2xl text-[15px] leading-relaxed text-label-secondary sm:mt-1">{g.description}</p>}
                <ul className="mt-3 grid gap-x-8 sm:grid-cols-2 xl:grid-cols-3">
                  {members.map((item, index) => (
                    <li key={item.href} className={!isOpen && index >= SHELF ? "sm:hidden" : ""}>
                      <IndexName item={item} />
                    </li>
                  ))}
                </ul>
                {!isOpen && members.length > SHELF && (
                  <button
                    type="button"
                    onClick={() => onOpen(g.id)}
                    className="mt-2 hidden min-h-10 items-center gap-1.5 text-[15px] font-medium text-evergreen-700 hover:text-evergreen-900 sm:inline-flex"
                  >
                    Show all {members.length}
                    <span className="sr-only"> {g.label}</span>
                  </button>
                )}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
