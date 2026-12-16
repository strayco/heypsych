/**
 * Head-to-head comparisons as pairs you can see at a glance: the products'
 * monograms, overlapping, then their names. Server component.
 */

import Link from "next/link";
import { ProductMonogram } from "@/components/catalog/ProductChip";

export interface PairLink {
  href: string;
  /** "ICANotes vs TherapyNotes". */
  label: string;
  /** Slugs for the monogram tints, by product name; names without one are tinted by name. */
  slugs?: Record<string, string>;
}

function names(label: string): string[] {
  return label.split(/\s+vs\.?\s+/i).map((n) => n.trim()).filter(Boolean);
}

export function PairChip({ pair, prefetch }: { pair: PairLink; prefetch?: boolean }) {
  const members = names(pair.label);
  return (
    <Link
      href={pair.href}
      prefetch={prefetch}
      className="group inline-flex min-h-[44px] items-center gap-2.5 rounded-full bg-white py-1.5 pl-1.5 pr-4 text-[14.5px] font-medium text-label-primary ring-1 ring-separator transition-shadow hover:shadow-elevated hover:ring-separator-opaque focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
    >
      <span aria-hidden className="flex">
        {members.slice(0, 3).map((name, i) => (
          <span key={name} className={`rounded-[11px] ring-2 ring-white ${i > 0 ? "-ml-2" : ""}`}>
            <ProductMonogram slug={pair.slugs?.[name] ?? name.toLowerCase()} name={name} size={30} />
          </span>
        ))}
      </span>
      <span className="min-w-0 leading-snug group-hover:text-evergreen-800">
        {members.map((name, i) => (
          <span key={name}>
            {i > 0 && (
              <>
                {" "}
                <span className="font-normal text-label-tertiary">vs</span>{" "}
              </>
            )}
            {name}
          </span>
        ))}
      </span>
    </Link>
  );
}

export function PairList({ pairs, prefetch }: { pairs: PairLink[]; prefetch?: boolean }) {
  return (
    <ul className="flex flex-wrap gap-2">
      {pairs.map((p) => (
        <li key={p.href}>
          <PairChip pair={p} prefetch={prefetch} />
        </li>
      ))}
    </ul>
  );
}
