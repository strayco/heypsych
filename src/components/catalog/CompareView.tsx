"use client";

/**
 * Compare practice software on request: two to four products, chosen here
 * or carried in from the landscape, a profile or the catalog
 * (`?tools=a,b,c&need=records`). The selection lives in the URL so it can be
 * shared; nothing is stored.
 */

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { X } from "lucide-react";
import type { CompareFacts, NeedDef } from "@/domains/landscape/compare-core";
import { ProductFinder, type FinderProduct } from "./ProductFinder";
import { CompareTable } from "./CompareTable";

export const COMPARE_MAX_PRODUCTS = 4;

function writeUrl(slugs: string[], need: string | null) {
  try {
    const url = new URL(window.location.href);
    if (slugs.length) url.searchParams.set("tools", slugs.join(","));
    else url.searchParams.delete("tools");
    if (need) url.searchParams.set("need", need);
    else url.searchParams.delete("need");
    window.history.replaceState(null, "", url);
  } catch {
    // Non-essential.
  }
}

export function CompareView({ facts, needs, maxClinicians }: { facts: CompareFacts[]; needs: NeedDef[]; maxClinicians: number }) {
  const bySlug = useMemo(() => new Map(facts.map((f) => [f.slug, f])), [facts]);
  const [chosen, setChosen] = useState<string[]>([]);
  const [need, setNeed] = useState<string | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const slugs = (params.get("tools") ?? "")
      .split(",")
      .map((s) => s.trim())
      .filter((s, i, all) => bySlug.has(s) && all.indexOf(s) === i)
      .slice(0, COMPARE_MAX_PRODUCTS);
    const n = params.get("need");
    setChosen(slugs);
    setNeed(n && needs.some((d) => d.id === n) ? n : null);
    setReady(true);
  }, [bySlug, needs]);

  const update = (next: string[]) => {
    setChosen(next);
    writeUrl(next, need);
  };
  const finder: FinderProduct[] = useMemo(() => facts.map((f) => ({ slug: f.slug, name: f.name, href: f.href, kind: f.kind })), [facts]);
  const products = chosen.map((s) => bySlug.get(s)).filter((p): p is CompareFacts => Boolean(p));
  const full = chosen.length >= COMPARE_MAX_PRODUCTS;

  return (
    <div>
      <div className="rounded-[26px] bg-ivory px-4 py-4 sm:px-6 sm:py-5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <ul aria-label="Products being compared" className="flex flex-wrap items-center gap-2">
            {products.map((p) => (
              <li key={p.slug}>
                <span className="inline-flex min-h-[44px] items-center gap-1 rounded-full bg-white py-1 pl-4 pr-1 ring-1 ring-separator">
                  <span className="font-display text-[17px] font-semibold text-label-primary">{p.name}</span>
                  <button
                    type="button"
                    onClick={() => update(chosen.filter((s) => s !== p.slug))}
                    aria-label={`Remove ${p.name}`}
                    className="flex h-9 w-9 items-center justify-center rounded-full text-label-tertiary hover:bg-fill-quaternary hover:text-label-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                  >
                    <X aria-hidden className="h-4 w-4" />
                  </button>
                </span>
              </li>
            ))}
            {ready && products.length === 0 && <li className="px-1 text-[15.5px] text-label-secondary">Choose two to four products.</li>}
            {products.length === 1 && <li className="px-1 text-[15px] text-label-secondary">Add at least one more.</li>}
          </ul>
          <div className="w-full lg:max-w-[22rem]">
            {full ? (
              <p className="text-[14.5px] text-label-secondary">Four is the most a comparison holds. Remove one to add another.</p>
            ) : (
              <ProductFinder
                products={finder}
                exclude={chosen}
                onPick={(p) => update([...chosen, p.slug])}
                placeholder={products.length ? "Add a product" : "Find a product to compare"}
                label="Add a product to the comparison"
              />
            )}
          </div>
        </div>
      </div>

      <div aria-live="polite" className="mt-10">
        {products.length >= 2 ? (
          <CompareTable products={products} needs={needs} focus={need} maxClinicians={maxClinicians} onRemove={(slug) => update(chosen.filter((s) => s !== slug))} />
        ) : (
          ready && (
            <p className="max-w-[44rem] text-[16px] leading-relaxed text-label-secondary">
              Not sure which to compare?{" "}
              <Link href="/practice" className="hp-link">
                Start from a need in the technology landscape
              </Link>
              , or open one of the written head-to-heads below.
            </p>
          )
        )}
      </div>
    </div>
  );
}
