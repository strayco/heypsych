/**
 * A medicine's common side effects with how often its record says they
 * happen, on one shared scale so lengths compare honestly: a clean figure
 * or range is drawn, anything else ("Common; rates vary") keeps the record's
 * words and draws nothing, so unknown is never drawn as zero. Where the
 * record says what helps or when it fades, that opens under the effect.
 * Server-rendered with native disclosure, so it works without JavaScript.
 */

import { rateOf } from "@/domains/visual/treatment-visuals";
import type { SideEffect } from "@/domains/treatments/experience/model";

function Bar({ low, high, scale }: { low: number; high: number; scale: number }) {
  const single = low === high;
  return (
    <span aria-hidden className="relative mt-2 block h-1.5 overflow-hidden rounded-full bg-fill-tertiary">
      <span
        className="absolute inset-y-0 rounded-full bg-sky-600"
        style={{ left: single ? 0 : `${(low / scale) * 100}%`, width: `${(((single ? high : high - low) / scale) * 100).toFixed(2)}%`, minWidth: "4px" }}
      />
    </span>
  );
}

export function SideEffectRates({ effects, name }: { effects: SideEffect[]; name: string }) {
  if (effects.length === 0) return null;
  const rows = effects.map((e, i) => ({ id: `se-${i}`, effect: e.effect, note: e.notes?.trim() || null, rate: rateOf(e.incidence) }));
  const top = Math.max(...rows.map((r) => r.rate.high ?? 0));
  const scale = Math.max(10, Math.ceil(top / 10) * 10);
  const anyDrawn = rows.some((r) => r.rate.low !== null);
  return (
    <figure>
      <ul aria-label={`Common side effects of ${name}`} className="divide-y divide-[var(--color-separator)] border-y border-separator">
        {rows.map((r) => {
          const drawn = r.rate.low !== null && r.rate.high !== null;
          const head = (
            <span className="block min-w-0 flex-1">
              <span className="flex items-baseline justify-between gap-4">
                <span className="text-[16px] font-medium leading-snug text-label-primary">{r.effect}</span>
                {r.rate.text && (r.rate.text.length <= 18 ? <span className="hp-figures shrink-0 text-[14.5px] text-label-secondary">{r.rate.text}</span> : null)}
              </span>
              {r.rate.text && r.rate.text.length > 18 && <span className="mt-0.5 block text-[14px] leading-snug text-label-secondary">{r.rate.text}</span>}
              {drawn && <Bar low={r.rate.low!} high={r.rate.high!} scale={scale} />}
            </span>
          );
          if (!r.note) {
            return (
              <li key={r.id} className="py-3.5">
                {head}
              </li>
            );
          }
          return (
            <li key={r.id}>
              <details className="group">
                <summary className="flex cursor-pointer list-none items-start gap-3 py-3.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent [&::-webkit-details-marker]:hidden">
                  {head}
                  <span aria-hidden className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[18px] leading-none text-label-tertiary transition-transform duration-200 group-open:rotate-45 motion-reduce:transition-none">
                    +
                  </span>
                  <span className="sr-only">What the record says about it</span>
                </summary>
                <p className="-mt-1 pb-4 pr-9 text-[15px] leading-relaxed text-label-secondary">{r.note}</p>
              </details>
            </li>
          );
        })}
      </ul>
      <figcaption className="mt-3 text-[13.5px] leading-relaxed text-label-tertiary">
        {anyDrawn ? `From clinical studies, as the record states them; the bars share one scale up to ${scale} in 100. Rates describe groups of people, not what will happen to any one person.` : "As the record states them; it gives no single figure to draw."}
      </figcaption>
    </figure>
  );
}
