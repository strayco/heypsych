/**
 * Pathway: an ordered sequence people move through (getting assessed, how a
 * correction is checked, levels of care). Steps come from structured data;
 * the component only draws them. Horizontal from tablet up, vertical on a
 * phone, always an ordered list underneath, so it reads the same to a screen
 * reader as it looks.
 */

import type { PathwayStep } from "@/domains/visual/schema";
export type { PathwayStep };

const TONES = {
  evergreen: { node: "bg-evergreen-800 text-white", line: "bg-evergreen-200", meta: "text-evergreen-800" },
  sky: { node: "bg-sky-700 text-white", line: "bg-sky-200", meta: "text-sky-800" },
  terracotta: { node: "bg-terracotta-600 text-white", line: "bg-terracotta-200", meta: "text-terracotta-800" },
} as const;

export function Pathway({ steps, label, tone = "evergreen", columns, vertical = false }: { steps: PathwayStep[]; label: string; tone?: keyof typeof TONES; /** Steps per row from tablet up; defaults to all in one row up to 5. */ columns?: number; /** Down the side at every size, for steps with longer text. */ vertical?: boolean }) {
  if (steps.length === 0) return null;
  const t = TONES[tone];
  if (vertical) {
    return (
      <ol aria-label={label}>
        {steps.map((s, i) => (
          <li key={s.id} className="relative grid grid-cols-[2.25rem_minmax(0,1fr)] gap-x-3.5 pb-6 last:pb-0">
            {i < steps.length - 1 && <span aria-hidden className={`absolute left-[17px] top-10 h-[calc(100%-2.5rem)] w-0.5 rounded-full ${t.line}`} />}
            <span aria-hidden className={`relative z-10 flex h-9 w-9 items-center justify-center rounded-full text-[14px] font-semibold tabular-nums ${t.node}`}>{i + 1}</span>
            <div className="pt-1.5">
              <p className="text-[15.5px] font-semibold leading-snug text-label-primary">{s.title}</p>
              {s.meta && <p className={`mt-0.5 text-[12.5px] font-medium ${t.meta}`}>{s.meta}</p>}
              {s.detail && <p className="mt-1 text-[14.5px] leading-relaxed text-label-secondary">{s.detail}</p>}
            </div>
          </li>
        ))}
      </ol>
    );
  }
  const cols = columns ?? Math.min(steps.length, 5);
  return (
    <ol aria-label={label} className="grid gap-x-5 gap-y-0 md:gap-y-8 md:[grid-template-columns:repeat(var(--cols),minmax(0,1fr))]" style={{ ["--cols" as string]: String(cols) }}>
      {steps.map((s, i) => {
        const last = i === steps.length - 1;
        const rowEnd = (i + 1) % cols === 0;
        return (
          <li key={s.id} className="relative grid grid-cols-[2.25rem_minmax(0,1fr)] gap-x-3.5 pb-7 md:block md:pb-0">
            {/* The connector: down the side on a phone, across to the next step from tablet up. */}
            {!last && <span aria-hidden className={`absolute left-[17px] top-10 h-[calc(100%-2.5rem)] w-0.5 rounded-full md:hidden ${t.line}`} />}
            {!last && !rowEnd && <span aria-hidden className={`absolute left-12 right-0 top-[17px] hidden h-0.5 rounded-full md:block ${t.line}`} />}
            <span aria-hidden className={`relative z-10 flex h-9 w-9 items-center justify-center rounded-full text-[14px] font-semibold tabular-nums ${t.node}`}>{i + 1}</span>
            <div className="md:mt-3.5 md:pr-4">
              <p className="text-[15.5px] font-semibold leading-snug text-label-primary">{s.title}</p>
              {s.meta && <p className={`mt-0.5 text-[12.5px] font-medium ${t.meta}`}>{s.meta}</p>}
              {s.detail && <p className="mt-1 text-[14px] leading-relaxed text-label-secondary">{s.detail}</p>}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
