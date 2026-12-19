"use client";

/**
 * The calculation, on request: everything behind the panel's figure.
 *
 * For a change being previewed: each figure it moves, now and with it; why
 * they move; this version's own assumptions where it has them (taking
 * insurance); the six plain answers (what changes, stays, costs more or
 * less, is no longer needed, takes, is not known); and a year at a full
 * caseload as one bar beside the practice as it is. For the practice
 * itself: the money in full (over time and in a year), the software and
 * the ways into every setup, the coverage and the setup plan.
 *
 * Every value is the engines' own (`consequenceView`, `answerPractice`);
 * this file lays them out.
 */

import { useEffect, useRef } from "react";
import { ArrowLeftRight, CircleHelp, CircleMinus, Coins, Equal, ListChecks } from "lucide-react";
import type { ConsequenceGroupId, ConsequenceView, EntryContract, PracticeAnswers } from "@/domains/architect/plan";
import { formatDollars, type EconomicsFigures } from "@/domains/practice-economics";
import { AnswerBand } from "./AnswerBand";
import { MoneyBar } from "./MoneyVisuals";
import type { IconType } from "./stage-ui";

const GROUP_ICON: Record<ConsequenceGroupId, IconType> = { changes: ArrowLeftRight, same: Equal, costs: Coins, gone: CircleMinus, takes: ListChecks, unknown: CircleHelp };
const NOTHING: Record<ConsequenceGroupId, string> = {
  changes: "Nothing in the model.",
  same: "Nothing stays as it is.",
  costs: "No cost moves.",
  gone: "Nothing.",
  takes: "Nothing new to do.",
  unknown: "Nothing beyond what the practice already assumes.",
};

export const MODEL_NOTE =
  "A model, not a forecast: estimates from your assumptions, not income you will receive. Not modeled: income and self-employment tax, benefits you would pay yourself, how fast demand fills, and the wait to be credentialed with insurers. No vendor pays to appear or rank in Practice Architect.";

function Section({ title, children, id }: { title: string; children: React.ReactNode; id?: string }) {
  return (
    <section id={id} className="scroll-mt-6 border-t border-separator pt-6 first:border-t-0 first:pt-0">
      <h3 className="font-display text-[24px] font-semibold tracking-[-0.012em] text-label-primary">{title}</h3>
      <div className="mt-3">{children}</div>
    </section>
  );
}

export function ChangeCalculation({
  title,
  view,
  withheld,
  figuresNow,
  figuresNext,
  controls,
  focusAssumptions,
}: {
  title: string;
  view: ConsequenceView;
  withheld: boolean;
  figuresNow: EconomicsFigures | null;
  figuresNext: EconomicsFigures | null;
  /** This version's own assumptions, adjustable in the preview only. */
  controls: React.ReactNode;
  /** Opened from "Edit assumptions": the assumptions come into view. */
  focusAssumptions: boolean;
}) {
  const assumptions = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (focusAssumptions) assumptions.current?.scrollIntoView({ block: "start" });
  }, [focusAssumptions]);
  return (
    <div className="space-y-8">
      <p className="max-w-[46rem] text-[15px] leading-relaxed text-label-secondary">
        {title}, worked out across the whole practice. The practice as it is stays untouched until the change is applied.
      </p>
      {!withheld && view.figures.length > 0 && (
        <Section title="The figures it moves">
          {/* Phones: one figure per row, stacked, so nothing runs off the side; wider screens: the table. */}
          <ul className="divide-y divide-separator sm:hidden">
            {view.figures.map((f) => (
              <li key={f.id} className="py-3">
                <p className="text-[15px] font-semibold text-label-primary">{f.label}</p>
                <p className="mt-1 flex flex-wrap items-baseline gap-x-2 text-[15px] tabular-nums">
                  <span className="text-label-secondary">Now {f.now}</span>
                  <span aria-hidden className="text-label-tertiary">→</span>
                  <span className="sr-only">, with the change </span>
                  <span className="font-semibold text-label-primary">{f.next}</span>
                </p>
                {f.delta && <p className={`mt-0.5 text-[14px] ${f.tone === "worse" ? "text-terracotta-700" : f.tone === "better" ? "text-evergreen-800" : "text-label-secondary"}`}>{f.delta}</p>}
              </li>
            ))}
          </ul>
          <table className="hidden w-full border-collapse text-left text-[14.5px] sm:table">
            <thead>
              <tr className="border-b border-separator text-[13px] text-label-secondary">
                <th scope="col" className="py-2 pr-4 font-medium">
                  <span className="sr-only">Figure</span>
                </th>
                <th scope="col" className="py-2 pr-4 font-medium">Now</th>
                <th scope="col" className="py-2 pr-4 font-medium">With the change</th>
                <th scope="col" className="py-2 font-medium">Difference</th>
              </tr>
            </thead>
            <tbody>
              {view.figures.map((f) => (
                <tr key={f.id} className="border-b border-separator last:border-b-0">
                  <th scope="row" className="py-2.5 pr-4 font-normal text-label-primary">{f.label}</th>
                  <td className="py-2.5 pr-4 tabular-nums text-label-secondary">{f.now}</td>
                  <td className="py-2.5 pr-4 font-semibold tabular-nums text-label-primary">{f.next}</td>
                  <td className={`py-2.5 tabular-nums ${f.tone === "worse" ? "text-terracotta-700" : f.tone === "better" ? "text-evergreen-800" : "text-label-secondary"}`}>{f.delta ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {view.outcomes.length > 0 && <p className="mt-3 max-w-[52rem] text-[14.5px] leading-relaxed text-label-primary">{view.outcomes.join(" ")}</p>}
        </Section>
      )}
      {/* The version's own assumptions carry their own heading. */}
      {controls && (
        <div ref={assumptions} className="scroll-mt-6 border-t border-separator pt-2">
          {controls}
        </div>
      )}
      <Section title="Across the practice">
        <div className="grid gap-x-8 gap-y-6 md:grid-cols-2">
          {view.groups.map((g) => {
            const Icon = GROUP_ICON[g.id];
            const empty = g.lines.length === 0;
            return (
              <div key={g.id} className="min-w-0">
                <h4 className="flex items-center gap-2 text-[15px] font-semibold text-label-primary">
                  <Icon aria-hidden className={`h-[18px] w-[18px] shrink-0 ${empty ? "text-label-quaternary" : "text-evergreen-700"}`} />
                  {g.title}
                </h4>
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
      </Section>
      {!withheld && figuresNext && (
        <Section title="A year at a full caseload">
          <p className="mb-3 text-[13.5px] text-label-secondary">With the change, beside the practice as it is. Operating profit is what is left before you pay yourself and before income and self-employment tax.</p>
          <MoneyBar figures={figuresNext} ghost={figuresNow} />
        </Section>
      )}
      <p className="text-[12.5px] leading-relaxed text-label-tertiary">{MODEL_NOTE}</p>
    </div>
  );
}

export function PracticeCalculation({
  entry,
  answers,
  slower,
  opening,
  note,
  onSalary,
  onOpen,
}: {
  entry: EntryContract;
  answers: PracticeAnswers;
  slower: PracticeAnswers | null;
  opening: boolean;
  note: string | null;
  onSalary: (cents: number | null) => void;
  /** Another view of the practice: every assumption, every setup, the coverage, the setup plan, the tools in use. */
  onOpen: (sheet: "numbers" | "setups" | "coverage" | "plan" | "current") => void;
}) {
  const s = answers.software;
  const range = s.knownMaxMonthlyCents > s.knownMonthlyCents ? `${formatDollars(s.knownMonthlyCents)} to ${formatDollars(s.knownMaxMonthlyCents)}` : formatDollars(s.knownMonthlyCents);
  const link = "font-medium text-evergreen-800 underline decoration-evergreen-700/50 underline-offset-4 hover:decoration-evergreen-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-evergreen-500/60";
  return (
    <div className="space-y-8">
      <AnswerBand entry={entry} answers={answers} ghost={null} slower={slower} opening={opening} previewing={false} note={note} onSalary={onSalary} onOpenNumbers={() => onOpen("numbers")} />
      <Section title="Software">
        <p className="text-[15px] text-label-primary">
          {range} a month{s.unpriced ? `, plus ${s.unpriced} ${s.unpriced === 1 ? "tool" : "tools"} without a published price` : ""}: each tool’s lowest to highest published plan, for {answers.headcount === 1 ? "one clinician" : `${answers.headcount} clinicians`}. A price that is not published is unknown, never free.
        </p>
        <ul className="mt-4 divide-y divide-separator">
          {answers.roster.map((t) => (
            <li key={t.slug} className="flex items-baseline justify-between gap-4 py-2.5">
              <span className="min-w-0">
                <span className="text-[15px] font-semibold text-label-primary">{t.name}</span>
                <span className="block text-[13.5px] text-label-secondary">{t.work.join(", ")}</span>
              </span>
              <span className="shrink-0 text-[14px] tabular-nums text-label-secondary">{t.priceText}</span>
            </li>
          ))}
        </ul>
        <p className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-[14.5px]">
          <button type="button" onClick={() => onOpen("setups")} className={link}>
            Every complete setup
          </button>
          <button type="button" onClick={() => onOpen("coverage")} className={link}>
            Which tool does which part of the work
          </button>
          <button type="button" onClick={() => onOpen("plan")} className={link}>
            The setup plan · {answers.steps.total} steps
          </button>
          <button type="button" onClick={() => onOpen("current")} className={link}>
            The tools you use now
          </button>
        </p>
      </Section>
      <p className="text-[12.5px] leading-relaxed text-label-tertiary">{MODEL_NOTE}</p>
    </div>
  );
}
