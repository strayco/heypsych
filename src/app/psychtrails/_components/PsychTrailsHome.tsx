"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Play, Clock } from "lucide-react";
import { Illustration } from "@/components/illustrations/Illustration";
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
        {/* Header: what PsychTrails is, how a trail works, and where it starts. */}
        <header className="grid items-center gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.9fr)] lg:gap-14">
          <div>
            <h1 className="hp-display">PsychTrails</h1>
            <p className="hp-lede mt-4 max-w-[34rem]">{isReturning ? "Welcome back. Pick up a trail, or try a new one." : "Practise a hard moment before you meet it: a dining hall alone, a morning you cannot get up, asking for help."}</p>
            <p className="mt-5 max-w-[34rem] text-[15.5px] leading-relaxed text-label-secondary">
              Choose a moment, make choices as it unfolds, and see which ones helped and why. Each trail takes a few minutes, needs no account, and keeps your progress in this browser.
            </p>
            {hasProgress && (
              <p className="mt-4 text-[14.5px] text-label-tertiary">
                You have practised {practiceCount} {practiceCount === 1 ? "time" : "times"}
                {scenariosCompleted > 0 ? `, finishing ${scenariosCompleted} ${scenariosCompleted === 1 ? "trail" : "trails"}` : ""}.
              </p>
            )}
          </div>
          <div aria-hidden className="relative aspect-[4/3] overflow-hidden rounded-[30px] bg-sky-50">
            <Illustration id="psychtrails" priority className="h-full w-full object-cover" sizes="(min-width: 1024px) 560px, 100vw" />
          </div>
        </header>

        {/* Scenarios */}
        <ul className="mt-12 grid gap-4 md:grid-cols-2 lg:mt-16">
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
