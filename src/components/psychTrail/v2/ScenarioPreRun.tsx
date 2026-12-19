"use client";

import { useEffect } from "react";
import { Play, RotateCcw, Clock, ChevronLeft } from "lucide-react";
import { Illustration } from "@/components/illustrations/Illustration";

const DIFFICULTY_LABELS: Record<string, string> = {
  beginner: "Beginner",
  intermediate: "Intermediate",
  advanced: "Advanced",
};

export interface ScenarioPreRunProps {
  scenario: {
    id: string;
    title: string;
    summary: string;
    difficulty: string;
    estimatedMinutes: number;
    stuckMoment?: string;
    practiceAreas?: string[];
  };
  hasBeenPlayed?: boolean;
  completionCount?: number;
  onStartRun: () => void;
  onBack: () => void;
}

export function ScenarioPreRun({
  scenario,
  hasBeenPlayed = false,
  completionCount = 0,
  onStartRun,
  onBack,
}: ScenarioPreRunProps) {
  useEffect(() => {
    if (typeof window !== "undefined") {
      window.scrollTo(0, 0);
    }
  }, []);

  return (
    <div className="min-h-screen bg-canvas">
      <div className="mx-auto max-w-[1320px] px-5 pb-20 pt-4 sm:px-8 sm:pt-6">
        <div className="mx-auto max-w-[40rem]">
          {/* Back Link */}
          <button
            type="button"
            onClick={onBack}
            className="-ml-2 inline-flex min-h-11 items-center gap-1.5 rounded-full px-2 text-[15px] text-label-secondary transition-colors hover:text-label-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <ChevronLeft aria-hidden className="h-4 w-4" />
            Back to scenarios
          </button>

          {/* The trail's own scene: PsychTrails keeps its character inside the HeyPsych system. */}
          <div aria-hidden className="relative mt-4 aspect-[16/7] overflow-hidden rounded-[26px] bg-sky-50">
            <Illustration id="psychtrails" priority className="h-full w-full object-cover object-[50%_62%]" sizes="(min-width: 768px) 640px, 100vw" />
          </div>

          <h1 className="hp-title mt-7">{scenario.title}</h1>
          <p className="hp-lede mt-4">{scenario.summary}</p>

          {/* Practice explanation */}
          {scenario.stuckMoment && (
            <p className="mt-4 text-[16px] leading-relaxed text-label-secondary">
              Practice {scenario.stuckMoment.charAt(0).toLowerCase() + scenario.stuckMoment.slice(1).replace(/\.$/, "")}.
            </p>
          )}

          {/* Metadata */}
          <p className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[14.5px] text-label-secondary">
            <span className="inline-flex items-center gap-1.5">
              <Clock aria-hidden className="h-4 w-4 text-label-tertiary" />
              About {scenario.estimatedMinutes} min
            </span>
            <span>{DIFFICULTY_LABELS[scenario.difficulty] || scenario.difficulty}</span>
            {hasBeenPlayed && completionCount > 0 && (
              <span>
                Practiced {completionCount} time{completionCount !== 1 ? "s" : ""}
              </span>
            )}
          </p>

          {/* What to Practice */}
          {scenario.practiceAreas && scenario.practiceAreas.length > 0 && (
            <section aria-labelledby="practice-areas" className="mt-8 rounded-[24px] bg-white p-6 ring-1 ring-separator">
              <h2 id="practice-areas" data-heading="sans" className="text-[15px] font-semibold text-label-primary">
                What you&rsquo;ll practice
              </h2>
              <ul className="mt-3 space-y-2.5">
                {scenario.practiceAreas.slice(0, 3).map((area, index) => (
                  <li key={index} className="flex items-start gap-3 text-[15.5px] leading-relaxed text-label-secondary">
                    <span aria-hidden className="mt-[0.6em] h-1.5 w-1.5 shrink-0 rounded-full bg-evergreen-600" />
                    <span>{area}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* CTA Buttons */}
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <button
              type="button"
              onClick={() => onStartRun()}
              className="inline-flex min-h-12 items-center justify-center gap-2.5 rounded-full bg-evergreen-800 px-7 text-[16px] font-semibold text-white transition-colors hover:bg-evergreen-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
            >
              <Play aria-hidden className="h-4 w-4" />
              {hasBeenPlayed ? "Continue practicing" : "Start practice"}
            </button>
            {hasBeenPlayed && (
              <button
                type="button"
                onClick={() => onStartRun()}
                className="inline-flex min-h-12 items-center justify-center gap-2.5 rounded-full bg-white px-6 text-[16px] font-medium text-label-primary ring-1 ring-separator-opaque transition-shadow hover:shadow-elevated focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                <RotateCcw aria-hidden className="h-4 w-4" />
                Start fresh
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
