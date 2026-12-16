"use client";

/**
 * Choosing what to compare: every change worth trying on this practice,
 * grouped by what it changes, each already worked out and labelled with a
 * year's operating profit in words.
 */

import { Loader2 } from "lucide-react";
import type { ChangeFragment } from "@/domains/architect/plan";

export interface PickerItem {
  id: string;
  label: string;
  group: string;
  headline: ChangeFragment[] | null;
  detail?: string;
}

const TONE = { better: "text-positive-700", worse: "text-negative-600", neutral: "text-label-secondary" } as const;

export function ScenarioPicker({ items, onPick }: { items: PickerItem[]; onPick: (id: string) => void }) {
  const groups = [...new Set(items.map((i) => i.group))];
  if (items.length === 0) return <p className="text-[14px] text-label-secondary">Everything worth comparing is already in the table.</p>;
  return (
    <div className="space-y-7">
      {groups.map((g) => (
        <section key={g} aria-label={g}>
          <h3 className="text-[11.5px] font-semibold uppercase tracking-[0.08em] text-label-tertiary">{g}</h3>
          <ul className="mt-2 divide-y divide-separator border-y border-separator">
            {items
              .filter((i) => i.group === g)
              .map((item) => {
                const [primary, secondary] = item.headline ?? [];
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      disabled={!item.headline}
                      onClick={() => onPick(item.id)}
                      className="flex w-full items-start justify-between gap-4 py-3 text-left hover:bg-fill-quaternary/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent disabled:cursor-default"
                    >
                      <span className="min-w-0">
                        <span className="block text-[15px] text-label-primary">{item.label}</span>
                        {(secondary || item.detail) && <span className="mt-0.5 block text-[12.5px] text-label-secondary">{item.detail ?? secondary?.text}</span>}
                      </span>
                      <span className={`shrink-0 text-right text-[13.5px] tabular-nums ${primary ? TONE[primary.tone] : ""}`}>
                        {item.headline ? primary?.text : <Loader2 aria-label="Working it out" className="h-3.5 w-3.5 animate-spin text-label-quaternary" />}
                      </span>
                    </button>
                  </li>
                );
              })}
          </ul>
        </section>
      ))}
    </div>
  );
}
