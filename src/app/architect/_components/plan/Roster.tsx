"use client";

/**
 * The tools that run the practice: each product once, with the work it does
 * here in plain words and what it costs at this practice's headcount. A
 * platform reads as one line carrying many kinds of work; a specialist as
 * one carrying one. During a preview, tools coming in and going out are
 * marked in place, so what is kept is as visible as what changes.
 */

import { ChevronRight } from "lucide-react";
import { formatDollars } from "@/domains/practice-economics";
import type { RosterTool } from "@/domains/architect/plan";
import { monogram } from "@/components/tools/ToolMark";

export function ToolMark({ name, tone = "plain" }: { name: string; tone?: "plain" | "new" | "leaving" }) {
  return (
    <span
      aria-hidden
      className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border text-[12px] font-semibold tracking-tight ${
        tone === "new" ? "border-accent-border bg-accent-tint text-accent-700" : tone === "leaving" ? "border-separator bg-transparent text-label-quaternary" : "border-separator bg-surface text-label-secondary"
      }`}
    >
      {monogram(name)}
    </span>
  );
}

export function Roster({
  tools,
  before,
  open,
  gaps = [],
  softwareCents,
  softwareBeforeCents,
  unpriced,
  onOpen,
}: {
  tools: RosterTool[];
  before?: RosterTool[] | null;
  open: string[];
  /** Parts of partly carried work that no tool here does. */
  gaps?: { name: string; parts: string[] }[];
  softwareCents: number;
  softwareBeforeCents?: number | null;
  unpriced: number;
  onOpen: (slug: string) => void;
}) {
  const beforeSlugs = new Set(before?.map((t) => t.slug) ?? tools.map((t) => t.slug));
  const leaving = before ? before.filter((t) => !tools.some((x) => x.slug === t.slug)) : [];
  const changed = softwareBeforeCents !== undefined && softwareBeforeCents !== null && softwareBeforeCents !== softwareCents;

  return (
    <div>
      <p className="flex flex-wrap items-baseline gap-x-2 text-[15px] text-label-secondary">
        {tools.length === 0 ? (
          <span>No tools chosen yet, so software is not counted.</span>
        ) : (
          <span>
            {tools.length === 1 ? "One tool" : `${tools.length} tools`},{" "}
            <span className="font-semibold tabular-nums text-label-primary">{formatDollars(softwareCents)}</span> a month
            {unpriced > 0 && <span> plus {unpriced === 1 ? "one" : unpriced} without a published price</span>}
          </span>
        )}
        {changed && <span className="text-[13px] text-label-tertiary">was {formatDollars(softwareBeforeCents!)}</span>}
      </p>

      <ul className="mt-3 divide-y divide-separator border-y border-separator">
        {tools.map((t) => {
          const isNew = !!before && !beforeSlugs.has(t.slug);
          return (
            <li key={t.slug} className={isNew ? "plan-row-in" : undefined}>
              <button
                data-print-keep
                type="button"
                onClick={() => onOpen(t.slug)}
                className="group flex w-full items-center gap-3.5 py-3.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
              >
                <ToolMark name={t.name} tone={isNew ? "new" : "plain"} />
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-baseline gap-x-2">
                    <span className="text-[16px] font-semibold text-label-primary">{t.name}</span>
                    {isNew && <span className="text-[12px] font-medium text-accent-700">new</span>}
                    {t.existing && <span className="text-[12px] text-label-tertiary">you use this</span>}
                    {t.needsReview && <span className="text-[12px] text-caution-700">check with the vendor</span>}
                  </span>
                  <span className="mt-0.5 block text-[13.5px] leading-snug text-label-secondary">
                    {t.work.join(" · ")}
                    {t.partly.length > 0 && <span className="text-label-tertiary"> — {t.partly.join(", ")} in part</span>}
                  </span>
                </span>
                <span className={`shrink-0 text-right text-[14px] tabular-nums ${t.monthlyCents === null ? "text-caution-700" : "text-label-primary"}`}>
                  {t.priceText}
                  {(() => {
                    const was = before?.find((b) => b.slug === t.slug);
                    return was && was.monthlyCents !== t.monthlyCents ? <span className="block text-[12px] text-label-tertiary">was {was.priceText}</span> : null;
                  })()}
                </span>
                <ChevronRight aria-hidden className="h-4 w-4 shrink-0 text-label-quaternary transition-transform group-hover:translate-x-0.5 print:hidden" />
              </button>
            </li>
          );
        })}
        {leaving.map((t) => (
          <li key={`leaving-${t.slug}`} className="flex items-center gap-3.5 py-3.5 opacity-70">
            <ToolMark name={t.name} tone="leaving" />
            <span className="min-w-0 flex-1">
              <span className="flex items-baseline gap-2">
                <span className="text-[16px] font-medium text-label-tertiary line-through decoration-label-quaternary">{t.name}</span>
                <span className="text-[12px] text-label-tertiary">leaves</span>
              </span>
              <span className="mt-0.5 block text-[13.5px] text-label-tertiary">{t.work.join(" · ")}</span>
            </span>
            <span className="shrink-0 text-[14px] tabular-nums text-label-tertiary line-through">{t.priceText}</span>
            <span className="w-4" />
          </li>
        ))}
        {gaps.map((g) => (
          <li key={`gap-${g.name}`} className="flex items-center gap-3.5 py-3">
            <span aria-hidden className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border border-dashed border-caution-border text-[13px] text-caution-700">
              ½
            </span>
            <span className="text-[14px] text-label-secondary">
              <span className="font-medium text-label-primary">{g.name.charAt(0).toUpperCase() + g.name.slice(1)}, in part:</span> by HeyPsych’s records, no tool here does {g.parts.join(", ")}. What covering {g.parts.length === 1 ? "it" : "them"} costs is not included.
            </span>
          </li>
        ))}
        {open.length > 0 && (
          <li className="flex items-center gap-3.5 py-3.5">
            <span aria-hidden className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border border-dashed border-caution-border text-[15px] text-caution-700">
              ?
            </span>
            <span className="text-[14px] text-label-secondary">
              <span className="font-medium text-label-primary">Not covered:</span> {open.join(", ")}. What covering {open.length === 1 ? "it" : "them"} costs is not included.
            </span>
          </li>
        )}
      </ul>
    </div>
  );
}
