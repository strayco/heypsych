"use client";

/**
 * Search results page.
 *
 * Reads `?q=` from the URL, asks `/api/search` for the top results in each
 * section, and lets each section expand to its full list. The API decides
 * what each result is and where it links; this page only lays them out.
 */

import React, { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowRight, BookOpen, HeartPulse, LifeBuoy, Pill, Search, Smartphone, type LucideIcon } from "lucide-react";
import { ICON, POPULAR } from "@/components/search/SearchBox";
import { Illustration } from "@/components/illustrations/Illustration";
import { isCrisisQuery, searchCatalog, type SearchEntry } from "@/lib/search/match";
import { resolveIntent } from "@/lib/search/intent";
import { loadCatalog } from "@/lib/search/client-catalog";
import { trackSearchSubmit } from "@/lib/analytics/product-events";
import { logger } from "@/lib/utils/logger";
import { safeHighlight } from "@/lib/utils/safe-highlight";

type ResultType = "condition" | "treatment" | "resource" | "tool";
type SectionKey = "conditions" | "treatments" | "tools" | "resources";

interface SearchResult {
  type: ResultType;
  id: string;
  slug: string;
  name: string;
  description?: string | null;
  category?: string | null;
  snippets?: Array<{ term: string; field: string; snippet: string }>;
  href: string;
}

interface SectionState {
  results: SearchResult[];
  totalCount: number;
}

type Sections = Record<SectionKey, SectionState>;

const PREVIEW_COUNT = 5;
const EXPANDED_COUNT = 100;
const MIN_QUERY_LENGTH = 2;

const SECTION_CONFIG: Array<{
  key: SectionKey;
  type: ResultType;
  label: string;
  icon: LucideIcon;
  iconClass: string;
}> = [
  { key: "conditions", type: "condition", label: "Conditions", icon: HeartPulse, iconClass: "" },
  { key: "treatments", type: "treatment", label: "Treatments", icon: Pill, iconClass: "" },
  { key: "tools", type: "tool", label: "Apps and tools", icon: Smartphone, iconClass: "" },
  { key: "resources", type: "resource", label: "Guides and resources", icon: BookOpen, iconClass: "" },
];

const EMPTY_SECTIONS: Sections = {
  conditions: { results: [], totalCount: 0 },
  treatments: { results: [], totalCount: 0 },
  tools: { results: [], totalCount: 0 },
  resources: { results: [], totalCount: 0 },
};

type Status = "idle" | "loading" | "done" | "error";

function SearchPageContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const query = (searchParams.get("q") ?? "").trim();
  const isSearchable = query.length >= MIN_QUERY_LENGTH;

  const [inputValue, setInputValue] = useState(query);
  const inputRef = useRef<HTMLInputElement>(null);
  const [sections, setSections] = useState<Sections>(EMPTY_SECTIONS);
  const [order, setOrder] = useState<SectionKey[]>(SECTION_CONFIG.map((s) => s.key));
  // Start in "loading" when arriving with a query, so the first paint is a
  // spinner rather than a flash of the empty state.
  const [status, setStatus] = useState<Status>(isSearchable ? "loading" : "idle");
  const [expanded, setExpanded] = useState<Partial<Record<SectionKey, boolean>>>({});
  const [expanding, setExpanding] = useState<SectionKey | null>(null);
  const [catalog, setCatalog] = useState<SearchEntry[] | null>(null);
  useEffect(() => {
    loadCatalog().then(setCatalog);
  }, []);

  // The live query, for discarding late "show more" answers.
  const currentQuery = useRef(query);
  useEffect(() => {
    currentQuery.current = query;
  }, [query]);

  // Keep the box in step with the URL (back/forward, header search).
  useEffect(() => setInputValue(query), [query]);

  useEffect(() => {
    if (!query) inputRef.current?.focus();
  }, [query]);

  // Fetch the grouped preview whenever the query changes.
  useEffect(() => {
    setExpanded({});
    setExpanding(null);

    if (!isSearchable) {
      setSections(EMPTY_SECTIONS);
      setStatus("idle");
      return;
    }

    const controller = new AbortController();
    let timedOut = false;
    const timeout = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, 15000);
    setStatus("loading");

    (async () => {
      try {
        const response = await fetch(
          `/api/search?q=${encodeURIComponent(query)}&limit=${PREVIEW_COUNT}`,
          { signal: controller.signal }
        );
        if (!response.ok) throw new Error(`Search returned ${response.status}`);
        const data = await response.json();

        const next = Object.fromEntries(
          SECTION_CONFIG.map(({ key }) => [
            key,
            {
              results: (data[key]?.results ?? []) as SearchResult[],
              totalCount: Number(data[key]?.totalCount) || 0,
            },
          ])
        ) as Sections;

        setSections(next);
        const known = new Set(SECTION_CONFIG.map((s) => s.key));
        const apiOrder = Array.isArray(data.order)
          ? (data.order as string[]).filter((k): k is SectionKey => known.has(k as SectionKey))
          : [];
        setOrder(
          apiOrder.length === SECTION_CONFIG.length ? apiOrder : SECTION_CONFIG.map((s) => s.key)
        );
        setStatus(data.error ? "error" : "done");

        // Privacy-safe analytics: query length only, never content.
        const total = SECTION_CONFIG.reduce((sum, { key }) => sum + next[key].totalCount, 0);
        trackSearchSubmit(query.length, "all", total > 0);
      } catch (error) {
        // Superseded by a newer query or unmounted: nothing to show.
        if (controller.signal.aborted && !timedOut) return;
        logger.error("Search error", error);
        setSections(EMPTY_SECTIONS);
        setStatus("error");
      } finally {
        clearTimeout(timeout);
      }
    })();

    return () => {
      clearTimeout(timeout);
      controller.abort();
    };
  }, [query, isSearchable]);

  // Jump to #tools etc. once results are on the page.
  useEffect(() => {
    if (status !== "done") return;
    const hash = window.location.hash.slice(1);
    if (hash) document.getElementById(hash)?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [status]);

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const trimmed = inputValue.trim();
    if (trimmed.length >= MIN_QUERY_LENGTH && trimmed !== query) {
      router.push(`/search?q=${encodeURIComponent(trimmed)}`);
    }
  };

  const toggleSection = async (key: SectionKey, type: ResultType) => {
    if (expanded[key]) {
      setExpanded((prev) => ({ ...prev, [key]: false }));
      return;
    }
    // Already have the full list from an earlier expand.
    if (sections[key].results.length >= Math.min(sections[key].totalCount, EXPANDED_COUNT)) {
      setExpanded((prev) => ({ ...prev, [key]: true }));
      return;
    }

    setExpanding(key);
    const forQuery = query;
    try {
      const response = await fetch(
        `/api/search?q=${encodeURIComponent(forQuery)}&type=${type}&limit=${EXPANDED_COUNT}`
      );
      if (!response.ok) throw new Error(`Search returned ${response.status}`);
      const data = await response.json();
      // Ignore a late answer for a query the reader has moved on from.
      if (forQuery !== currentQuery.current) return;
      setSections((prev) => ({
        ...prev,
        [key]: {
          results: (data.results ?? []) as SearchResult[],
          totalCount: Number(data.totalCount) || prev[key].totalCount,
        },
      }));
      setExpanded((prev) => ({ ...prev, [key]: true }));
    } catch (error) {
      logger.error(`Could not load more ${key}`, error);
    } finally {
      setExpanding(null);
    }
  };

  const visibleSections = order
    .map((key) => SECTION_CONFIG.find((s) => s.key === key)!)
    .filter(({ key }) => sections[key].results.length > 0);
  const totalCount = SECTION_CONFIG.reduce((sum, { key }) => sum + sections[key].totalCount, 0);
  const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
  const best = catalog && isSearchable ? searchCatalog(catalog, query, 4).slice(0, 6) : [];
  const crisis = isSearchable && isCrisisQuery(query);
  const intent = catalog && isSearchable ? resolveIntent(catalog, query) : null;

  return (
    <div className="min-h-screen bg-canvas">
      <div className="mx-auto max-w-[1320px] px-5 pb-24 pt-10 sm:px-8 sm:pt-14">
        <h1 className="hp-title text-[40px] sm:text-[56px]">{query ? <>Results for “{query}”</> : "Search HeyPsych"}</h1>

        <form onSubmit={handleSubmit} role="search" className="mt-6 max-w-[760px]">
          <label htmlFor="site-search" className="sr-only">
            Search HeyPsych
          </label>
          <div className="hp-field flex items-center gap-3 rounded-full border border-label-primary/20 bg-white py-1.5 pl-5 pr-1.5 shadow-elevated focus-within:border-evergreen-700">
            <Search aria-hidden="true" className="h-5 w-5 shrink-0 text-label-tertiary" />
            <input
              id="site-search"
              ref={inputRef}
              type="search"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              placeholder="Search conditions, medications, care, tools…"
              autoComplete="off"
              enterKeyHint="search"
              className="min-w-0 flex-1 bg-transparent py-2 text-[17px] text-label-primary placeholder:text-label-tertiary focus:outline-none [&::-webkit-search-cancel-button]:hidden"
            />
            <button type="submit" className="shrink-0 rounded-full bg-evergreen-700 px-5 py-2.5 text-[15px] font-medium text-white hover:bg-evergreen-800">
              Search
            </button>
          </div>
        </form>

        {crisis && (
          <a href="tel:988" className="mt-6 flex max-w-[760px] items-start gap-3 rounded-[22px] bg-terracotta-50 px-5 py-4 text-[15px] text-label-primary ring-1 ring-terracotta-200">
            <LifeBuoy aria-hidden className="mt-0.5 h-5 w-5 shrink-0 text-terracotta-700" />
            <span>
              <strong className="font-semibold">If you are thinking about suicide or might act on thoughts of harming yourself, call or text 988</strong> (US, any time). In immediate danger, call 911.
            </span>
          </a>
        )}

        {/* A clear destination, when the question names one ("zoloft vs prozac", "psychiatrist near me"). */}
        {intent && (
          <Link href={intent.href} className="group mt-8 flex max-w-[760px] items-center gap-4 rounded-[24px] bg-evergreen-800 px-6 py-5 text-white transition-colors hover:bg-evergreen-900">
            <span className="min-w-0 flex-1">
              <span className="block text-[18px] font-semibold leading-snug">{intent.title}</span>
              <span className="mt-1 block text-[14.5px] leading-snug text-white/80">{intent.note}</span>
            </span>
            <ArrowRight aria-hidden className="h-5 w-5 shrink-0 transition-transform group-hover:translate-x-0.5" />
          </Link>
        )}

        {/* Best matches: the catalog, by name and the words people use. */}
        {best.length > 0 && (
          <section aria-labelledby="best-heading" className="mt-10">
            <h2 id="best-heading" data-heading="sans" className="hp-eyebrow">
              Best matches
            </h2>
            <div className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {best.map((g) => (
                <div key={g.kind} className="rounded-[24px] bg-white p-4 ring-1 ring-separator">
                  <p className="px-1 text-[13px] font-semibold text-label-tertiary">{g.label}</p>
                  <ul className="mt-2 space-y-1">
                    {g.entries.map((e) => {
                      const Icon = ICON[e.kind];
                      return (
                        <li key={e.id}>
                          <Link href={e.href} className="group flex items-start gap-3 rounded-2xl px-2 py-2 hover:bg-ivory">
                            <span className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${e.id === "page:crisis" ? "bg-terracotta-100 text-terracotta-700" : "bg-evergreen-50 text-evergreen-700"}`}>
                              <Icon aria-hidden className="h-4 w-4" />
                            </span>
                            <span className="min-w-0">
                              <span className="block text-[15px] font-semibold leading-snug text-label-primary group-hover:text-evergreen-800">{e.title}</span>
                              {e.subtitle && <span className="mt-0.5 block line-clamp-2 text-[13px] leading-snug text-label-secondary">{e.subtitle}</span>}
                            </span>
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ))}
            </div>
          </section>
        )}

        <div aria-live="polite">
          {status === "done" && totalCount > 0 && (
            <p className="mt-12 text-[15px] text-label-secondary">
              {totalCount.toLocaleString("en-US")} {totalCount === 1 ? "page mentions" : "pages mention"} <span className="font-semibold text-label-primary">“{query}”</span>
            </p>
          )}
        </div>

        {status === "loading" && (
          <div className="mt-12 flex items-center gap-3 text-[15px] text-label-tertiary" role="status">
            <div className="h-5 w-5 animate-spin rounded-full border-2 border-evergreen-600 border-t-transparent" />
            Searching every page…
          </div>
        )}

        {status === "idle" && (
          <div className="mt-10">
            <p className="hp-eyebrow">Often searched</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {POPULAR.map((p) => (
                <Link key={p.href} href={p.href} className="rounded-full bg-white px-4 py-2 text-[14.5px] font-medium text-label-primary ring-1 ring-separator hover:ring-evergreen-300">
                  {p.label}
                </Link>
              ))}
            </div>
          </div>
        )}

        {status === "error" && visibleSections.length === 0 && best.length === 0 && <EmptyState title="Search is unavailable right now" body="Please try again in a moment, or browse the reference." />}

        {status === "done" && visibleSections.length === 0 && best.length === 0 && (
          <EmptyState title="Nothing matched" body={`Nothing matched “${query}”. Try a different spelling, a brand or generic drug name, or a broader word.`} />
        )}

        {(status === "done" || status === "error") && visibleSections.length > 0 && (
          <div className="mt-6 grid gap-x-12 gap-y-10 lg:grid-cols-2">
            {visibleSections.map(({ key, type, label, icon: Icon }) => {
              const section = sections[key];
              const isExpanded = Boolean(expanded[key]);
              const shown = isExpanded ? section.results : section.results.slice(0, PREVIEW_COUNT);
              const canExpand = section.totalCount > PREVIEW_COUNT;
              return (
                <section key={key} id={key} aria-labelledby={`${key}-heading`} className="scroll-mt-24">
                  <div className="flex items-center gap-2.5 border-b border-separator pb-3">
                    <Icon aria-hidden="true" className="h-5 w-5 text-evergreen-700" />
                    <h2 id={`${key}-heading`} data-heading="sans" className="text-[17px] font-semibold text-label-primary">
                      {label} <span className="font-normal text-label-tertiary">· {section.totalCount.toLocaleString("en-US")}</span>
                    </h2>
                  </div>
                  <ul className="divide-y divide-separator">
                    {shown.map((result) => (
                      <li key={result.href}>
                        <ResultRow result={result} terms={terms} />
                      </li>
                    ))}
                  </ul>
                  {canExpand && (
                    <button
                      type="button"
                      onClick={() => toggleSection(key, type)}
                      disabled={expanding === key}
                      aria-expanded={isExpanded}
                      className="mt-3 text-[14px] font-medium text-evergreen-700 underline decoration-evergreen-200 underline-offset-4 hover:decoration-evergreen-700 disabled:opacity-60"
                    >
                      {expanding === key ? "Loading…" : isExpanded ? "Show less" : section.totalCount <= EXPANDED_COUNT ? `Show all ${section.totalCount}` : `Show the top ${EXPANDED_COUNT}`}
                    </button>
                  )}
                </section>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

function ResultRow({ result, terms }: { result: SearchResult; terms: string[] }) {
  const snippet = result.snippets?.find((s) => s.snippet?.trim())?.snippet ?? result.description ?? null;
  return (
    <Link href={result.href} className="group block py-3.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent">
      <span className="flex items-baseline justify-between gap-3">
        <span className="text-[15.5px] font-semibold text-label-primary group-hover:text-evergreen-800">{safeHighlight(result.name, terms) ?? result.name}</span>
        {result.category && <span className="shrink-0 text-[12.5px] text-label-tertiary">{formatCategory(result.category)}</span>}
      </span>
      {snippet && <span className="mt-1 block line-clamp-2 text-[14px] leading-snug text-label-secondary">{safeHighlight(snippet, terms) ?? snippet}</span>}
    </Link>
  );
}

function EmptyState({ title, body }: { title: string; body: string }) {
  return (
    <div className="mt-10 grid items-center gap-8 rounded-[28px] bg-ivory p-6 sm:grid-cols-[minmax(0,1fr)_280px] sm:p-10">
      <div>
        <h2 className="hp-title text-[30px]">{title}</h2>
        <p className="mt-2 text-[16px] text-label-secondary">{body}</p>
        <div className="mt-5 flex flex-wrap gap-2">
          {POPULAR.map((p) => (
            <Link key={p.href} href={p.href} className="rounded-full bg-white px-4 py-2 text-[14.5px] font-medium text-label-primary ring-1 ring-separator">
              {p.label}
            </Link>
          ))}
        </div>
      </div>
      <Illustration id="not-found" className="hidden w-full rounded-[22px] sm:block" sizes="280px" />
    </div>
  );
}

/** "substance-use-disorders" → "Substance use disorders"; titles pass through. */
function formatCategory(category: string): string {
  if (!/^[a-z0-9_-]+$/.test(category)) return category;
  const words = category.replace(/[-_]+/g, " ").trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

export default function SearchPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-canvas">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-accent-500 border-t-transparent" />
        </div>
      }
    >
      <SearchPageContent />
    </Suspense>
  );
}
