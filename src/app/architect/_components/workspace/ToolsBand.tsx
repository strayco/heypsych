"use client";

/**
 * What runs the practice: each tool once, with what it does here and its
 * published price at this headcount, the software total as a range of
 * plans, and other ways to run the whole practice that the optimizer found
 * (fewer vendors, lower known prices, more of the work covered). Choosing
 * one previews it across the practice, like any other change.
 */

import { ChevronDown, Layers } from "lucide-react";
import type { PracticeAnswers } from "@/domains/architect/plan";
import { formatDollars } from "@/domains/practice-economics";
import { ProductMonogram } from "@/components/catalog/ProductChip";
import { OptionCards, type OptionCard } from "./StagePanel";

export const TOOLS_PANEL_ID = "tools-panel";

export function ToolsBand({
  answers,
  open,
  onToggle,
  options,
  selectedOption,
  onSelectOption,
  previewing,
  toolsNote,
  onSetTools,
  onPlan,
  onSetups,
  onCoverage,
  onTool,
}: {
  answers: PracticeAnswers;
  open: boolean;
  onToggle: () => void;
  options: OptionCard[] | null;
  selectedOption: string | null;
  onSelectOption: (id: string | null) => void;
  previewing: boolean;
  toolsNote: string | null;
  onSetTools: () => void;
  onPlan: () => void;
  onSetups: () => void;
  onCoverage: () => void;
  onTool: (slug: string) => void;
}) {
  const s = answers.software;
  const range = s.knownMaxMonthlyCents > s.knownMonthlyCents ? `${formatDollars(s.knownMonthlyCents)} to ${formatDollars(s.knownMaxMonthlyCents)}` : formatDollars(s.knownMonthlyCents);
  return (
    <section aria-labelledby="tools-title" className={`rounded-[28px] ring-1 transition-colors ${open ? "bg-white ring-separator" : "bg-ivory ring-ivory-deep"}`}>
      <div className="flex flex-col gap-4 px-5 py-5 sm:px-8 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex min-w-0 items-start gap-4">
          <span aria-hidden className="mt-0.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white text-evergreen-700 ring-1 ring-separator">
            <Layers className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <h2 id="tools-title" data-heading="sans" className="hp-subheading">
              {previewing ? <span className="text-sky-800">What would run it</span> : "What runs it"}
              <span className="font-normal text-label-secondary">
                {" "}
                · {range} a month{s.unpriced ? ` + ${s.unpriced} without a published price` : ""}
              </span>
            </h2>
            <p className="mt-1 text-[13.5px] leading-snug text-label-secondary">
              {answers.roster.length ? answers.roster.map((t) => t.name).join(", ") : "No tools yet"}. Each tool’s lowest to highest published plan, for {answers.headcount === 1 ? "one clinician" : `${answers.headcount} clinicians`}; a price that is not published is unknown, never free.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2 lg:shrink-0">
          <button
            type="button"
            onClick={onToggle}
            aria-expanded={open}
            aria-controls={TOOLS_PANEL_ID}
            className={`inline-flex min-h-[44px] items-center gap-2 rounded-full px-4 text-[14px] font-semibold ring-1 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-evergreen-500/50 ${open ? "bg-evergreen-800 text-white ring-evergreen-800" : "bg-white text-label-primary ring-separator hover:ring-evergreen-300"}`}
          >
            Other ways to run it
            <ChevronDown aria-hidden className={`h-4 w-4 transition-transform ${open ? "rotate-180" : ""}`} />
          </button>
          <button type="button" onClick={onSetTools} disabled={previewing} className="min-h-[44px] rounded-full bg-white px-4 text-[14px] font-semibold text-label-primary ring-1 ring-separator hover:ring-evergreen-300 disabled:opacity-50">
            Set your tools
          </button>
          <button type="button" onClick={onPlan} className="min-h-[44px] rounded-full bg-white px-4 text-[14px] font-semibold text-label-primary ring-1 ring-separator hover:ring-evergreen-300">
            The setup plan · {answers.steps.total} steps
          </button>
        </div>
      </div>

      {open && (
        <div id={TOOLS_PANEL_ID} className="hp-panel-in grid gap-8 border-t border-separator px-5 py-6 sm:px-8 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:gap-12">
          <div className="min-w-0">
            <h3 className="text-[13px] font-semibold text-label-tertiary">{previewing ? "The tools with this change" : "The tools now"}</h3>
            <ul className="mt-2 divide-y divide-separator">
              {answers.roster.map((t) => (
                <li key={t.slug}>
                  <button type="button" data-print-keep onClick={() => onTool(t.slug)} className="flex w-full items-center gap-3.5 py-3 text-left hover:bg-ivory/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-evergreen-500/50">
                    <ProductMonogram slug={t.slug} name={t.name} size={34} />
                    <span className="min-w-0 flex-1">
                      <span className="block text-[15px] font-semibold text-label-primary">
                        {t.name}
                        {t.existing && <span className="ml-2 text-[12.5px] font-medium text-label-tertiary">You use it now</span>}
                      </span>
                      <span className="block text-[13.5px] leading-snug text-label-secondary">
                        {t.work.join(", ")}
                        {t.partly.length ? ` (${t.partly.join(", ")} in part)` : ""}
                      </span>
                    </span>
                    <span className="shrink-0 text-right text-[14px] font-semibold tabular-nums text-label-primary">{t.priceText}</span>
                  </button>
                </li>
              ))}
            </ul>
            <p className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-[13.5px]">
              <button type="button" onClick={onCoverage} className="font-medium text-evergreen-700 underline decoration-evergreen-200 underline-offset-4">
                Which tool does which part of the work
              </button>
              <button type="button" onClick={onSetups} className="font-medium text-evergreen-700 underline decoration-evergreen-200 underline-offset-4">
                Every complete setup
              </button>
            </p>
          </div>
          <div className="min-w-0">
            {options && options.length > 1 ? (
              <OptionCards title="Other ways to run the whole practice" subtitle="Complete setups HeyPsych compared for this practice. Each is the whole practice worked out again." options={options} selected={selectedOption} onSelect={onSelectOption} />
            ) : (
              <p className="text-[14.5px] leading-relaxed text-label-secondary">No other complete setup is better on any count for this practice.</p>
            )}
            {toolsNote && <p className="mt-4 text-[13px] leading-relaxed text-label-tertiary">{toolsNote} No vendor pays to appear or rank in Practice Architect.</p>}
          </div>
        </div>
      )}
    </section>
  );
}
