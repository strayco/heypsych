"use client";

/**
 * Your situation: every assumption the decision rests on, each marked as
 * yours, an example, or not counted, and editable where it stands. The
 * numbers that move this practice most come first.
 */

import { ASSUMPTION_LABELS, formatDollars, type EconomicsAssumptions } from "@/domains/practice-economics";
import type { PracticeAnswers } from "@/domains/architect/plan";
import { ROLE_CHOICES } from "@/domains/architect/plan";
import type { PracticeProfile } from "@/domains/architect/schemas/practice-project";
import type { DerivedPracticeModel } from "@/domains/architect/services/practice-model";
import { KeyNumbers } from "./KeyNumbers";
import type { SheetId } from "./PracticeView";

export function SituationRail({
  profile,
  answers,
  model,
  onNumbers,
  onOpen,
  currentTools,
}: {
  profile: PracticeProfile;
  answers: PracticeAnswers;
  model: DerivedPracticeModel;
  onNumbers: (next: EconomicsAssumptions) => void;
  onOpen: (sheet: SheetId) => void;
  currentTools: string[];
}) {
  const role = ROLE_CHOICES.find((r) => r.id === profile.roles[0])?.label;
  const examples = answers.certainty.examples;
  return (
    <div className="space-y-8">
      <section aria-labelledby="situation-title">
        <h2 id="situation-title" data-heading="sans" className="text-[17px] font-semibold text-label-primary">
          Your situation
        </h2>
        <p className="mt-1 text-[13px] leading-snug text-label-secondary">Everything below decides the figures. Example values stay marked until you set them.</p>
        <dl className="mt-4 divide-y divide-separator border-y border-separator text-[14px]">
          <div className="flex items-start justify-between gap-3 py-2.5">
            <dt className="text-label-secondary">Practice</dt>
            <dd className="text-right text-label-primary">
              {answers.identity.title.replace(/^A /, "")}
              {role ? `, ${role.toLowerCase()}` : ""}
              <span className="block text-[12.5px] text-label-tertiary">{answers.identity.facets.join(" · ")}</span>
            </dd>
          </div>
          <div className="flex items-start justify-between gap-3 py-2.5">
            <dt className="text-label-secondary">Tools you use</dt>
            <dd className="text-right text-label-primary">{currentTools.length ? currentTools.join(", ") : <span className="text-label-tertiary">None entered</span>}</dd>
          </div>
          {answers.salary && (
            <div className="flex items-start justify-between gap-3 py-2.5">
              <dt className="text-label-secondary">Your salary now</dt>
              <dd className="text-right tabular-nums text-label-primary">{formatDollars(answers.salary.targetAnnualCents)}</dd>
            </div>
          )}
        </dl>
        <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[13px]">
          <button type="button" onClick={() => onOpen("details")} className="font-medium text-accent-700 hover:underline">
            Change the practice
          </button>
          <button type="button" onClick={() => onOpen("current")} className="font-medium text-accent-700 hover:underline">
            {currentTools.length ? "Change your tools" : "Add the tools you use"}
          </button>
        </p>
      </section>

      {answers.withheld ? (
        <section aria-labelledby="visits-title">
          <h3 id="visits-title" className="text-[13.5px] font-medium text-label-primary">
            Visits and fees
          </h3>
          <p className="mt-1.5 text-[13px] leading-snug text-label-secondary">Not set. A prescribing practice’s figures start from your own visits a week, visit lengths and fees, not HeyPsych’s therapy examples.</p>
          <button type="button" onClick={() => onOpen("numbers")} className="mt-3 text-[13.5px] font-medium text-accent-700 hover:underline">
            Set visits and fees
          </button>
        </section>
      ) : (
        <KeyNumbers model={model} onChange={onNumbers} onOpenModel={() => onOpen("numbers")} stacked />
      )}

      <section aria-labelledby="certainty-title">
        <h3 id="certainty-title" className="text-[13.5px] font-medium text-label-primary">
          How sure the figures are
        </h3>
        <ul className="mt-2 space-y-1.5 text-[13px] leading-snug text-label-secondary">
          <li>
            {examples.length ? (
              <>
                <span className="font-medium text-caution-700">Examples:</span> {examples.map((k) => ASSUMPTION_LABELS[k].toLowerCase()).join(", ")}.
              </>
            ) : (
              "Every assumption is one you set."
            )}
          </li>
          {answers.certainty.excluded.length > 0 && (
            <li>
              <span className="font-medium text-label-primary">Not counted until entered:</span> {answers.certainty.excluded.map((x) => x.label.toLowerCase()).join(", ")}.
            </li>
          )}
          {answers.certainty.unpriced > 0 && <li>{answers.certainty.unpriced === 1 ? "One tool has" : `${answers.certainty.unpriced} tools have`} no published price, so software is a floor.</li>}
          {examples.includes("ramp") && answers.runway?.fullCaseloadMonth != null && answers.runway.fullCaseloadMonth > 1 && (
            <li>
              <span className="font-medium text-label-primary">The caseload filling by month {answers.runway.fullCaseloadMonth}</span> is an example, and it moves the first year (cash to open, catching up with a salary) more than any number above.
            </li>
          )}
          <li>Prices: each tool’s lowest published plan; the plan this work needs may cost more.</li>
          <li>Not modeled: income and self-employment tax, benefits you would pay yourself, how fast demand fills, and the wait to be credentialed with insurers.</li>
        </ul>
        <button type="button" onClick={() => onOpen("numbers")} className="mt-3 text-[13.5px] font-medium text-accent-700 hover:underline">
          Every assumption, editable
        </button>
      </section>
    </div>
  );
}
