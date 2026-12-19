"use client";

/**
 * StageRail: how something changes along an ordered axis (ages, weeks of a
 * treatment, phases of opening a practice). Stages and their notes come from
 * the record, in its order. From a tablet up, every stage sits on one rail so
 * they compare side by side. On a phone, the stages' names are a row of
 * choices (all in view, none cut off) and one stage's notes show at a time,
 * so a parent can go straight to the age they care about. An ordered list
 * underneath; without JavaScript every stage shows.
 */

import { useEffect, useId, useState } from "react";
import type { Stage } from "@/domains/visual/schema";
export type { Stage };

export function StageRail({ stages, label, maxItems = 3, accent }: { stages: Stage[]; label: string; maxItems?: number; /** The subject's accent colour for the rail's marks. */ accent?: string }) {
  const base = useId();
  const [active, setActive] = useState(0);
  const [enhanced, setEnhanced] = useState(false);
  useEffect(() => setEnhanced(true), []);
  if (stages.length === 0) return null;
  const choose = enhanced && stages.length > 1;
  const mark = accent ?? "var(--color-evergreen-600)";

  return (
    <div>
      {choose && (
        <div role="group" aria-label={`${label}: choose an age`} className="mb-5 grid gap-2 md:hidden" style={{ gridTemplateColumns: `repeat(${Math.min(stages.length, stages.length === 3 ? 3 : 2)}, minmax(0, 1fr))` }}>
          {stages.map((s, i) => (
            <button
              key={s.id}
              type="button"
              aria-pressed={active === i}
              aria-controls={`${base}-${s.id}`}
              onClick={() => setActive(i)}
              className={`min-h-12 rounded-[16px] px-3 py-2 text-[14.5px] font-semibold leading-tight transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent motion-reduce:transition-none ${
                active === i ? "bg-evergreen-800 text-white" : "bg-surface text-label-primary ring-1 ring-separator hover:ring-evergreen-300"
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>
      )}
      <div className="relative">
        <span aria-hidden className="absolute left-3 right-3 top-[11px] hidden h-0.5 rounded-full bg-separator-opaque md:block" />
        <ol aria-label={label} className="relative grid gap-y-7 md:gap-x-8 md:[grid-template-columns:repeat(var(--n),minmax(0,1fr))]" style={{ ["--n" as string]: String(Math.min(stages.length, 5)) }}>
          {stages.map((s, i) => (
            <li key={s.id} id={`${base}-${s.id}`} className={choose && active !== i ? "max-md:hidden" : ""}>
              <span aria-hidden className="relative hidden h-6 w-6 items-center justify-center rounded-full bg-canvas ring-2 md:flex" style={{ ["--tw-ring-color" as string]: mark }}>
                <span className="h-2.5 w-2.5 rounded-full" style={{ background: mark, opacity: 0.4 + (0.6 * (i + 1)) / stages.length }} />
              </span>
              <div className={choose ? "max-md:rounded-[22px] max-md:bg-surface max-md:p-5 max-md:ring-1 max-md:ring-separator" : ""}>
                <p className="text-[17px] font-semibold leading-snug text-label-primary md:mt-4">{s.label}</p>
                <ul className="mt-2 space-y-2">
                  {s.items.slice(0, maxItems).map((item) => (
                    <li key={item} className="text-[15px] leading-relaxed text-label-secondary">
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}
