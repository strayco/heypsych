/**
 * Head-to-head comparisons as pairs you can see at a glance: the products'
 * names, A vs B. Server component.
 */

import Link from "next/link";

export interface PairLink {
  href: string;
  /** "ICANotes vs TherapyNotes". */
  label: string;
  /** Product slugs by name, kept for callers that pass them. */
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
      className="group inline-flex min-h-[44px] items-center gap-2.5 rounded-full bg-white px-4 py-1.5 text-[14.5px] font-medium text-label-primary ring-1 ring-separator transition-shadow hover:shadow-elevated hover:ring-separator-opaque focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
    >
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
