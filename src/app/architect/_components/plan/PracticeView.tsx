"use client";

/**
 * The practice as it would be: what it earns, where it covers its costs,
 * what opening takes, the tools that run it and what happens next. Shows
 * either the practice or, while a change is previewed, the practice that
 * change would make, with the current one kept as a ghost.
 *
 * Renders answers computed in the domain (`answerPractice`); computes
 * nothing about money, coverage or tools itself.
 */

import { useState } from "react";
import { ArrowRight, RotateCcw, X } from "lucide-react";
import { formatDollars, formatSessions, ASSUMPTION_LABELS } from "@/domains/practice-economics";
import type { IntentionContract, PracticeAnswers } from "@/domains/architect/plan";
import { ROLE_CHOICES } from "@/domains/architect/plan";
import type { PracticeProfile } from "@/domains/architect/schemas/practice-project";
import { CapacityRuler } from "./CapacityRuler";
import { RunwayChart } from "./Runway";
import { Roster } from "./Roster";

export type SheetId = "numbers" | "setups" | "plan" | "coverage" | "details" | "current" | `tool:${string}`;

function SectionLabel({ children }: { children: React.ReactNode }) {
  return <h3 className="text-[12px] font-semibold uppercase tracking-[0.08em] text-label-tertiary">{children}</h3>;
}

/** A headline figure: exact once every assumption is the clinician's, rounded to the thousand while any is an example. */
export function approx(cents: number, examples: boolean): string {
  if (!examples) return formatDollars(cents);
  const rounded = Math.round(cents / 100_000) * 100_000;
  return `about ${formatDollars(rounded)}`;
}

/** The figure the practice has now, beside the one a previewed change would give. */
function Was({ before, after, text }: { before: number; after: number; text: string }) {
  if (before === after) return null;
  return <span className="mt-2 block font-sans text-[15px] font-normal tracking-normal text-label-tertiary sm:ml-4 sm:mt-0 sm:inline-block sm:align-middle">{text}</span>;
}

function SalaryField({ initial, onSet, label }: { initial: number | null; onSet: (cents: number | null) => void; label: string }) {
  const [value, setValue] = useState(initial ? String(Math.round(initial / 100)) : "");
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const dollars = Number(value.replace(/[^0-9.]/g, ""));
    onSet(Number.isFinite(dollars) && dollars > 0 ? Math.round(dollars * 100) : null);
  };
  return (
    <form onSubmit={submit} className="mt-4 flex flex-wrap items-center gap-2">
      <label htmlFor="plan-salary" className="w-full text-[14.5px] text-label-secondary sm:w-auto">
        {label}
      </label>
      <span className="relative">
        <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[15px] text-label-tertiary">$</span>
        <input
          id="plan-salary"
          inputMode="numeric"
          autoComplete="off"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder="e.g. 72,000"
          className="w-36 rounded-full border border-separator bg-surface py-2 pl-7 pr-3 text-[15px] tabular-nums text-label-primary placeholder:text-label-quaternary focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent-tint"
        />
      </span>
      <button type="submit" className="rounded-full border border-label-primary px-4 py-2 text-[14px] font-medium text-label-primary hover:bg-label-primary hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent">
        {initial ? "Update" : "Compare"}
      </button>
      {initial !== null && (
        <button type="button" onClick={() => onSet(null)} className="rounded-full px-3 py-2 text-[13.5px] text-label-tertiary hover:text-label-secondary">
          Remove
        </button>
      )}
    </form>
  );
}

export interface PracticeViewProps {
  intention: IntentionContract;
  profile: PracticeProfile;
  answers: PracticeAnswers;
  /** The current practice while a change is previewed. */
  ghost: PracticeAnswers | null;
  previewPhrase: string | null;
  lastChange: { phrase: string } | null;
  onAdoptPreview: () => void;
  onCancelPreview: () => void;
  onUndo: () => void;
  onDismissChange: () => void;
  onSalary: (cents: number | null) => void;
  onOpen: (sheet: SheetId) => void;
  /** Rendered under the sessions-a-week scale (the numbers that matter most). */
  afterCapacity?: React.ReactNode;
  /** How the tools were found, from the decision artifact's own search disclosure. */
  toolsNote?: string | null;
  /** The intention's own answer, in place of a year's profit (adding a clinician answers with what it adds). */
  lead?: React.ReactNode;
}

/** Who the practice is and what it would earn, with the preview and undo bars. */
export function PracticeHead({
  intention,
  profile,
  answers,
  ghost,
  previewPhrase,
  lastChange,
  onAdoptPreview,
  onCancelPreview,
  onUndo,
  onDismissChange,
  onSalary,
  onOpen,
  lead,
}: PracticeViewProps) {
  const f = answers.figures;
  const g = ghost?.figures ?? null;
  const salary = answers.salary;
  const role = ROLE_CHOICES.find((r) => r.id === profile.roles[0])?.label;
  const exampleCount = answers.certainty.examples.length;

  return (
    <div className="min-w-0">
      {/* Preview and last-change bars ------------------------------------- */}
      {previewPhrase && (
        <div role="status" className="mb-6 flex flex-col gap-3 rounded-2xl border border-accent-border bg-accent-tint px-5 py-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-[14.5px] text-accent-800">
            Showing your practice if you <strong className="font-semibold">{previewPhrase}</strong>. Dashed lines and “currently” figures are your practice as it is.
          </p>
          <span className="flex shrink-0 gap-2">
            <button type="button" onClick={onAdoptPreview} className="rounded-full bg-accent-700 px-3.5 py-1.5 text-[13.5px] font-medium text-white hover:bg-accent-800">
              Apply this change
            </button>
            <button type="button" onClick={onCancelPreview} className="rounded-full px-3 py-1.5 text-[13.5px] text-accent-800 hover:bg-accent-tint-hover">
              Cancel
            </button>
          </span>
        </div>
      )}
      {!previewPhrase && lastChange && (
        <div role="status" className="mb-6 flex items-center justify-between gap-3 border-b border-separator pb-3 text-[14px] text-label-secondary">
          <p>
            You {lastChange.phrase}. Everything below has been worked out again.
          </p>
          <span className="flex shrink-0 items-center gap-1">
            <button type="button" onClick={onUndo} className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 font-medium text-label-primary hover:bg-fill-quaternary">
              <RotateCcw className="h-3.5 w-3.5" /> Undo
            </button>
            <button type="button" onClick={onDismissChange} aria-label="Dismiss" className="rounded-full p-1.5 text-label-tertiary hover:bg-fill-quaternary">
              <X className="h-3.5 w-3.5" />
            </button>
          </span>
        </div>
      )}

      {/* Who the practice is ----------------------------------------------- */}
      <p className="text-[12px] font-semibold uppercase tracking-[0.08em] text-label-tertiary">{intention.heading}</p>
      <h1 className="mt-2 font-display text-[34px] leading-[1.08] tracking-[-0.015em] text-label-primary sm:text-[42px]">{answers.identity.title}</h1>
      <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-[15px] text-label-secondary">
        {[...answers.identity.facets, ...(role ? [role] : [])].map((facet, i) => (
          <span key={facet} className="inline-flex items-center gap-2">
            {i > 0 && <span aria-hidden className="text-label-quaternary">·</span>}
            {facet}
          </span>
        ))}
        <button type="button" onClick={() => onOpen("details")} className="ml-1 text-[14px] font-medium text-accent-700 underline decoration-accent-border underline-offset-4 hover:decoration-accent">
          Change details
        </button>
      </p>

      {/* The answer -------------------------------------------------------- */}
      {answers.withheld ? (
        <div className="mt-9">
          <p className="font-display text-[34px] leading-tight tracking-[-0.015em] text-label-primary sm:text-[42px]">Your visits and fees decide this</p>
          <p className="mt-3 max-w-[38rem] text-[16px] leading-relaxed text-label-secondary">{answers.withheld}</p>
          <button type="button" onClick={() => onOpen("numbers")} className="mt-5 rounded-full bg-label-primary px-4 py-2.5 text-[14px] font-medium text-white hover:bg-label-primary/90">
            Set visits and fees
          </button>
          <p className="mt-4 max-w-[38rem] text-[13.5px] leading-relaxed text-label-tertiary">Until then, the comparison below covers what runs the practice: the tools, their published prices and the work they cover.</p>
        </div>
      ) : f ? (
        <div className="mt-9">
          {salary && intention.id === "leave-job" ? (
            <>
              <p className="font-display text-[52px] leading-none tracking-[-0.02em] text-label-primary tabular-nums sm:text-[64px]">
                {salary.levelMonth !== null ? `Month ${salary.levelMonth}` : "Not in two years"}
                {ghost?.salary && ghost.salary.levelMonth !== salary.levelMonth && (
                  <Was before={ghost.salary.levelMonth ?? 99} after={salary.levelMonth ?? 99} text={`currently ${ghost.salary.levelMonth !== null ? `month ${ghost.salary.levelMonth}` : "not in two years"}`} />
                )}
              </p>
              <p className="mt-3 max-w-[38rem] text-[17px] leading-relaxed text-label-secondary">
                {salary.levelMonth !== null ? (
                  <>
                    is when your own practice would draw level with staying in your job: by then it has paid back its setup costs and every month of the {formatDollars(salary.targetAnnualCents)} salary you gave up. To keep that income until then you would need about{" "}
                    <strong className="font-semibold text-label-primary">{approx(salary.savingsNeededCents, exampleCount > 0).replace(/^about /, "")}</strong> in savings
                    {f.startup.reserveCents > 0 ? `, including a ${approx(f.startup.reserveCents, exampleCount > 0).replace(/^about /, "")} reserve` : ""}.
                  </>
                ) : (
                  <>
                    At these numbers your own practice does not catch up with your {formatDollars(salary.targetAnnualCents)} salary within two years, counting its setup costs. Keeping that income for two years would take about{" "}
                    <strong className="font-semibold text-label-primary">{approx(salary.savingsNeededCents, exampleCount > 0).replace(/^about /, "")}</strong> in savings, and more after.
                  </>
                )}
              </p>
              <p className="mt-3 max-w-[38rem] text-[15px] leading-relaxed text-label-secondary">
                {salary.matchMonth !== null ? `It first brings in a month of your salary in month ${salary.matchMonth}, which is not the same as having caught up. ` : ""}
                At a full caseload it would earn {approx(f.annual.operatingProfitCents, exampleCount > 0)} a year, {approx(Math.abs(salary.fullCaseloadGapCents), exampleCount > 0)} {salary.fullCaseloadGapCents >= 0 ? "more" : "less"} than your salary. All of this is before income tax, the self-employment tax an employer would have shared, and the benefits your job pays for; counting them moves the month later.
              </p>
              <SalaryField initial={salary.targetAnnualCents} onSet={onSalary} label="Your salary" />
            </>
          ) : lead ? (
            lead
          ) : (
            <>
              <p className="font-display text-[52px] leading-none tracking-[-0.02em] text-label-primary tabular-nums sm:text-[64px]">
                {approx(f.annual.operatingProfitCents, exampleCount > 0)}
                {g && <Was before={g.annual.operatingProfitCents} after={f.annual.operatingProfitCents} text={`currently ${approx(g.annual.operatingProfitCents, exampleCount > 0)}`} />}
              </p>
              <p className="mt-3 max-w-[36rem] text-[17px] leading-relaxed text-label-secondary">
                a year at a full caseload, before tax{answers.headcount > 1 ? ", before the owner is paid" : ": for a solo practice, that is your pay before income and self-employment tax"}.
              </p>
              {intention.id === "leave-job" && <SalaryField initial={null} onSet={onSalary} label="What does your job pay a year?" />}
            </>
          )}
          <p className="mt-4 max-w-[40rem] text-[13.5px] leading-relaxed text-label-tertiary">
            {exampleCount > 0 ? (
              <>
                Built on {exampleCount === 1 ? "one example figure" : `${exampleCount} example figures`} ({answers.certainty.examples.slice(0, 3).map((k) => ASSUMPTION_LABELS[k].toLowerCase()).join(", ")}
                {exampleCount > 3 ? " and more" : ""}).{" "}
              </>
            ) : (
              <>Every assumption is one you set. </>
            )}
            {answers.certainty.excluded.length > 0 && <>Not counted because not entered: {answers.certainty.excluded.map((x) => x.label.toLowerCase()).join(", ")}. </>}
            {answers.certainty.unpriced > 0 && <>{answers.certainty.unpriced === 1 ? "One tool has" : `${answers.certainty.unpriced} tools have`} no published price, so software is a floor. </>}
            <button type="button" onClick={() => onOpen("numbers")} className="font-medium text-accent-700 underline decoration-accent-border underline-offset-4 hover:decoration-accent">
              Use your own numbers
            </button>
          </p>
        </div>
      ) : (
        <div className="mt-9 rounded-2xl border border-caution-border bg-caution-tint px-5 py-4 text-[14.5px] text-label-primary">
          These numbers do not describe a working practice yet: {answers.issues?.map((i) => i.message).join(" ")}{" "}
          <button type="button" onClick={() => onOpen("numbers")} className="font-medium underline underline-offset-4">
            Fix them
          </button>
        </div>
      )}
    </div>
  );
}

interface SectionProps {
  profile: PracticeProfile;
  answers: PracticeAnswers;
  ghost: PracticeAnswers | null;
  onOpen: (sheet: SheetId) => void;
}

const salaryLabelOf = (answers: PracticeAnswers) => (answers.salary ? `pays your ${formatDollars(answers.salary.targetAnnualCents)} salary` : null);

/** Sessions a week: break-even, the salary and a full caseload on one scale. */
export function CapacitySection({ answers, ghost, afterCapacity, showLabel = true }: Omit<SectionProps, "profile" | "onOpen"> & { afterCapacity?: React.ReactNode; showLabel?: boolean }) {
  if (!answers.capacity || answers.withheld) return null;
  const salary = answers.salary;
  return (
    <section aria-labelledby="plan-capacity">
      {showLabel && (
        <span id="plan-capacity">
          <SectionLabel>Sessions held a week</SectionLabel>
        </span>
      )}
      <div className={showLabel ? "mt-4" : ""}>
        <CapacityRuler capacity={answers.capacity} ghost={ghost?.capacity ?? null} salaryLabel={salaryLabelOf(answers)} />
      </div>
      {salary && salary.sessionsPerWeek === null && <p className="mt-2 text-[14px] text-label-secondary">At these numbers no caseload pays the salary.</p>}
      {afterCapacity && <div className="mt-8">{afterCapacity}</div>}
    </section>
  );
}

/** The first two years, month by month, with what opening takes in words. */
export function RunwaySection({ profile, answers, ghost, showLabel = true }: Omit<SectionProps, "onOpen"> & { showLabel?: boolean }) {
  const f = answers.figures;
  const g = ghost?.figures ?? null;
  const salary = answers.salary;
  const opening = profile.stage === "new" || profile.stage === undefined;
  const exampleCount = answers.certainty.examples.length;
  const examplesInclude = (key: string) => (answers.certainty.examples as string[]).includes(key);
  if (!opening || !answers.runway || !f || answers.withheld) return null;
  return (
    <section aria-labelledby="plan-runway">
      {showLabel && (
        <span id="plan-runway">
          <SectionLabel>The first two years</SectionLabel>
        </span>
      )}
      <p className={`max-w-[40rem] text-[15.5px] leading-relaxed text-label-primary ${showLabel ? "mt-3" : ""}`}>
        Opening takes {exampleCount > 0 ? "about " : ""}<strong className="font-semibold">{approx(answers.runway.totalCents, exampleCount > 0).replace(/^about /, "")}</strong>
        {g && g.startup.totalCents !== f.startup.totalCents && <span className="text-label-tertiary"> (now {approx(g.startup.totalCents, exampleCount > 0)})</span>}: {formatDollars(answers.runway.oneTimeCents)} to set up
        {answers.runway.rampShortfallCents > 0 ? `, ${formatDollars(answers.runway.rampShortfallCents)} while the caseload builds` : ""}
        {answers.runway.reserveCents > 0 ? ` and a ${formatDollars(answers.runway.reserveCents)} reserve` : ""}.{" "}
        {answers.runway.firstPositiveMonth !== null ? (
          <>
            {answers.runway.firstPositiveMonth === 1 ? "It covers its monthly costs from the first month" : `Month ${answers.runway.firstPositiveMonth} is the first in the black`}
            {answers.runway.paybackMonth !== null ? `, and the setup costs are repaid by month ${answers.runway.paybackMonth}` : ", but the setup costs are not repaid within two years"}.
          </>
        ) : (
          <>It does not cover its monthly costs within two years at these numbers, so the cash it needs keeps growing past what is shown.</>
        )}
        {answers.runway.fullCaseloadMonth !== null && answers.runway.fullCaseloadMonth > 1 && (
          <>
            {" "}
            {exampleCount > 0 && examplesInclude("ramp") ? "In this example the" : "The"} caseload fills by month {answers.runway.fullCaseloadMonth}
            {exampleCount > 0 && examplesInclude("ramp") ? "; how fast a caseload really fills is not known, and it moves every month below." : "."}
          </>
        )}
        {salary && (
          <>
            {" "}
            {salary.levelMonth !== null ? (
              <>
                Counting the setup costs once, it catches up with your job’s pay by month {salary.levelMonth}; the most you would be behind along the way is about <strong className="font-semibold">{formatDollars(salary.peakGapCents)}</strong>.
              </>
            ) : (
              <>
                Counting the setup costs once, it does not catch up with your job’s pay within two years; by then you would be about <strong className="font-semibold">{formatDollars(salary.peakGapCents)}</strong> behind.
              </>
            )}
          </>
        )}
      </p>
      <div className="mt-5">
        <RunwayChart
          runway={answers.runway}
          ghost={ghost?.runway ?? null}
          label={`The first two years month by month: ${formatDollars(answers.runway.oneTimeCents)} to set up, then each month's operating cash${answers.runway.paybackMonth !== null ? `; setup costs repaid by month ${answers.runway.paybackMonth}` : ""}.`}
        />
      </div>
    </section>
  );
}

/** The tools that run it, how they were found, and the ways in. */
export function ToolsSection({ profile, answers, ghost, onOpen, toolsNote, showLabel = true }: SectionProps & { toolsNote?: string | null; showLabel?: boolean }) {
  return (
    <section aria-labelledby="plan-tools">
      <div className="flex items-baseline justify-between gap-4">
        {showLabel ? (
          <span id="plan-tools">
            <SectionLabel>What runs it</SectionLabel>
          </span>
        ) : (
          <span />
        )}
        <button type="button" onClick={() => onOpen("setups")} className="text-[13.5px] font-medium text-accent-700 hover:underline">
          Compare every setup
        </button>
      </div>
      {toolsNote && <p className="mt-2 max-w-[40rem] text-[13.5px] leading-relaxed text-label-secondary">{toolsNote}</p>}
      <p className="mt-1 max-w-[40rem] text-[12.5px] leading-relaxed text-label-tertiary">No vendor pays to appear or rank in Practice Architect. Prices are each tool’s lowest published plan; the plan this work needs may cost more.</p>
      <div className="mt-3">
        <Roster
          tools={answers.roster}
          before={ghost?.roster ?? null}
          open={answers.open.map((o) => o.name)}
          gaps={answers.gaps}
          softwareCents={answers.software.knownMonthlyCents}
          softwareBeforeCents={ghost?.software.knownMonthlyCents ?? null}
          unpriced={answers.software.unpriced}
          onOpen={(slug) => onOpen(`tool:${slug}`)}
        />
      </div>
      <p className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-[13.5px]">
        <button type="button" onClick={() => onOpen("coverage")} className="text-label-secondary underline decoration-separator underline-offset-4 hover:text-label-primary">
          Which tool does which part of the work
        </button>
        {profile.stage !== "updating" && (
          <button type="button" onClick={() => onOpen("current")} className="text-label-secondary underline decoration-separator underline-offset-4 hover:text-label-primary">
            Use tools you already have
          </button>
        )}
      </p>
    </section>
  );
}

/** What happens next, from the setup plan. */
export function StepsSection({ profile, answers, onOpen, showLabel = true }: Omit<SectionProps, "ghost"> & { showLabel?: boolean }) {
  if (answers.steps.next.length === 0) return null;
  const opening = profile.stage === "new" || profile.stage === undefined;
  return (
    <section aria-labelledby="plan-steps">
      {showLabel && (
        <span id="plan-steps">
          <SectionLabel>{opening ? "Before you open" : "What it takes"}</SectionLabel>
        </span>
      )}
      <ol className={`space-y-2.5 ${showLabel ? "mt-3" : ""}`}>
        {answers.steps.next.map((t, i) => (
          <li key={t.taskId} className="flex gap-3 text-[15px] leading-snug text-label-primary">
            <span className="w-5 shrink-0 text-right font-display text-[17px] tabular-nums text-label-tertiary">{i + 1}</span>
            <span>{t.title}</span>
          </li>
        ))}
      </ol>
      <button type="button" onClick={() => onOpen("plan")} className="mt-4 inline-flex items-center gap-1.5 text-[14px] font-medium text-accent-700 hover:underline">
        All {answers.steps.total} steps, in order <ArrowRight className="h-3.5 w-3.5" />
      </button>
    </section>
  );
}

/** What the model is and is not. */
export function ModelNote({ answers }: { answers: PracticeAnswers }) {
  const f = answers.figures;
  return (
    <p className="max-w-[42rem] text-[12.5px] leading-relaxed text-label-tertiary">
      A model of this practice, not a forecast. It assumes the caseload you enter and does not model demand; software prices are published prices at {answers.headcount === 1 ? "one clinician" : `${answers.headcount} clinicians`}, and a tool without one is never counted as free. Nothing here leaves your browser.
      {f && f.breakEven.shareOfCapacity !== null && answers.capacity && (
        <> Break-even is {Math.round(f.breakEven.shareOfCapacity * 100)}% of a full caseload ({formatSessions(answers.capacity.perWeek)} held sessions a week).</>
      )}
    </p>
  );
}

/** Where it covers its costs, what opening takes, what runs it and what happens next. */
export function PracticeBody({ profile, answers, ghost, onOpen, afterCapacity, toolsNote }: PracticeViewProps) {
  const opening = profile.stage === "new" || profile.stage === undefined;
  return (
    <div className="min-w-0 space-y-12">
      <CapacitySection answers={answers} ghost={ghost} afterCapacity={afterCapacity} />
      {opening && <RunwaySection profile={profile} answers={answers} ghost={ghost} />}
      <ToolsSection profile={profile} answers={answers} ghost={ghost} onOpen={onOpen} toolsNote={toolsNote} />
      <StepsSection profile={profile} answers={answers} onOpen={onOpen} />
      <div className="border-t border-separator pt-4">
        <ModelNote answers={answers} />
      </div>
    </div>
  );
}
