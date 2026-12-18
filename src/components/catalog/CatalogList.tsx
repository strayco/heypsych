"use client";

/**
 * All practice software, as a list people can search and narrow: by the
 * need it serves (the atlas's vocabulary), the kind of practice our
 * reviewers positioned it for, and how it is priced. Every product is in
 * the server HTML; filters only hide rows. Choosing a kind of practice
 * shows the reviewers' note for that practice on each row. Up to four rows
 * can be put side by side on request.
 *
 * Filters are mirrored in the URL (?need=, ?practice=, ?price=, and the
 * older ?job=) so the landscape and retired pages can link into a view;
 * nothing is stored.
 */

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ArrowRight, Check, Plus, Search, X } from "lucide-react";
import type { CatalogRow, PriceModel } from "@/domains/landscape/catalog";

export interface NeedGroup {
  domain: string;
  options: { id: string; title: string }[];
}

const PRICE_OPTIONS: { id: PriceModel; label: string }[] = [
  { id: "free", label: "Has a free plan" },
  { id: "published", label: "Published monthly price" },
  { id: "quote", label: "By quote" },
];

const BAA_TEXT = { yes: "Signs a BAA", no: "No BAA", unknown: "BAA not stated", na: null } as const;

const MAX_COMPARE = 4;

const field =
  "min-h-[44px] w-full rounded-full border border-separator-opaque bg-white px-4 text-[15px] text-label-primary transition-shadow focus:border-evergreen-700 focus:outline-none focus:shadow-[0_0_0_4px_rgba(36,97,74,0.12)]";

/** "EHR and practice management" keeps its capitals mid-sentence; "Telehealth" reads "telehealth". */
function soft(s: string): string {
  return s.length > 1 && s[1] === s[1].toLowerCase() ? s[0].toLowerCase() + s.slice(1) : s;
}

function fold(s: string): string {
  return s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, " ").trim();
}

export function CatalogList({
  rows,
  needs,
  practices,
  kinds,
  fixedKind = null,
  firstRows = 4,
}: {
  rows: CatalogRow[];
  needs: NeedGroup[];
  practices: { id: string; label: string }[];
  /** The catalog's kinds, in order, for headings and the older ?job= links. */
  kinds: { slug: string; kind: string }[];
  /** A category page lists one kind only. */
  fixedKind?: string | null;
  /** Rows each kind shows before "Show all"; filters and search always show every match. */
  firstRows?: number;
}) {
  const [q, setQ] = useState("");
  const [need, setNeed] = useState("");
  const [practice, setPractice] = useState("");
  const [price, setPrice] = useState("");
  const [kind, setKind] = useState(fixedKind ?? "");
  const [chosen, setChosen] = useState<string[]>([]);
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set());

  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    const n = p.get("need") ?? "";
    const pr = p.get("practice") ?? "";
    const pc = p.get("price") ?? "";
    const j = p.get("job") ?? "";
    if (needs.some((g) => g.options.some((o) => o.id === n))) setNeed(n);
    if (practices.some((o) => o.id === pr)) setPractice(pr);
    if (PRICE_OPTIONS.some((o) => o.id === pc)) setPrice(pc);
    if (!fixedKind && kinds.some((k) => k.slug === j)) setKind(j);
  }, [needs, practices, kinds, fixedKind]);

  const sync = (next: { need?: string; practice?: string; price?: string; kind?: string }) => {
    try {
      const url = new URL(window.location.href);
      const set = (k: string, v: string | undefined) => {
        if (v === undefined) return;
        if (v) url.searchParams.set(k, v);
        else url.searchParams.delete(k);
      };
      set("need", next.need);
      set("practice", next.practice);
      set("price", next.price);
      if (!fixedKind) set("job", next.kind);
      window.history.replaceState(null, "", url);
    } catch {
      // Non-essential.
    }
  };

  const shown = useMemo(() => {
    const query = fold(q);
    return rows.filter(
      (r) =>
        (!kind || r.job === kind) &&
        (!need || r.needs.includes(need)) &&
        (!practice || r.practices.some((p) => p.id === practice)) &&
        (!price || r.priceModels.includes(price as PriceModel)) &&
        (!query || fold(r.name).includes(query) || fold(r.kind).includes(query))
    );
  }, [rows, kind, need, practice, price, q]);

  const active = Boolean(q || need || practice || price || (!fixedKind && kind));
  const needTitle = needs.flatMap((g) => g.options).find((o) => o.id === need)?.title;
  const practiceLabel = practices.find((o) => o.id === practice)?.label;
  const groups = kinds.map((k) => ({ ...k, items: shown.filter((r) => r.job === k.slug) })).filter((g) => g.items.length > 0);
  const clear = () => {
    setQ("");
    setNeed("");
    setPractice("");
    setPrice("");
    if (!fixedKind) setKind("");
    sync({ need: "", practice: "", price: "", kind: "" });
  };
  // A kind folds to its first rows only while nothing narrows the list; any filter or search shows every match.
  const collapsible = (g: { items: CatalogRow[] }) => !active && g.items.length > firstRows + 1;
  const collapsed = (g: { slug: string; items: CatalogRow[] }) => collapsible(g) && !expanded.has(g.slug);
  const toggle = (slug: string) => setChosen((prev) => (prev.includes(slug) ? prev.filter((s) => s !== slug) : prev.length >= MAX_COMPARE ? prev : [...prev, slug]));
  const byslug = new Map(rows.map((r) => [r.slug, r]));

  return (
    <div>
      <div role="search" aria-label="Filter practice software" className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-[minmax(0,1.2fr)_repeat(3,minmax(0,1fr))]">
        <label className="relative block">
          <span className="sr-only">Find by name</span>
          <Search aria-hidden className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-label-tertiary" />
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find by name" className={`${field} pl-10 [&::-webkit-search-cancel-button]:hidden`} />
        </label>
        {!fixedKind && (
          <label className="block">
            <span className="sr-only">Need</span>
            <select
              value={need}
              onChange={(e) => {
                setNeed(e.target.value);
                sync({ need: e.target.value });
              }}
              className={field}
            >
              <option value="">Any need</option>
              {needs.map((g) => (
                <optgroup key={g.domain} label={g.domain}>
                  {g.options.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.title}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </label>
        )}
        <label className="block">
          <span className="sr-only">Kind of practice</span>
          <select
            value={practice}
            onChange={(e) => {
              setPractice(e.target.value);
              sync({ practice: e.target.value });
            }}
            className={field}
          >
            <option value="">Any kind of practice</option>
            {practices.map((o) => (
              <option key={o.id} value={o.id}>
                {o.label}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="sr-only">Price</span>
          <select
            value={price}
            onChange={(e) => {
              setPrice(e.target.value);
              sync({ price: e.target.value });
            }}
            className={field}
          >
            <option value="">Any price</option>
            {PRICE_OPTIONS.map((o) => (
              <option key={o.id} value={o.id}>
                {o.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div aria-live="polite" className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-1">
        <p className="text-[15px] text-label-secondary">
          <span className="font-semibold text-label-primary">
            {shown.length} {shown.length === 1 ? "product" : "products"}
          </span>
          {needTitle && <> for {needTitle.toLowerCase()}</>}
          {practiceLabel && <> positioned for {practiceLabel.toLowerCase()} practices</>}
          {!fixedKind && kind && <> in {kinds.find((k) => k.slug === kind)?.kind.toLowerCase()}</>}
        </p>
        {active && (
          <button type="button" onClick={clear} className="inline-flex min-h-[44px] items-center gap-1 text-[14.5px] font-medium text-evergreen-700 underline decoration-evergreen-200 underline-offset-4 hover:decoration-evergreen-700">
            <X aria-hidden className="h-3.5 w-3.5" /> Clear
          </button>
        )}
        {need && (
          <Link href={`/practice#${need}`} className="inline-flex min-h-[44px] items-center gap-1 text-[14.5px] text-label-secondary underline decoration-separator-opaque underline-offset-4 hover:text-label-primary">
            See {needTitle?.toLowerCase()} in the landscape
          </Link>
        )}
      </div>
      {practice && <p className="mt-1 text-[13.5px] text-label-tertiary">Products our reviewers haven’t positioned for this kind of practice are hidden, not ruled out.</p>}

      <div className="mt-6 space-y-10">
        {groups.map((g) => (
          <section key={g.slug} aria-labelledby={`kind-${g.slug}`}>
            {!fixedKind && (
              <h2 id={`kind-${g.slug}`} data-heading="sans" className="hp-subheading border-b border-separator pb-2.5">
                <Link href={`/tools/for-clinicians/${g.slug}`} className="inline-flex min-h-[32px] items-center hover:text-evergreen-800 hover:underline hover:underline-offset-4">
                  {g.kind}
                </Link>
              </h2>
            )}
            <ul id={`rows-${g.slug}`} className={`grid lg:grid-cols-2 lg:gap-x-10 ${fixedKind ? "border-t border-separator lg:border-t-0" : ""}`}>
              {g.items.map((r, i) => {
                const note = practice ? r.practices.find((p) => p.id === practice)?.note ?? r.line : r.line;
                const on = chosen.includes(r.slug);
                const baa = BAA_TEXT[r.baa];
                return (
                  // Rows past the first few stay in the page (and in its links) until "Show all" opens them.
                  <li key={r.slug} hidden={collapsed(g) && i >= firstRows} className="group relative grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 border-b border-separator py-4">
                    <div className="min-w-0">
                      {/* The whole row opens the profile; the compare toggle sits above it. */}
                      <Link
                        href={r.href}
                        className="text-[17px] font-semibold leading-snug text-label-primary after:absolute after:inset-0 after:content-[''] group-hover:text-evergreen-800 group-hover:underline group-hover:decoration-separator-opaque group-hover:underline-offset-4 focus-visible:outline-none focus-visible:after:rounded-[12px] focus-visible:after:ring-2 focus-visible:after:ring-accent"
                      >
                        {r.name}
                      </Link>
                      <p className="mt-0.5 text-[14.5px] leading-snug">
                        <span className="hp-figures font-medium text-label-primary">{r.price}</span>
                        {baa && <span className={r.baa === "yes" ? "text-botanical-800" : "text-label-tertiary"}> · {baa}</span>}
                      </p>
                      {note && <p className="mt-1.5 text-[15px] leading-relaxed text-label-secondary">{note}</p>}
                    </div>
                    <button
                      type="button"
                      aria-pressed={on}
                      onClick={() => toggle(r.slug)}
                      disabled={!on && chosen.length >= MAX_COMPARE}
                      aria-label={`${on ? "Remove" : "Add"} ${r.name} ${on ? "from" : "to"} the comparison`}
                      className={`relative z-10 inline-flex min-h-[44px] items-center gap-1.5 self-start rounded-full px-3.5 text-[14px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent disabled:cursor-not-allowed disabled:opacity-40 ${
                        on ? "bg-evergreen-800 text-white" : "bg-white text-label-secondary ring-1 ring-separator hover:text-label-primary hover:ring-label-tertiary"
                      }`}
                    >
                      {on ? <Check aria-hidden className="h-4 w-4" /> : <Plus aria-hidden className="h-4 w-4" />}
                      <span className="hidden sm:inline">Compare</span>
                    </button>
                  </li>
                );
              })}
            </ul>
            {collapsible(g) && (
              <button
                type="button"
                aria-expanded={!collapsed(g)}
                aria-controls={`rows-${g.slug}`}
                onClick={() =>
                  setExpanded((prev) => {
                    const next = new Set(prev);
                    if (next.has(g.slug)) next.delete(g.slug);
                    else next.add(g.slug);
                    return next;
                  })
                }
                className="mt-3 inline-flex min-h-[44px] items-center gap-1.5 text-[15px] font-medium text-evergreen-700 underline decoration-evergreen-200 underline-offset-4 hover:decoration-evergreen-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                {collapsed(g) ? `Show all ${g.items.length}${fixedKind ? "" : ` ${soft(g.kind)}`}` : "Show fewer"}
              </button>
            )}
          </section>
        ))}
        {shown.length === 0 && (
          <p className="rounded-[20px] bg-ivory px-5 py-6 text-[15.5px] text-label-secondary">
            Nothing in the catalog matches all of these.{" "}
            <button type="button" onClick={clear} className="font-medium text-evergreen-700 underline decoration-evergreen-200 underline-offset-4">
              Clear the filters
            </button>
          </p>
        )}
      </div>

      {chosen.length > 0 && (
        <div className="sticky bottom-4 z-30 mt-8">
          <div className="hp-panel-in mx-auto flex max-w-[56rem] flex-wrap items-center justify-between gap-3 rounded-[22px] bg-evergreen-900 px-5 py-3 text-white shadow-floating">
            <p className="min-w-0 text-[15px]">
              {chosen.map((s) => byslug.get(s)?.name).join(", ")}
              {chosen.length === 1 && <span className="text-white/70"> · add one more to compare</span>}
            </p>
            <div className="flex items-center gap-2">
              <button type="button" onClick={() => setChosen([])} className="inline-flex min-h-[44px] items-center px-2 text-[14.5px] text-white/80 underline decoration-white/30 underline-offset-4 hover:text-white">
                Clear
              </button>
              {chosen.length >= 2 && (
                <Link
                  href={`/tools/compare?tools=${chosen.join(",")}${need ? `&need=${need}` : ""}`}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-white px-5 text-[15px] font-semibold text-evergreen-800 hover:bg-botanical-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                >
                  Compare {chosen.length} <ArrowRight aria-hidden className="h-4 w-4" />
                </Link>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
