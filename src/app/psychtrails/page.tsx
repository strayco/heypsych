"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Play, Clock } from "lucide-react";
import { getPackRegistry } from "@/lib/psychTrail/pack-registry";
import {
  getProgressState,
  getScenarioProgress,
  isReturningUser,
} from "@/lib/psychTrail/storage-v2";
import { trackScenarioStart, trackSecondScenarioStart, trackReturnVisit, trackFeaturedShown, trackFeaturedClick } from "@/lib/analytics/product-events";
import { FEATURED_SCENARIO_ID } from "@/lib/psychTrail/constants";
import type { ScenarioV2 } from "@/lib/psychTrail/types-v2";

const DIFFICULTY_LABELS: Record<string, string> = {
  beginner: "Beginner",
  intermediate: "Intermediate",
  advanced: "Advanced",
};

export default function PsychTrailsPage() {
  const router = useRouter();
  const registry = getPackRegistry();
  const [isReturning, setIsReturning] = useState(false);
  const [hasProgress, setHasProgress] = useState(false);
  const [practiceCount, setPracticeCount] = useState(0);
  const [scenariosCompleted, setScenariosCompleted] = useState(0);
  const [scenarioHasBeenPlayed, setScenarioHasBeenPlayed] = useState<Record<string, boolean>>({});
  const [featuredTracked, setFeaturedTracked] = useState(false);

  const allScenarios = registry.getAllScenarios() as ScenarioV2[];

  useEffect(() => {
    const progress = getProgressState();
    const hasAnyProgress = progress.global.totalRuns > 0;
    setHasProgress(hasAnyProgress);
    setIsReturning(isReturningUser());
    setPracticeCount(progress.global.totalRuns);
    setScenariosCompleted(progress.global.totalScenariosCompleted);

    // Track return visits for analytics
    if (hasAnyProgress && progress.global.lastPlayAt) {
      const daysSinceLast = Math.floor((Date.now() - progress.global.lastPlayAt) / (1000 * 60 * 60 * 24));
      if (daysSinceLast >= 1) {
        trackReturnVisit(daysSinceLast, progress.global.totalScenariosCompleted);
      }
    }

    // Track featured scenario exposure for new users
    if (!hasAnyProgress && !featuredTracked) {
      trackFeaturedShown(FEATURED_SCENARIO_ID);
      setFeaturedTracked(true);
    }

    // Build played status map
    const playedMap: Record<string, boolean> = {};
    for (const scenario of allScenarios) {
      const sp = getScenarioProgress(scenario.id);
      playedMap[scenario.id] = sp ? sp.completions > 0 : false;
    }
    setScenarioHasBeenPlayed(playedMap);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleStartScenario = (scenarioId: string) => {
    const scenario = allScenarios.find(s => s.id === scenarioId);
    const progress = getProgressState();

    if (scenario) {
      const isFeatured = scenarioId === FEATURED_SCENARIO_ID;
      trackScenarioStart(scenarioId, scenario.packIds[0] || "none", scenario.difficulty);

      if (isFeatured) {
        trackFeaturedClick(scenarioId);
      }

      if (progress.global.totalScenariosCompleted >= 1) {
        trackSecondScenarioStart(scenarioId, scenario.packIds[0] || "none", progress.global.totalScenariosCompleted);
      }
    }

    // Go to scenario detail screen
    router.push(`/psychtrails/play/${scenarioId}`);
  };

  const TONES_BY_INDEX = [
    { ground: "bg-sky-50", well: "bg-sky-100 text-sky-700", ring: "hover:ring-sky-200" },
    { ground: "bg-terracotta-50", well: "bg-terracotta-100 text-terracotta-700", ring: "hover:ring-terracotta-200" },
    { ground: "bg-mist-50", well: "bg-mist-100 text-mist-700", ring: "hover:ring-mist-200" },
    { ground: "bg-botanical-50", well: "bg-botanical-100 text-botanical-800", ring: "hover:ring-botanical-200" },
  ];

  return (
    <div className="min-h-screen bg-canvas text-label-primary">
      <div className="mx-auto max-w-[1320px] px-5 pb-24 pt-8 sm:px-8 sm:pt-12 lg:pt-14">
        {/* Header */}
        <header className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <h1 className="hp-title text-[42px] sm:text-[56px] lg:text-[64px]">PsychTrails</h1>
            <p className="hp-lede mt-3 max-w-[36rem]">{isReturning ? "Welcome back. Ready to practice?" : "Practice navigating challenging moments."}</p>
          </div>

          {/* Progress Summary - returning users only */}
          {hasProgress && (
            <dl className="flex gap-3">
              <div className="flex flex-col-reverse rounded-[20px] bg-white px-5 py-4 ring-1 ring-separator">
                <dt className="mt-1 text-[13px] text-label-tertiary">Practice sessions</dt>
                <dd className="text-[26px] font-semibold leading-none tabular-nums text-label-primary">{practiceCount}</dd>
              </div>
              <div className="flex flex-col-reverse rounded-[20px] bg-white px-5 py-4 ring-1 ring-separator">
                <dt className="mt-1 text-[13px] text-label-tertiary">Scenarios completed</dt>
                <dd className="text-[26px] font-semibold leading-none tabular-nums text-label-primary">{scenariosCompleted}</dd>
              </div>
            </dl>
          )}
        </header>

        {/* Scenarios */}
        <ul className="mt-10 grid gap-3 md:grid-cols-2">
          {allScenarios.map((scenario, i) => {
            const hasPlayed = scenarioHasBeenPlayed[scenario.id];
            const tone = TONES_BY_INDEX[i % TONES_BY_INDEX.length];
            return (
              <li key={scenario.id}>
                <button
                  type="button"
                  onClick={() => handleStartScenario(scenario.id)}
                  className={`group flex h-full w-full flex-col rounded-[28px] p-6 text-left ring-1 ring-transparent transition-[box-shadow,transform] duration-200 hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 motion-reduce:transition-none motion-reduce:hover:translate-y-0 sm:p-8 ${tone.ground} ${tone.ring}`}
                >
                  <span className="flex items-center justify-between gap-3">
                    <span className={`flex h-12 w-12 items-center justify-center rounded-full ${tone.well}`}>
                      <Play aria-hidden className="ml-0.5 h-5 w-5" />
                    </span>
                    {hasPlayed && <span className="rounded-full bg-white/80 px-3 py-1 text-[13px] font-medium text-label-secondary">Practiced</span>}
                  </span>
                  <span className="hp-heading mt-8 block text-[28px] sm:text-[32px]">{scenario.title}</span>
                  <span className="mt-2 block max-w-[34rem] text-[15.5px] leading-relaxed text-label-secondary">{scenario.summary}</span>
                  <span className="mt-auto flex flex-wrap items-center gap-x-4 gap-y-1 pt-6 text-[14px] text-label-secondary">
                    <span className="flex items-center gap-1.5">
                      <Clock aria-hidden className="h-4 w-4" />
                      {scenario.estimatedMinutes} min
                    </span>
                    <span>{DIFFICULTY_LABELS[scenario.difficulty] || scenario.difficulty}</span>
                    <span className="ml-auto font-semibold text-evergreen-800 group-hover:underline">{hasPlayed ? "Practice again" : "Start"}</span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>

        {/* Trust Note - new users only */}
        {!isReturning && <p className="mt-8 text-[15px] text-label-secondary">Evidence-based scenarios. No account needed.</p>}

        {/* Footer */}
        <div className="mt-12 flex flex-col gap-2 border-t border-separator pt-6 text-[13px] text-label-tertiary sm:flex-row sm:items-center sm:justify-between">
          <p>Educational practice scenarios. Not medical advice or treatment.</p>
          <p>
            Struggling right now? Call or text{" "}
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
