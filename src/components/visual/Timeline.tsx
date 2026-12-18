/**
 * Timeline: what happens over the course of a treatment, at the points in
 * time its record names ("First few days", "1–2 weeks", "4–6 weeks"). The
 * points are the record's, in its order, and are spaced evenly: the rail
 * shows sequence, not duration, so nothing is drawn to a scale the record
 * does not give. Across the page from tablet up, down the side on a phone;
 * an ordered list underneath.
 */

import type { Stage } from "@/domains/visual/schema";

const TONES = {
  sky: { ring: "ring-sky-600", dot: "bg-sky-600", line: "bg-sky-200" },
  evergreen: { ring: "ring-evergreen-600", dot: "bg-evergreen-600", line: "bg-evergreen-200" },
} as const;

export function Timeline({ stages, label, tone = "sky" }: { stages: Stage[]; label: string; tone?: keyof typeof TONES }) {
  if (stages.length === 0) return null;
  const t = TONES[tone];
  const cols = Math.min(stages.length, 5);
  return (
    <ol aria-label={label} className="grid md:gap-x-6 md:gap-y-10 md:[grid-template-columns:repeat(var(--cols),minmax(0,1fr))]" style={{ ["--cols" as string]: String(cols) }}>
      {stages.map((s, i) => {
        const last = i === stages.length - 1;
        const rowEnd = (i + 1) % cols === 0;
        return (
          <li key={s.id} className="relative grid grid-cols-[1.75rem_minmax(0,1fr)] gap-x-4 pb-8 last:pb-0 md:block md:pb-0">
            {/* The rail: down the side on a phone, across to the next point from tablet up. */}
            {!last && <span aria-hidden className={`absolute left-[13px] top-8 h-[calc(100%-2rem)] w-0.5 rounded-full md:hidden ${t.line}`} />}
            {!last && !rowEnd && <span aria-hidden className={`absolute left-9 right-[-1.5rem] top-[13px] hidden h-0.5 rounded-full md:block ${t.line}`} />}
            <span aria-hidden className={`relative z-10 flex h-7 w-7 items-center justify-center rounded-full bg-canvas ring-2 ${t.ring}`}>
              <span className={`h-2.5 w-2.5 rounded-full ${t.dot}`} />
            </span>
            <div className="md:mt-4 md:pr-3">
              <p className="hp-figures font-display text-[22px] font-semibold leading-tight text-label-primary sm:text-[24px]">{s.label}</p>
              <ul className="mt-2 space-y-2">
                {s.items.map((item) => (
                  <li key={item} className="text-[15.5px] leading-relaxed text-label-secondary">
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
