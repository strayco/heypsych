/**
 * ClusterMap: how a concept breaks into groups (a condition's signs, the
 * parts of a workflow). The hub names the concept; each branch is a group
 * from the record with a few of its items. It explains structure, never
 * severity or likelihood, so nothing is sized or scored. Underneath it is a
 * list of lists.
 */

import type { Cluster } from "@/domains/visual/schema";
export type { Cluster };

const GROUNDS = ["bg-botanical-50 ring-botanical-200", "bg-sky-50 ring-sky-200", "bg-terracotta-50 ring-terracotta-100", "bg-mist-50 ring-mist-200", "bg-ivory ring-ivory-deep", "bg-evergreen-50 ring-evergreen-100"];
const DOTS = ["bg-botanical-500", "bg-sky-600", "bg-terracotta-500", "bg-mist-500", "bg-caution-500", "bg-evergreen-600"];

export function ClusterMap({ hub, clusters, label, moreHref }: { hub: string; clusters: Cluster[]; label: string; /** Where the full lists are, for "+N more". */ moreHref?: string }) {
  if (clusters.length === 0) return null;
  const cols = clusters.length === 1 ? "sm:grid-cols-1" : clusters.length === 2 || clusters.length === 4 ? "sm:grid-cols-2" : "sm:grid-cols-3";
  return (
    <figure aria-label={label} className="relative">
      <div className="flex flex-col items-center">
        <span className="rounded-full bg-evergreen-800 px-5 py-2.5 font-display text-[22px] font-semibold leading-none text-white shadow-elevated">{hub}</span>
        {/* Trunk and branches: drawn, not read; the list below carries the meaning. */}
        <span aria-hidden className="hidden h-5 w-0.5 bg-separator-opaque sm:block" />
      </div>
      <ul className={`relative mt-4 grid gap-3 sm:mt-0 sm:border-t-2 sm:border-separator-opaque sm:pt-5 ${cols}`}>
        {clusters.map((c, i) => (
          <li key={c.id} className={`relative rounded-[22px] p-4 ring-1 ${GROUNDS[i % GROUNDS.length]}`}>
            <span aria-hidden className="absolute -top-5 left-1/2 hidden h-5 w-0.5 -translate-x-1/2 bg-separator-opaque sm:block" />
            <h3 data-heading="sans" className="flex items-center gap-2 text-[14.5px] font-semibold text-label-primary">
              <span aria-hidden className={`h-2.5 w-2.5 shrink-0 rounded-full ${DOTS[i % DOTS.length]}`} />
              {c.label}
            </h3>
            <ul className="mt-2 space-y-1.5">
              {c.items.map((item) => (
                <li key={item} className="text-[13.5px] leading-snug text-label-secondary">
                  {item}
                </li>
              ))}
            </ul>
            {c.more ? (
              moreHref ? (
                <a href={moreHref} className="mt-2 inline-block text-[12.5px] font-medium text-evergreen-800 underline decoration-evergreen-200 underline-offset-4">
                  {c.more} more
                </a>
              ) : (
                <p className="mt-2 text-[12.5px] text-label-tertiary">{c.more} more</p>
              )
            ) : null}
          </li>
        ))}
      </ul>
    </figure>
  );
}
