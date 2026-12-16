import React, { useMemo } from "react";
import type { Resource } from "@/lib/types/support-community";
import type { Hotline } from "@/lib/loaders/support-community-loader";
import { ResourceCard } from "./ResourceCard";
import { CrisisAtoZSection } from "./CrisisAtoZSection";

interface Props {
  resources: Resource[];
  hotlines: Hotline[];
  page?: number;
}

// Pinned resources always shown at top - moved outside component to avoid dependency issues
const PINNED_IDS = ["988-lifeline", "crisis-text-line"];

/**
 * Help first: the two national lines, with call, text and chat one tap
 * away, rendered without waiting for anything; then the specialized lines.
 */
export function ImmediateCrisisTab({ resources, hotlines, page = 1 }: Props) {
  // Pin 988 and Crisis Text Line
  const pinnedResources = useMemo(
    () => PINNED_IDS.map((id) => resources.find((r) => r.id === id)).filter((r): r is Resource => Boolean(r)),
    [resources]
  );

  // Filter out pinned resources from A-Z section to avoid duplicates
  const atozHotlines = useMemo(() => hotlines.filter((h) => !PINNED_IDS.includes(h.id)), [hotlines]);

  return (
    <div>
      <section aria-labelledby="help-now" className="rounded-[30px] bg-terracotta-50 p-5 ring-1 ring-terracotta-100 sm:p-8 lg:p-10">
        <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-2">
          <h2 id="help-now" className="hp-title text-[32px] sm:text-[44px]">
            In crisis? Get help now
          </h2>
          <p className="text-[15.5px] text-label-secondary">Free, confidential support, available 24/7.</p>
        </div>

        <div className="mt-6 grid gap-3 sm:gap-4 md:grid-cols-2">
          {pinnedResources.map((resource) => (
            <ResourceCard key={resource.id} resource={resource} variant="crisis" />
          ))}
        </div>

        <p className="mt-5 text-[14.5px] leading-relaxed text-label-secondary">
          If you or someone else is in immediate danger, call <a href="tel:911" className="font-semibold text-label-primary underline decoration-terracotta-300 underline-offset-4">911</a>.
        </p>
      </section>

      {/* A-Z Specialized Crisis Hotlines */}
      {atozHotlines.length > 0 && (
        <div className="mt-14 sm:mt-16">
          <CrisisAtoZSection hotlines={atozHotlines} page={page} />
        </div>
      )}
    </div>
  );
}
