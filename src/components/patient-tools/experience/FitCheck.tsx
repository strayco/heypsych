"use client";

/**
 * Is it right for you? Both sides of the record, side by side. Tap the lines
 * that describe you; the answer is a plain summary of what you chose, not a
 * score. Nothing leaves the page.
 */

import { useState } from "react";
import { ArrowRight, Check } from "lucide-react";

export function FitCheck({
  good,
  poor,
  toolName,
  alternativesHref,
}: {
  good: string[];
  poor: string[];
  toolName: string;
  alternativesHref: string | null;
}) {
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const toggle = (key: string) =>
    setPicked((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  const goodPicked = good.filter((g) => picked.has(`g:${g}`));
  const poorPicked = poor.filter((p) => picked.has(`p:${p}`));

  const column = (items: string[], side: "g" | "p", title: string) => (
    <div className={`rounded-[24px] p-4 sm:p-5 ${side === "g" ? "bg-botanical-50" : "bg-caution-50"}`}>
      <h3 data-heading="sans" className={`px-1 text-[15px] font-semibold ${side === "g" ? "text-botanical-800" : "text-caution-800"}`}>
        {title}
      </h3>
      <ul className="mt-3 space-y-2">
        {items.map((item) => {
          const key = `${side}:${item}`;
          const on = picked.has(key);
          return (
            <li key={key}>
              <button
                type="button"
                onClick={() => toggle(key)}
                aria-pressed={on}
                className={`flex min-h-[48px] w-full items-start gap-3 rounded-[16px] px-4 py-3 text-left text-[15px] leading-snug text-label-primary transition-[box-shadow,background-color] duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent motion-reduce:transition-none ${
                  on ? "bg-white shadow-elevated ring-2 ring-evergreen-600" : "bg-white/80 ring-1 ring-black/[0.05] hover:bg-white"
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${
                    on ? "bg-evergreen-700 text-white" : "ring-1 ring-label-quaternary"
                  }`}
                >
                  {on && <Check className="h-3 w-3" strokeWidth={3} />}
                </span>
                {item}
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );

  return (
    <div>
      <div className="grid gap-3 md:grid-cols-2">
        {good.length > 0 && column(good, "g", "A good fit if")}
        {poor.length > 0 && column(poor, "p", "Look elsewhere if")}
      </div>

      <div aria-live="polite" className="mt-4 min-h-[1.5rem]">
        {picked.size === 0 ? (
          <p className="text-[14px] text-label-tertiary">Tap anything that describes you.</p>
        ) : poorPicked.length > 0 ? (
          <div className="rounded-[18px] bg-white px-5 py-4 ring-1 ring-caution-200">
            <p className="text-[15px] text-label-primary">
              You picked {poorPicked.length === 1 ? "a reason" : `${poorPicked.length} reasons`} to look elsewhere
              {goodPicked.length > 0 ? `, and ${goodPicked.length} in its favor` : ""}. {toolName} may not be the right fit.
            </p>
            {alternativesHref && (
              <a href={alternativesHref} className="mt-2 inline-flex min-h-[36px] items-center gap-1 text-[15px] font-medium text-evergreen-700 hover:underline">
                See alternatives <ArrowRight aria-hidden className="h-4 w-4" />
              </a>
            )}
          </div>
        ) : (
          <div className="rounded-[18px] bg-white px-5 py-4 ring-1 ring-botanical-200">
            <p className="text-[15px] text-label-primary">
              {goodPicked.length === 1 ? "One reason" : `${goodPicked.length} reasons`} {toolName} could suit you, and none against.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
