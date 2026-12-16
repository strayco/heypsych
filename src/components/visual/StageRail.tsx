/**
 * StageRail: how something changes along an ordered axis (ages, weeks of a
 * treatment, phases of opening a practice). Stages and their notes come from
 * the record, in its order. A rail across from tablet up, down the side on
 * a phone; an ordered list underneath.
 */

import type { Stage } from "@/domains/visual/schema";
export type { Stage };

export function StageRail({ stages, label, maxItems = 3 }: { stages: Stage[]; label: string; maxItems?: number }) {
  if (stages.length === 0) return null;
  return (
    <div className="relative">
      <span aria-hidden className="absolute bottom-2 left-[9px] top-2 w-0.5 rounded-full bg-botanical-300 md:hidden" />
      <span aria-hidden className="absolute left-2 right-2 top-[9px] hidden h-0.5 rounded-full bg-botanical-300 md:block" />
      <ol aria-label={label} className="relative grid gap-y-6 md:gap-x-6 md:[grid-template-columns:repeat(var(--n),minmax(0,1fr))]" style={{ ["--n" as string]: String(Math.min(stages.length, 5)) }}>
      {stages.map((s, i) => (
        <li key={s.id} className="relative pl-8 md:pl-0">
          <span aria-hidden className="absolute left-0 top-0 flex h-5 w-5 items-center justify-center rounded-full bg-canvas ring-2 ring-evergreen-600 md:relative">
            <span className="h-2 w-2 rounded-full bg-evergreen-600" style={{ opacity: 0.45 + (0.55 * (i + 1)) / stages.length }} />
          </span>
          <p className="text-[15.5px] font-semibold text-label-primary md:mt-3">{s.label}</p>
          <ul className="mt-1.5 space-y-1.5">
            {s.items.slice(0, maxItems).map((item) => (
              <li key={item} className="text-[14px] leading-snug text-label-secondary">
                {item}
              </li>
            ))}
          </ul>
        </li>
      ))}
      </ol>
    </div>
  );
}
