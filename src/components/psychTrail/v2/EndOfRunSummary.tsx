"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { RotateCcw, ArrowLeft, ArrowRight, Check } from "lucide-react";
import { InterpretationDisplay } from "./InterpretationDisplay";
import { UsefulnessSignal } from "./UsefulnessSignal";
import { trackRelatedClick } from "@/lib/analytics/product-events";
import type { InterpretationResult } from "@/lib/psychTrail/types-v2";

export interface EndOfRunSummaryProps {
  endingTitle: string;
  endingText: string;
  interpretation?: InterpretationResult | null;
  observations?: string[];
  relatedScenario?: {
    id: string;
    title: string;
    estimatedMinutes: number;
  } | null;
  scenarioId?: string;
  isFirstScenarioCompletion?: boolean;
  showUsefulnessSignal?: boolean;
  onReplay: () => void;
  onBackToScenarios: () => void;
  onPlayRelated?: () => void;
  onProceedToTransfer?: () => void;
  showTransferButton?: boolean;
  onCommitToRep?: (rep: string) => void;
}

export function EndOfRunSummary(props: EndOfRunSummaryProps) {
  const {
    endingTitle,
    endingText,
    interpretation,
    observations = [],
    relatedScenario,
    onReplay,
    onBackToScenarios,
    onPlayRelated,
    onProceedToTransfer,
    showTransferButton,
    onCommitToRep,
    scenarioId,
    isFirstScenarioCompletion,
    showUsefulnessSignal,
  } = props;

  const [usefulnessDismissed, setUsefulnessDismissed] = useState(false);

  useEffect(() => {
    if (typeof window !== "undefined") {
      window.scrollTo(0, 0);
    }
  }, []);

  const primary =
    "inline-flex min-h-12 w-full items-center justify-center gap-2.5 rounded-full bg-evergreen-800 px-7 text-[16px] font-semibold text-white transition-colors hover:bg-evergreen-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-canvas sm:w-auto";
  const secondary =
    "inline-flex min-h-12 w-full items-center justify-center gap-2.5 rounded-full bg-white px-6 text-[16px] font-medium text-label-primary ring-1 ring-separator-opaque transition-shadow hover:shadow-elevated focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent sm:w-auto";

  return (
    <div className="min-h-screen bg-canvas">
      <div className="mx-auto max-w-[1320px] px-5 pb-20 pt-8 sm:px-8 sm:pt-12">
        <div className="mx-auto max-w-[40rem]">
          {/* Header */}
          <p className="text-[14.5px] font-medium text-label-secondary">Practice complete</p>
          <h1 className="hp-title mt-2">{endingTitle}</h1>

          {/* Ending Narrative */}
          <div className="mt-7 rounded-[24px] bg-white p-6 ring-1 ring-separator sm:p-7">
            <p className="text-[17px] leading-[1.65] text-label-primary">{endingText}</p>
          </div>

          {/* Observations - What You Practiced */}
          {observations.length > 0 && (
            <section aria-labelledby="practiced-title" className="mt-9">
              <h2 id="practiced-title" data-heading="sans" className="text-[15px] font-semibold text-label-primary">
                What you practiced
              </h2>
              <ul className="mt-3 divide-y divide-separator border-y border-separator">
                {observations.map((observation, index) => (
                  <li key={index} className="flex items-start gap-3 py-3.5">
                    <span aria-hidden className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-evergreen-50 text-evergreen-700">
                      <Check className="h-3 w-3" strokeWidth={2.5} />
                    </span>
                    <p className="text-[15.5px] leading-relaxed text-label-primary">{observation}</p>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* Interpretation - Therapeutic Reflection */}
          {interpretation && (
            <div className="mt-9">
              <InterpretationDisplay interpretation={interpretation} onTryNextRep={onCommitToRep} />
            </div>
          )}

          {/* PMF Signal */}
          {showUsefulnessSignal && scenarioId && !usefulnessDismissed && (
            <div className="mt-9">
              <UsefulnessSignal scenarioId={scenarioId} isFirstCompletion={isFirstScenarioCompletion ?? true} onComplete={() => setUsefulnessDismissed(true)} />
            </div>
          )}

          {/* CTAs */}
          <div className="mt-10">
            {showTransferButton && onProceedToTransfer ? (
              <div className="flex flex-col gap-3 sm:flex-row">
                {/* Campus Mode: Transfer first */}
                <button type="button" onClick={onProceedToTransfer} className={primary}>
                  <span>Continue</span>
                  <ArrowRight aria-hidden className="h-4 w-4" />
                </button>
                <button type="button" onClick={onReplay} className={secondary}>
                  <RotateCcw aria-hidden className="h-4 w-4" />
                  <span>Practice again</span>
                </button>
              </div>
            ) : (
              <>
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                  <button type="button" onClick={onReplay} className={primary}>
                    <RotateCcw aria-hidden className="h-4 w-4" />
                    <span>Practice again</span>
                  </button>
                  <button type="button" onClick={onBackToScenarios} className={secondary}>
                    <ArrowLeft aria-hidden className="h-4 w-4" />
                    <span>All scenarios</span>
                  </button>
                </div>

                {/* Another trail, named, with its length */}
                {relatedScenario && onPlayRelated && (
                  <button
                    type="button"
                    onClick={() => {
                      if (scenarioId) {
                        trackRelatedClick(scenarioId, relatedScenario.id);
                      }
                      onPlayRelated();
                    }}
                    className="group mt-6 flex w-full items-center justify-between gap-4 border-y border-separator py-4 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent"
                  >
                    <span className="min-w-0">
                      <span className="block text-[14px] text-label-secondary">Try another scenario</span>
                      <span className="mt-0.5 block font-display text-[21px] font-semibold leading-tight text-label-primary group-hover:text-evergreen-800">{relatedScenario.title}</span>
                    </span>
                    <span className="flex shrink-0 items-center gap-2 text-[14px] text-label-secondary">
                      {relatedScenario.estimatedMinutes} min
                      <ArrowRight aria-hidden className="h-4 w-4 text-evergreen-700 transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none" />
                    </span>
                  </button>
                )}
              </>
            )}
          </div>

          {/* When the moment is hard in real life: the way on to care, and help now. */}
          <p className="mt-10 text-[14.5px] leading-relaxed text-label-secondary">
            Want to talk a moment like this through with someone?{" "}
            <Link href="/find-support" className="font-medium text-evergreen-800 underline decoration-evergreen-200 underline-offset-4 hover:decoration-evergreen-700">
              Find care
            </Link>
            . Struggling right now? Call or text{" "}
            <a href="tel:988" className="font-semibold text-terracotta-800 underline decoration-terracotta-300 underline-offset-4">
              988
            </a>
            , any time.
          </p>
        </div>
      </div>
    </div>
  );
}
