"use client";

/**
 * The answer to the question the clinician came with, before any
 * configuration: what opening takes and when the practice pays its own
 * way, the month it draws level with a job, what a group earns after paying
 * its clinicians, what the practice costs to run, or, for a practice that
 * exists, what it earns and costs now. While a change is previewed the
 * figures are the changed practice's, with the practice as it is beside
 * them.
 *
 * Every figure is the engines' own (`answerPractice`); this component
 * chooses which to show and words them. Gross is never called income,
 * operating profit is never called take-home pay, and a projection is never
 * an outcome.
 */

import { useId, useState } from "react";
import { formatDollars, formatSessions, ASSUMPTION_LABELS } from "@/domains/practice-economics";
import type { EntryContract, PracticeAnswers } from "@/domains/architect/plan";
import { CashCurve, MoneyBar } from "./MoneyVisuals";

/** A headline figure: exact once every assumption is the clinician's, rounded to the thousand while any is an example. */
export function approx(cents: number, examples: boolean): string {
  if (!examples) return formatDollars(cents);
  return `about ${formatDollars(Math.round(cents / 100_000) * 100_000)}`;
}

interface Figure {
  id: string;
  value: React.ReactNode;
  label: string;
  note?: React.ReactNode;
  /** The practice as it is, while a change is previewed. */
  now?: string | null;
  action?: React.ReactNode;
}

/** What the job pays, entered in place; the comparison follows it. */
export function SalaryInline({ initial, onSet }: { initial?: number; onSet: (cents: number | null) => void }) {
  const [value, setValue] = useState(initial ? String(Math.round(initial / 100)) : "");
  const id = useId();
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const dollars = Number(value.replace(/[^0-9.]/g, ""));
        onSet(Number.isFinite(dollars) && dollars > 0 ? Math.round(dollars * 100) : null);
      }}
      className="flex flex-wrap items-center gap-2"
    >
      <label htmlFor={id} className="sr-only">
        What does your job pay a year?
      </label>
      <span className="relative">
        <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[14px] text-label-tertiary">$</span>
        <input
          id={id}
          inputMode="numeric"
          autoComplete="off"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder="Salary, e.g. 95,000"
          className="h-11 w-44 rounded-full border border-separator-opaque bg-white pl-7 pr-3 text-[15px] tabular-nums text-label-primary placeholder:text-label-quaternary focus:border-evergreen-600 focus:outline-none focus:ring-2 focus:ring-evergreen-100"
        />
      </span>
      <button type="submit" className="h-11 rounded-full bg-evergreen-800 px-4 text-[14px] font-semibold text-white hover:bg-evergreen-900">
        {initial ? "Update" : "Compare"}
      </button>
    </form>
  );
}

function FigureView({ f, big = false, compact = false }: { f: Figure; big?: boolean; compact?: boolean }) {
  return (
    <div className="min-w-0">
      <p className="text-[14.5px] font-semibold text-label-primary">{f.label}</p>
      <p className={`mt-1.5 font-display font-semibold leading-none tracking-[-0.02em] text-label-primary tabular-nums ${compact ? "text-[28px] sm:text-[32px]" : big ? "text-[40px] sm:text-[48px]" : "text-[30px] sm:text-[34px]"}`}>{f.value}</p>
      {f.now && <p className="mt-1.5 text-[13.5px] font-medium text-sky-800">Now {f.now}</p>}
      {f.note && <p className="mt-1.5 text-[13.5px] leading-snug text-label-secondary">{f.note}</p>}
      {f.action && <div className="mt-3">{f.action}</div>}
    </div>
  );
}

// "2.3 sessions a week": the figure always carries what it counts.
const sessions = (n: number | null) => (n === null ? "Never" : `${formatSessions(n)} ${n === 1 ? "session" : "sessions"} a week`);

export function AnswerBand({
  entry,
  answers,
  ghost,
  slower,
  opening,
  previewing,
  aside,
  note,
  compact = false,
  showFigures = true,
  onSalary,
  onOpenNumbers,
}: {
  entry: EntryContract;
  answers: PracticeAnswers;
  ghost: PracticeAnswers | null;
  /** The same practice if the caseload fills more slowly, for opening plans. */
  slower: PracticeAnswers | null;
  opening: boolean;
  previewing: boolean;
  /** The entry's own answer when it is not a figure (choosing a tool, the work left to you). */
  aside?: React.ReactNode;
  /** What the figures leave out, for this kind of change. */
  note?: React.ReactNode;
  /** The answer to the question alone, in a row: the money in full is shown elsewhere. */
  compact?: boolean;
  /** Off when the answer's figures are already on the page: the money in time and in a year only. */
  showFigures?: boolean;
  onSalary: (cents: number | null) => void;
  onOpenNumbers: () => void;
}) {
  const f = answers.figures;
  const g = ghost?.figures ?? null;
  const examples = answers.certainty.examples.length > 0;
  const changed = (a: string, b: string | null | undefined) => (b !== undefined && b !== null && a !== b ? b : null);

  if (answers.withheld) {
    return (
      <section aria-labelledby={compact ? "answer-title" : "money-title"} className="rounded-[28px] bg-white p-6 ring-1 ring-separator sm:p-8">
        <h2 id={compact ? "answer-title" : "money-title"} className="hp-heading">
          Your visits and fees decide this
        </h2>
        <p className="mt-2 max-w-[46rem] text-[15.5px] leading-relaxed text-label-secondary">{answers.withheld}</p>
        <button type="button" onClick={onOpenNumbers} className="mt-5 min-h-[44px] rounded-full bg-evergreen-800 px-5 text-[15px] font-semibold text-white hover:bg-evergreen-900">
          Set visits and fees
        </button>
        {aside && <div className="mt-6 border-t border-separator pt-6">{aside}</div>}
      </section>
    );
  }
  if (!f) {
    return (
      <section className="rounded-[28px] bg-caution-50 p-6 text-[15px] text-label-primary ring-1 ring-caution-200">
        These numbers do not describe a working practice yet: {answers.issues?.map((i) => i.message).join(" ")}{" "}
        <button type="button" onClick={onOpenNumbers} className="font-semibold underline underline-offset-4">
          Fix them
        </button>
      </section>
    );
  }

  const salary = answers.salary;
  const runway = answers.runway;
  const be = f.breakEven.sessionsPerWeek;
  const beText = sessions(be);
  const beNote = f.breakEven.shareOfCapacity !== null && answers.capacity ? `Held sessions that cover every cost: ${Math.round(f.breakEven.shareOfCapacity * 100)}% of a full caseload of ${formatSessions(answers.capacity.perWeek)}.` : "Held sessions that cover every cost.";
  const openText = approx(f.startup.totalCents, examples);
  const slowerOpen = slower?.figures && Math.abs(slower.figures.startup.totalCents - f.startup.totalCents) >= 50_000 ? approx(slower.figures.startup.totalCents, examples) : null;
  const openNote = (
    <>
      {formatDollars(f.startup.oneTimeCents)} to set up{f.startup.rampShortfallCents ? `, ${formatDollars(f.startup.rampShortfallCents)} while the caseload fills` : ""}
      {f.startup.reserveCents ? ` and a ${formatDollars(f.startup.reserveCents)} reserve` : ""}.{slowerOpen ? ` ${slowerOpen.replace(/^about /, "About ")} if the caseload fills more slowly.` : ""}
    </>
  );
  const software = answers.software;
  const softwareText = `${software.knownMaxMonthlyCents > software.knownMonthlyCents ? `${formatDollars(software.knownMonthlyCents)} to ${formatDollars(software.knownMaxMonthlyCents)}` : formatDollars(software.knownMonthlyCents)}`;
  const gSoftware = ghost ? `${ghost.software.knownMaxMonthlyCents > ghost.software.knownMonthlyCents ? `${formatDollars(ghost.software.knownMonthlyCents)} to ${formatDollars(ghost.software.knownMaxMonthlyCents)}` : formatDollars(ghost.software.knownMonthlyCents)}` : null;
  const profitNote = answers.headcount > 1 ? "A year at full caseloads, before you pay yourself and before income and self-employment tax." : "A year at a full caseload. Before you pay yourself, and before income and self-employment tax: not take-home pay.";

  let figures: Figure[];
  switch (entry.id) {
    case "leave-job":
      figures = [
        salary
          ? {
              id: "level",
              value: salary.levelMonth !== null ? `Month ${salary.levelMonth}` : "Not in 2 years",
              label: "When your practice draws level with your job",
              now: changed(salary.levelMonth !== null ? `month ${salary.levelMonth}` : "not in 2 years", ghost?.salary ? (ghost.salary.levelMonth !== null ? `month ${ghost.salary.levelMonth}` : "not in 2 years") : null),
              note: `By then it has paid back its setup costs and every month of the ${formatDollars(salary.targetAnnualCents)} salary you gave up, before income tax, self-employment tax and the benefits a job pays for.`,
            }
          : { id: "level", value: "Your salary?", label: "Add what your job pays to see the month you would draw level", action: <SalaryInline onSet={onSalary} /> },
        salary
          ? {
              id: "savings",
              value: approx(salary.savingsNeededCents, examples),
              label: "Savings to keep your salary until then",
              now: changed(approx(salary.savingsNeededCents, examples), ghost?.salary ? approx(ghost.salary.savingsNeededCents, examples) : null),
              note: f.startup.reserveCents > 0 ? `Including a ${formatDollars(f.startup.reserveCents)} reserve.` : undefined,
              action: <SalaryInline onSet={onSalary} initial={salary.targetAnnualCents} />,
            }
          : { id: "open", value: openText, label: "Cash to open", note: openNote, now: changed(openText, g ? approx(g.startup.totalCents, examples) : null) },
        { id: "be", value: beText, label: "Covers its costs at", note: beNote, now: changed(beText, g ? sessions(g.breakEven.sessionsPerWeek) : null) },
      ];
      break;
    case "group":
      figures = [
        { id: "profit", value: approx(f.annual.operatingProfitCents, examples), label: `Operating profit with ${answers.headcount} clinicians`, note: "A year at full caseloads, after paying the clinicians you hire and before you pay yourself or any tax.", now: changed(approx(f.annual.operatingProfitCents, examples), g ? approx(g.annual.operatingProfitCents, examples) : null) },
        { id: "be", value: beText, label: "Covers its costs at", note: beNote, now: changed(beText, g ? sessions(g.breakEven.sessionsPerWeek) : null) },
        { id: "open", value: openText, label: "Cash to open", note: openNote, now: changed(openText, g ? approx(g.startup.totalCents, examples) : null) },
      ];
      break;
    case "costs": {
      const lastMonth = f.monthly[f.monthly.length - 1];
      const monthly = lastMonth ? approx(lastMonth.costsCents, examples) : "Not known";
      figures = [
        { id: "costs", value: monthly, label: "To run it, a month", note: "Every operating cost entered, at a full caseload, before you pay yourself. Costs not entered are not in it.", now: g ? changed(monthly, approx(g.monthly[g.monthly.length - 1]?.costsCents ?? 0, examples)) : null },
        { id: "be", value: beText, label: "Covers them at", note: beNote, now: changed(beText, g ? sessions(g.breakEven.sessionsPerWeek) : null) },
        ...(opening ? [{ id: "open", value: openText, label: "Cash to open", note: openNote, now: changed(openText, g ? approx(g.startup.totalCents, examples) : null) }] : []),
      ];
      break;
    }
    default:
      figures = opening
        ? [
            { id: "open", value: openText, label: "Cash to open", note: openNote, now: changed(openText, g ? approx(g.startup.totalCents, examples) : null) },
            { id: "be", value: beText, label: "Covers its costs at", note: beNote, now: changed(beText, g ? sessions(g.breakEven.sessionsPerWeek) : null) },
            {
              id: "repaid",
              value: runway?.paybackMonth != null ? `Month ${runway.paybackMonth}` : runway && runway.oneTimeCents > 0 ? "Not in 2 years" : "—",
              label: "Setup costs repaid by",
              note: runway?.fullCaseloadMonth != null && runway.fullCaseloadMonth > 1 ? `${examples ? "In this example the caseload fills" : "The caseload fills"} by month ${runway.fullCaseloadMonth}; how fast a caseload really fills is not known.` : undefined,
              now: changed(runway?.paybackMonth != null ? `month ${runway.paybackMonth}` : "", ghost?.runway ? (ghost.runway.paybackMonth != null ? `month ${ghost.runway.paybackMonth}` : "") : null),
            },
          ]
        : [
            { id: "profit", value: approx(f.annual.operatingProfitCents, examples), label: "Operating profit", note: profitNote, now: changed(approx(f.annual.operatingProfitCents, examples), g ? approx(g.annual.operatingProfitCents, examples) : null) },
            { id: "be", value: beText, label: "Covers its costs at", note: beNote, now: changed(beText, g ? sessions(g.breakEven.sessionsPerWeek) : null) },
            { id: "software", value: softwareText, label: "Software, a month", note: `From each tool’s lowest to highest published plan, for ${answers.headcount === 1 ? "one clinician" : `${answers.headcount} clinicians`}${software.unpriced ? `; ${software.unpriced} without a published price` : ""}.`, now: changed(softwareText, gSoftware) },
          ];
  }

  if (compact) {
    return (
      <section aria-labelledby="answer-title" className="rounded-[24px] bg-white/80 px-5 py-5 ring-1 ring-separator sm:px-7">
        <h2 id="answer-title" data-heading="sans" className="text-[13px] font-semibold text-label-tertiary">
          {entry.id === "costs" ? "What it costs" : entry.id === "leave-job" ? "Against your job" : opening ? "What opening takes" : "What it earns and costs"}
        </h2>
        <div className="mt-3 grid gap-x-8 gap-y-5 sm:grid-cols-3">
          {figures.map((x) => (
            <FigureView key={x.id} f={{ ...x, note: x.id === "level" || x.id === "savings" ? x.note : undefined }} compact />
          ))}
        </div>
        {aside && <div className="mt-5 border-t border-separator pt-5">{aside}</div>}
        <p className="mt-4 text-[13px] text-label-secondary">
          {examples ? "Built on example figures, marked where they appear. " : ""}
          <a href="#money" className="font-medium text-evergreen-700 underline decoration-evergreen-200 underline-offset-4 hover:decoration-evergreen-600">
            The money in full
          </a>
        </p>
      </section>
    );
  }

  const curve = opening && runway && (entry.id !== "costs" || !previewing);
  return (
    <section id="money" aria-labelledby="money-title" className="scroll-mt-28 rounded-[28px] bg-white p-5 ring-1 ring-separator sm:p-8">
      <h2 id="money-title" className="hp-heading">
        {previewing ? <span className="text-sky-800">The money, with this change</span> : "The money"}
      </h2>
      <div className={`mt-4 grid gap-8 ${curve && showFigures ? "lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.3fr)] lg:gap-12" : ""}`}>
        {showFigures && (
          <div className={`grid gap-6 ${curve ? "sm:grid-cols-3 lg:grid-cols-1" : "sm:grid-cols-3"}`}>
            {figures.map((x, i) => (
              <FigureView key={x.id} f={x} big={i === 0} />
            ))}
          </div>
        )}
        {curve && runway && (
          <div className={`min-w-0 ${showFigures ? "lg:border-l lg:border-separator lg:pl-12" : ""}`}>
            <h3 className="text-[15px] font-semibold text-label-primary">The first two years, month by month</h3>
            <div className="mt-4">
              <CashCurve
                runway={runway}
                ghost={ghost?.runway ?? null}
                slower={!previewing ? (slower?.runway ?? null) : null}
                label={`Cash after setup costs over the first two years: ${formatDollars(runway.oneTimeCents)} to set up${runway.paybackMonth !== null ? `, repaid by month ${runway.paybackMonth}` : ", not repaid within two years"}${runway.salaryLevelMonth !== null ? `; level with your job by month ${runway.salaryLevelMonth}` : ""}.`}
              />
            </div>
          </div>
        )}
      </div>
      {aside && <div className="mt-8 border-t border-separator pt-6">{aside}</div>}
      <div className="mt-8 border-t border-separator pt-5">
        <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
          <h3 className="text-[15px] font-semibold text-label-primary">{answers.headcount > 1 ? "A year at full caseloads" : "A year at a full caseload"}</h3>
          <p className="text-[13px] text-label-tertiary">Operating profit is what is left before you pay yourself and before income and self-employment tax.</p>
        </div>
        <div className="mt-3">
          <MoneyBar figures={f} ghost={g} />
        </div>
      </div>
      {note && <p className="mt-4 text-[13.5px] leading-relaxed text-label-secondary">{note}</p>}
      <p className="mt-4 text-[13px] leading-relaxed text-label-tertiary">
        {examples ? (
          <>
            Built on {answers.certainty.examples.length === 1 ? "one group of example figures" : `${answers.certainty.examples.length} groups of example figures`} ({answers.certainty.examples.slice(0, 3).map((k) => ASSUMPTION_LABELS[k].toLowerCase()).join(", ")}
            {answers.certainty.examples.length > 3 ? " and more" : ""}), marked wherever they appear.{" "}
          </>
        ) : (
          <>Every assumption is one you set. </>
        )}
        {answers.certainty.excluded.length > 0 && <>Not counted because not entered: {answers.certainty.excluded.map((x) => x.label.toLowerCase()).join(", ")}. </>}
        <button type="button" onClick={onOpenNumbers} className="font-medium text-evergreen-700 underline decoration-evergreen-200 underline-offset-4 hover:decoration-evergreen-600">
          Every assumption
        </button>
      </p>
    </section>
  );
}
