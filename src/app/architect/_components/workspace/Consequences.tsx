"use client";

/**
 * A change, previewed across the whole practice: the stages it reaches, the
 * figures it moves (with the practice as it is beside them), why they move,
 * and six plain answers: what changes, what stays the same, what costs more
 * or less, what is no longer needed, what it takes and what is not known.
 * Everything is read from `consequenceView` (the engines' own explanation);
 * nothing changes until the clinician applies it, and applying can be undone.
 */

import { useEffect, useRef } from "react";
import { ArrowLeftRight, CircleHelp, CircleMinus, Coins, Equal, ListChecks, X } from "lucide-react";
import type { ConsequenceGroupId, ConsequenceView } from "@/domains/architect/plan";
import type { JourneyStageId } from "@/domains/architect/world/practice-map";
import { STAGE_UI, type IconType } from "./stage-ui";

const GROUP_ICON: Record<ConsequenceGroupId, IconType> = {
  changes: ArrowLeftRight,
  same: Equal,
  costs: Coins,
  gone: CircleMinus,
  takes: ListChecks,
  unknown: CircleHelp,
};

const NOTHING: Record<ConsequenceGroupId, string> = {
  changes: "Nothing in the model.",
  same: "Nothing stays as it is.",
  costs: "No cost moves.",
  gone: "Nothing.",
  takes: "Nothing new to do.",
  unknown: "Nothing beyond what the practice already assumes.",
};

const TONE: Record<"better" | "worse" | "neutral", string> = {
  better: "bg-botanical-100 text-botanical-800",
  worse: "bg-terracotta-50 text-terracotta-800",
  neutral: "bg-fill-quaternary text-label-secondary",
};

export function Consequences({
  phrase,
  view,
  stages,
  withheld,
  stale,
  scrollOnOpen = true,
  actionsId,
  controls,
  onApply,
  onCompare,
  onCancel,
  onSetVisits,
}: {
  /** Completes "What would change if you …" ("took insurance as well"). */
  phrase: string;
  view: ConsequenceView;
  stages: JourneyStageId[];
  withheld: boolean;
  /** Being worked out again after the practice changed; cannot be applied yet. */
  stale: boolean;
  /** Bring it into view when it opens (not when it opens with the page). */
  scrollOnOpen?: boolean;
  /** The actions row's id, so the page can tell when they are out of view. */
  actionsId?: string;
  /** This version's own assumptions, adjustable in the preview only. */
  controls?: React.ReactNode;
  onApply: () => void;
  onCompare: () => void;
  onCancel: () => void;
  onSetVisits: () => void;
}) {
  const box = useRef<HTMLElement>(null);
  const opened = useRef<string | null>(null);
  useEffect(() => {
    // Bring the consequences into view once per change, without jumping past the choice.
    if (opened.current === phrase) return;
    opened.current = phrase;
    if (!scrollOnOpen) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    box.current?.scrollIntoView({ block: "nearest", behavior: reduce ? "auto" : "smooth" });
  }, [phrase, scrollOnOpen]);
  const lit = new Set(view.stages.filter((s) => s.affected).map((s) => s.stageId));
  const title = `What would change if you ${phrase}?`;

  return (
    <section ref={box} aria-label={title} className="hp-panel-in scroll-mb-24 rounded-[28px] bg-sky-50 p-5 ring-1 ring-sky-200 sm:p-8">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-[13px] font-semibold text-sky-800">A preview: nothing has changed yet</p>
          <h2 className="hp-heading mt-1.5">{title}</h2>
        </div>
        <button type="button" onClick={onCancel} aria-label="Close the preview" className="-mr-1 shrink-0 rounded-full p-2.5 text-label-tertiary hover:bg-white hover:text-label-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-evergreen-500/50">
          <X aria-hidden className="h-4 w-4" />
        </button>
      </div>

      {/* Where in the practice it lands. */}
      <ol aria-label="Stages this reaches" className="mt-5 flex flex-wrap items-center gap-x-1.5 gap-y-2">
        {stages.map((id, i) => (
          <li key={id} className="flex items-center gap-1.5">
            <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[13px] font-medium ${lit.has(id) ? "bg-white text-sky-800 ring-2 ring-sky-400" : "text-label-secondary ring-1 ring-separator"}`}>
              {lit.has(id) && <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-sky-500" />}
              {STAGE_UI[id].title}
              <span className="sr-only">{lit.has(id) ? ": changes" : ": stays as it is"}</span>
            </span>
            {i < stages.length - 1 && <span aria-hidden className="text-label-quaternary">→</span>}
          </li>
        ))}
      </ol>

      {/* The figures it moves, with the practice as it is beside them. */}
      {withheld ? (
        <div className="mt-6 flex flex-wrap items-center gap-3 rounded-2xl bg-white px-5 py-4 ring-1 ring-sky-100">
          <p className="text-[15px] text-label-secondary">The money is shown once you set your own visits and fees.</p>
          <button type="button" onClick={onSetVisits} className="min-h-[40px] rounded-full bg-evergreen-800 px-4 text-[14px] font-semibold text-white hover:bg-evergreen-900">
            Set visits and fees
          </button>
        </div>
      ) : view.figures.length > 0 ? (
        <dl className="mt-6 grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-[repeat(auto-fit,minmax(200px,1fr))]">
          {view.figures.map((f) => (
            <div key={f.id} className="flex min-w-0 flex-col rounded-2xl bg-white p-3.5 ring-1 ring-sky-100 sm:p-4">
              <dt className="text-[13px] leading-snug text-label-secondary">{f.label}</dt>
              <dd className="mt-1.5 font-display text-[22px] font-semibold leading-tight tracking-[-0.01em] text-label-primary tabular-nums sm:text-[26px]">{f.next}</dd>
              <dd className="mt-2 flex flex-wrap items-center gap-2 text-[13px] text-label-tertiary">
                <span>Now {f.now}</span>
                {f.delta && <span className={`rounded-full px-2 py-0.5 text-[12px] font-semibold ${TONE[f.tone]}`}>{f.delta}</span>}
              </dd>
            </div>
          ))}
        </dl>
      ) : null}
      {view.outcomes.length > 0 && <p className="mt-4 max-w-[60rem] text-[14.5px] leading-relaxed text-label-primary">{view.outcomes.join(" ")}</p>}
      {controls}

      {/* Six plain answers. */}
      <div className="mt-7 grid gap-x-8 gap-y-6 md:grid-cols-2 xl:grid-cols-3">
        {view.groups.map((g) => {
          const Icon = GROUP_ICON[g.id];
          const empty = g.lines.length === 0;
          return (
            <div key={g.id} className="min-w-0">
              <h3 className="flex items-center gap-2 text-[14.5px] font-semibold text-label-primary">
                <Icon aria-hidden className={`h-[18px] w-[18px] shrink-0 ${empty ? "text-label-quaternary" : "text-sky-700"}`} />
                {g.title}
              </h3>
              {empty ? (
                <p className="mt-1.5 pl-[26px] text-[14px] text-label-secondary">{NOTHING[g.id]}</p>
              ) : (
                <ul className="mt-1.5 space-y-1.5 pl-[26px]">
                  {g.lines.map((l) => (
                    <li key={l} className="text-[14px] leading-snug text-label-primary">
                      {l}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          );
        })}
      </div>

      <div id={actionsId} className="mt-8 flex flex-col gap-3 border-t border-sky-200 pt-6 sm:flex-row sm:flex-wrap sm:items-center">
        <button type="button" onClick={onApply} disabled={stale} className="min-h-[48px] rounded-full bg-evergreen-800 px-6 text-[15px] font-semibold text-white hover:bg-evergreen-900 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-evergreen-500/50 disabled:opacity-50">
          Apply to my practice
        </button>
        <button type="button" onClick={onCompare} className="min-h-[48px] rounded-full bg-white px-6 text-[15px] font-semibold text-label-primary ring-1 ring-separator hover:ring-evergreen-300 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-evergreen-500/50">
          Compare side by side
        </button>
        <button type="button" onClick={onCancel} className="min-h-[48px] rounded-full px-4 text-[15px] font-medium text-label-secondary hover:text-label-primary focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-evergreen-500/50">
          Keep my practice as it is
        </button>
        <p className="text-[13px] text-label-secondary sm:ml-auto">{stale ? "Working it out again…" : "Applying it can be undone."}</p>
      </div>
    </section>
  );
}
