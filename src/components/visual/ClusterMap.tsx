/**
 * ClusterMap: how a concept breaks into groups (a condition's signs, the
 * parts of a workflow). The hub names the concept; each branch is a group
 * from the record with a few of its items. It explains structure, never
 * severity or likelihood, so nothing is sized or scored. Underneath it is a
 * list of lists.
 *
 * Columns follow the width the map is given (a container query), so it reads
 * the same in a narrow panel column as across a page. Given `rest`, a group's
 * remaining items open in place ("5 more") instead of linking elsewhere.
 */

import type { Cluster } from "@/domains/visual/schema";
export type { Cluster };

const RINGS = ["ring-botanical-200", "ring-sky-200", "ring-terracotta-100", "ring-mist-200", "ring-ivory-deep", "ring-evergreen-100"];
const DOTS = ["bg-botanical-500", "bg-sky-600", "bg-terracotta-500", "bg-mist-500", "bg-caution-500", "bg-evergreen-600"];

/**
 * Grid columns by group count. Branch lines are drawn only where every group
 * sits in one row (two groups from a medium container, three from a wide one).
 * Class names are written out in full so Tailwind sees them.
 */
const LAYOUT: Record<number, { grid: string; stem: string; last?: string }> = {
  1: { grid: "", stem: "" },
  2: { grid: "@md:mt-0 @md:grid-cols-2 @md:border-t-2 @md:border-separator-opaque @md:pt-5", stem: "@md:block" },
  3: { grid: "@md:grid-cols-2 @2xl:mt-0 @2xl:grid-cols-3 @2xl:border-t-2 @2xl:border-separator-opaque @2xl:pt-5", stem: "@2xl:block", last: "@md:col-span-2 @2xl:col-span-1" },
  4: { grid: "@md:grid-cols-2", stem: "" },
};
const MANY = { grid: "@md:grid-cols-2 @3xl:grid-cols-3", stem: "" };

export function ClusterMap({
  hub,
  clusters,
  label,
  moreHref,
  rest,
  unit,
}: {
  hub: string;
  clusters: Cluster[];
  label: string;
  /** Where the full lists are, for "+N more". */
  moreHref?: string;
  /** The items beyond those shown, by cluster id, to open in place. */
  rest?: Record<string, string[]>;
  /** What the items are, to count them beside each group: ["sign", "signs"]. */
  unit?: [string, string];
}) {
  if (clusters.length === 0) return null;
  const layout = LAYOUT[clusters.length] ?? MANY;
  return (
    <figure aria-label={label} className="@container relative">
      {/* The hub names the concept the branches come from; in a narrow column the groups stand alone. */}
      <div className="hidden flex-col items-center @md:flex">
        <span className="rounded-full bg-evergreen-800 px-5 py-2.5 font-display text-[22px] font-semibold leading-none text-white shadow-elevated">{hub}</span>
        {/* Trunk and branches: drawn, not read; the list below carries the meaning. */}
        <span aria-hidden className={`hidden h-5 w-0.5 bg-separator-opaque ${layout.stem}`} />
      </div>
      <ul className={`relative grid gap-3 @md:mt-4 ${layout.grid}`}>
        {clusters.map((c, i) => {
          const extra = rest?.[c.id] ?? [];
          const count = c.items.length + (extra.length || c.more || 0);
          return (
            <li key={c.id} className={`relative rounded-[22px] bg-white/85 p-5 ring-1 ${RINGS[i % RINGS.length]} ${i === clusters.length - 1 && layout.last ? layout.last : ""}`}>
              <span aria-hidden className={`absolute -top-5 left-1/2 hidden h-5 w-0.5 -translate-x-1/2 bg-separator-opaque ${layout.stem}`} />
              <h3 data-heading="sans" className="flex items-baseline justify-between gap-3 text-[16px] font-semibold leading-snug text-label-primary">
                <span className="flex items-center gap-2.5">
                  <span aria-hidden className={`h-2.5 w-2.5 shrink-0 rounded-full ${DOTS[i % DOTS.length]}`} />
                  {c.label}
                </span>
                {unit && count > 1 && <span className="hp-figures shrink-0 text-[13px] font-normal text-label-tertiary">{count} {unit[1]}</span>}
              </h3>
              <ul className="mt-3 divide-y divide-black/[0.05] border-t border-black/[0.05]">
                {c.items.map((item) => (
                  <li key={item} className="py-2 text-[15px] leading-snug text-label-secondary">
                    {item}
                  </li>
                ))}
              </ul>
              {extra.length > 0 ? (
                <details className="group mt-1">
                  <summary className="inline-flex min-h-10 cursor-pointer list-none items-center text-[14px] font-medium text-evergreen-800 underline decoration-evergreen-200 underline-offset-4 hover:decoration-evergreen-700 [&::-webkit-details-marker]:hidden">
                    <span className="group-open:hidden">{unit ? `All ${count} ${unit[1]}` : `${extra.length} more`}</span>
                    <span className="hidden group-open:inline">Fewer</span>
                  </summary>
                  <ul className="divide-y divide-black/[0.05] border-t border-black/[0.05]">
                    {extra.map((item) => (
                      <li key={item} className="py-2 text-[15px] leading-snug text-label-secondary">
                        {item}
                      </li>
                    ))}
                  </ul>
                </details>
              ) : c.more ? (
                moreHref ? (
                  <a href={moreHref} className="mt-2 inline-block text-[12.5px] font-medium text-evergreen-800 underline decoration-evergreen-200 underline-offset-4">
                    {c.more} more
                  </a>
                ) : (
                  <p className="mt-2 text-[12.5px] text-label-tertiary">{c.more} more</p>
                )
              ) : null}
            </li>
          );
        })}
      </ul>
    </figure>
  );
}
