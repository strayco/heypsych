"use client";

/**
 * What if you…: the changes worth trying on this practice, each with the
 * consequence that matters most for it, computed by the engines before the
 * clinician touches it. Choosing one shows the whole practice as it would
 * be (on a phone, the same story in place) and lets them make it so.
 */

import { Loader2 } from "lucide-react";
import { formatDollars, formatSessions } from "@/domains/practice-economics";
import type { PracticeChange, PracticeSnapshot } from "@/domains/architect/plan";
import { ChangeStory } from "./ChangeStory";
import type { WhatIfRow } from "./useWhatIfs";

const TONE = {
  better: "text-positive-700",
  worse: "text-negative-600",
  neutral: "text-label-secondary",
} as const;

function Figures({ before, after }: { before: PracticeSnapshot; after: PracticeSnapshot }) {
  const fb = before.model.economics.status === "complete" ? before.model.economics.figures : null;
  const fa = after.model.economics.status === "complete" ? after.model.economics.figures : null;
  if (!fb || !fa) return null;
  const rows: [string, string, string][] = [
    ["A year at full caseload", formatDollars(fb.annual.operatingProfitCents), formatDollars(fa.annual.operatingProfitCents)],
    [
      "Breaks even at",
      fb.breakEven.sessionsPerWeek === null ? "never" : `${formatSessions(fb.breakEven.sessionsPerWeek)}/wk`,
      fa.breakEven.sessionsPerWeek === null ? "never" : `${formatSessions(fa.breakEven.sessionsPerWeek)}/wk`,
    ],
    ["Software", `${formatDollars(before.model.cost.knownMonthlyCents)}/mo${before.model.cost.unknownCount + before.model.cost.quoteCount ? " + unpriced" : ""}`, `${formatDollars(after.model.cost.knownMonthlyCents)}/mo${after.model.cost.unknownCount + after.model.cost.quoteCount ? " + unpriced" : ""}`],
  ];
  const opening = after.project.profile.stage === "new" || after.project.profile.stage === undefined;
  if (fa.startup.totalCents > 0 || fb.startup.totalCents > 0) rows.splice(2, 0, [opening ? "To open" : "Cash needed", formatDollars(fb.startup.totalCents), formatDollars(fa.startup.totalCents)]);
  return (
    <table className="mb-4 w-full text-[13.5px] lg:hidden">
      <tbody>
        {rows.map(([label, b, a]) => (
          <tr key={label} className="border-b border-separator last:border-0">
            <th scope="row" className="py-1.5 text-left font-normal text-label-secondary">
              {label}
            </th>
            <td className="py-1.5 text-right tabular-nums text-label-tertiary">{b}</td>
            <td className="w-5 text-center text-label-quaternary" aria-hidden>
              →
            </td>
            <td className={`py-1.5 text-right tabular-nums ${a !== b ? "font-semibold text-label-primary" : "text-label-secondary"}`}>{a}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function WhatIfList({
  rows,
  pending,
  selectedId,
  leadId,
  before,
  pinned,
  onSelect,
  onAdopt,
  onAdoptPinned,
  onDismissPinned,
}: {
  rows: WhatIfRow[];
  pending: boolean;
  selectedId: string | null;
  leadId: string | null;
  before: PracticeSnapshot | null;
  /** A change previewed from elsewhere (a tool's inspector), shown above the list. */
  pinned: { phrase: string; change: PracticeChange; after: PracticeSnapshot } | null;
  onSelect: (id: string | null) => void;
  onAdopt: (row: WhatIfRow) => void;
  onAdoptPinned: () => void;
  onDismissPinned: () => void;
}) {
  const ordered = leadId ? [...rows.filter((r) => r.id === leadId), ...rows.filter((r) => r.id !== leadId)] : rows;
  return (
    <section aria-labelledby="what-if-title">
      <h2 id="what-if-title" className="font-display text-[26px] leading-tight tracking-[-0.01em] text-label-primary">
        What if you…
      </h2>
      <p className="mt-1 text-[13.5px] text-label-secondary">Each one is worked out for this practice before you choose it.</p>
      {pinned && (
        <div className="plan-story-in mt-4 rounded-2xl border border-accent-border bg-accent-tint/60 px-4 py-4">
          <p className="mb-3 text-[15.5px] font-medium text-accent-800">What if you {pinned.phrase}?</p>
          {before && <Figures before={before} after={pinned.after} />}
          <ChangeStory change={pinned.change} compact />
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <button type="button" onClick={onAdoptPinned} className="rounded-full bg-label-primary px-4 py-2 text-[14px] font-medium text-white hover:bg-label-primary/90">
              Make this my practice
            </button>
            <button type="button" onClick={onDismissPinned} className="rounded-full px-3 py-2 text-[14px] text-label-secondary hover:text-label-primary">
              Not now
            </button>
          </div>
        </div>
      )}
      <ul className="mt-4 border-t border-separator">
        {ordered.map((row, i) => {
          const selected = row.id === selectedId;
          const prevKind = ordered[i - 1]?.kind;
          const groupBreak = i > 0 && prevKind !== row.kind && (row.kind === "tools" || row.kind === "team" || prevKind === "tools");
          return (
            <li key={row.id} className={`border-b border-separator ${groupBreak ? "mt-3 border-t" : ""}`}>
              <button
                type="button"
                aria-pressed={selected}
                disabled={!row.computed}
                onClick={() => onSelect(selected ? null : row.id)}
                className={`group flex w-full items-start justify-between gap-4 py-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-canvas disabled:cursor-default ${
                  selected ? "text-accent-700" : "text-label-primary hover:text-accent-700"
                }`}
              >
                <span className="text-[15.5px] leading-snug">
                  {row.id === leadId && <span className="mb-0.5 block text-[11.5px] font-semibold uppercase tracking-[0.07em] text-accent-600">Your question</span>}
                  {row.phrase}
                </span>
                <span className="flex shrink-0 flex-col items-end gap-0.5 pt-[1px] text-right text-[13px] tabular-nums">
                  {row.computed ? (
                    row.computed.change.headline.map((h, k) => (
                      <span key={h.text} className={k === 0 ? TONE[h.tone] : "text-label-tertiary"}>
                        {h.text}
                      </span>
                    ))
                  ) : (
                    <Loader2 aria-label="Working it out" className="h-3.5 w-3.5 animate-spin text-label-quaternary" />
                  )}
                </span>
              </button>
              {selected && row.computed && (
                <div className="plan-story-in pb-4">
                  {before && <Figures before={before} after={row.computed.after} />}
                  <ChangeStory change={row.computed.change} compact />
                  <div className="mt-4 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onAdopt(row)}
                      className="rounded-full bg-label-primary px-4 py-2 text-[14px] font-medium text-white hover:bg-label-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2"
                    >
                      Make this my practice
                    </button>
                    <button
                      type="button"
                      onClick={() => onSelect(null)}
                      className="rounded-full px-3 py-2 text-[14px] text-label-secondary hover:text-label-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                    >
                      Not now
                    </button>
                  </div>
                </div>
              )}
            </li>
          );
        })}
        {pending && rows.length === 0 && (
          <li className="flex items-center gap-2 py-3 text-[14px] text-label-tertiary">
            <Loader2 className="h-3.5 w-3.5 animate-spin" /> Working out what each change would do…
          </li>
        )}
      </ul>
    </section>
  );
}
