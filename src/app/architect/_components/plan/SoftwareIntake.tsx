"use client";

/**
 * The tools a practice runs today, for the software plan. Each is bound to
 * the work this practice needs by the optimizer's own evaluation, so a tool
 * that does none of it is said to, rather than silently counted.
 */

import { useMemo, useState } from "react";
import { Search, X } from "lucide-react";
import type { ArchitectProductDisplay } from "@/domains/architect/services/architect-product-service";
import { ProductMonogram } from "@/components/catalog/ProductChip";

export function SoftwareIntake({
  displayMap,
  current,
  note,
  onAdd,
  onRemove,
}: {
  displayMap: Map<string, ArchitectProductDisplay>;
  current: { slug: string; name: string }[];
  note: string | null;
  onAdd: (slug: string) => void;
  onRemove: (slug: string) => void;
}) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const chosen = new Set(current.map((c) => c.slug));
  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (q.length < 2) return [];
    return [...displayMap.values()]
      .filter((p) => !chosen.has(p.slug) && (p.name.toLowerCase().includes(q) || p.categoryLabel.toLowerCase().includes(q)))
      .sort((a, b) => Number(!a.name.toLowerCase().startsWith(q)) - Number(!b.name.toLowerCase().startsWith(q)) || a.name.localeCompare(b.name))
      .slice(0, 7);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, displayMap, current]);

  return (
    <section aria-labelledby="software-intake-title">
      <h2 id="software-intake-title" data-heading="sans" className="text-[17px] font-semibold text-label-primary">
        The tools you use today
      </h2>
      <p className="mt-1 max-w-[46rem] text-[14px] leading-relaxed text-label-secondary">
        {current.length === 0
          ? "Add them and every alternative is compared with what you actually run. Until then, the practice below shows the setup HeyPsych would start from."
          : "Every alternative is compared with these."}
      </p>
      {current.length > 0 && (
        <ul className="mt-3 flex flex-wrap gap-2">
          {current.map((c) => (
            <li key={c.slug} className="inline-flex items-center gap-1.5 rounded-full border border-separator bg-canvas py-1 pl-1.5 pr-1.5 text-[14px] text-label-primary">
              <ProductMonogram slug={c.slug} name={c.name} size={20} />
              {c.name}
              <button type="button" onClick={() => onRemove(c.slug)} aria-label={`Remove ${c.name}`} className="rounded-full p-1 text-label-tertiary hover:bg-fill-quaternary hover:text-label-primary">
                <X className="h-3 w-3" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="relative mt-3 max-w-md">
        <Search aria-hidden className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-label-tertiary" />
        <input
          type="search"
          role="combobox"
          aria-expanded={open && matches.length > 0}
          aria-controls="software-intake-options"
          aria-label="Search for a tool you use"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => window.setTimeout(() => setOpen(false), 150)}
          placeholder="Search, e.g. SimplePractice"
          className="w-full rounded-full border border-separator bg-canvas py-2.5 pl-9 pr-4 text-[15px] text-label-primary placeholder:text-label-quaternary focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent-tint"
        />
        {open && matches.length > 0 && (
          <ul id="software-intake-options" role="listbox" className="absolute left-0 right-0 top-full z-20 mt-1.5 overflow-hidden rounded-xl border border-separator bg-surface shadow-elevated">
            {matches.map((p) => (
              <li key={p.slug} role="option" aria-selected={false}>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    onAdd(p.slug);
                    setQuery("");
                  }}
                  className="flex w-full items-baseline justify-between gap-3 px-4 py-2.5 text-left hover:bg-fill-quaternary"
                >
                  <span className="text-[15px] text-label-primary">{p.name}</span>
                  <span className="text-[12.5px] text-label-tertiary">{p.categoryLabel}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      {note && <p className="mt-3 text-[13.5px] text-caution-700">{note}</p>}
    </section>
  );
}
