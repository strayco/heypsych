"use client";

/**
 * Compare Page Client Component
 *
 * Unified comparison experience:
 * - Selector mode: treatment search + curated comparisons list
 * - Comparison mode: unified side-by-side comparison table
 *
 * Routes to /treatments/compare?items=... (not /universal)
 */

import { useState, useCallback } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { Waves } from "@/components/illustrations/Waves";
import { Breadcrumbs } from "@/components/directory/DirectoryIntro";
import { cn } from "@/lib/utils";
import type { TreatmentV3 } from "@/lib/schemas/treatment-v3";
import type { SerializableComparisonResult } from "@/lib/comparison/comparison-engine";
import { TreatmentSelector } from "./universal/treatment-selector";
import { UnifiedComparison } from "@/components/comparison";

// =============================================================================
// TYPES
// =============================================================================

interface CuratedComparison {
  slug: string;
  name: string;
  title: string;
  description: string;
  category: string;
  drug_class?: string;
}

interface ComparePageClientProps {
  initialTreatments: TreatmentV3[];
  comparison: SerializableComparisonResult | null;
  error?: string;
  initialCondition?: string;
  curatedComparisons: CuratedComparison[];
}

type DepthLevel = "essential" | "detailed" | "clinical";
type ViewMode = "all" | "differences" | "similarities";

// =============================================================================
// MAIN COMPONENT
// =============================================================================

export function ComparePageClient({
  initialTreatments,
  comparison,
  error,
  initialCondition,
  curatedComparisons,
}: ComparePageClientProps) {
  const router = useRouter();
  const searchParams = useSearchParams();

  // State
  const [depthLevel, setDepthLevel] = useState<DepthLevel>("detailed");
  const [viewMode, setViewMode] = useState<ViewMode>("all");
  const [showSelector, setShowSelector] = useState(initialTreatments.length === 0);
  const [copied, setCopied] = useState(false);

  // Computed
  const hasComparison = comparison !== null && comparison.treatments.length >= 2;

  // Local selection state - only update URL when 2+ items selected
  const [pendingSelection, setPendingSelection] = useState<string[]>(
    initialTreatments.map((t) => t.identity.slug)
  );

  // Handlers - routes to /treatments/compare (NOT /universal)
  const handleTreatmentsChange = useCallback(
    (slugs: string[]) => {
      // Always update local state
      setPendingSelection(slugs);

      // Only update URL when 2+ treatments or clearing
      if (slugs.length >= 2 || slugs.length === 0) {
        const params = new URLSearchParams(searchParams);
        if (slugs.length > 0) {
          params.set("items", slugs.join(","));
        } else {
          params.delete("items");
        }
        // Route to /treatments/compare (canonical URL)
        router.push(`/treatments/compare?${params.toString()}`);
      }
    },
    [router, searchParams]
  );

  const handleRemoveTreatment = useCallback(
    (slug: string) => {
      const currentItems = searchParams.get("items")?.split(",").filter(Boolean) || [];
      handleTreatmentsChange(currentItems.filter((s) => s !== slug));
    },
    [searchParams, handleTreatmentsChange]
  );

  const handleClear = useCallback(() => {
    handleTreatmentsChange([]);
  }, [handleTreatmentsChange]);

  const handleShare = useCallback(() => {
    if (comparison) {
      const url = new URL(window.location.href);
      navigator.clipboard.writeText(url.toString());
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  }, [comparison]);

  return (
    <div className="bg-canvas">
      {/* Header */}
      <header className="relative isolate overflow-hidden">
        <Waves tone="sage" seed="compare" className="absolute right-0 top-0 -z-10 h-[112px] w-full opacity-60 sm:h-[220px] sm:w-[52%] sm:opacity-90 [mask-image:linear-gradient(to_right,transparent,black_45%)]" />
        <div className="mx-auto flex max-w-[1320px] flex-col gap-5 px-5 pb-8 pt-6 sm:px-8 sm:pt-8 lg:flex-row lg:items-end lg:justify-between">
          <div className="min-w-0">
            <Breadcrumbs
              trail={[
                { label: "Treatment", href: "/treatments" },
                { label: "Treatments", href: "/treatments" },
              ]}
              current="Compare"
            />
            <h1 className="hp-title mt-5 max-w-[24ch] text-[38px] sm:text-[52px]">
              {hasComparison ? comparison.treatments.map((t) => t.identity.name).join(" vs ") : "Compare treatments"}
            </h1>
            {!hasComparison && <p className="hp-lede mt-3 max-w-[40rem]">Choose two to four treatments to see them side by side: what each is for, how well it works, side effects and more.</p>}
          </div>

          {hasComparison && (
            <div className="flex items-center gap-2">
              <button
                onClick={() => setShowSelector(true)}
                className="inline-flex min-h-11 items-center rounded-full bg-surface px-5 text-[15px] font-semibold text-label-primary ring-1 ring-separator-opaque transition-colors hover:ring-evergreen-300"
              >
                Edit
              </button>
              <button
                onClick={handleShare}
                className="inline-flex min-h-11 items-center gap-2 rounded-full bg-evergreen-800 px-5 text-[15px] font-semibold text-white transition-colors hover:bg-evergreen-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2"
              >
                {copied ? (
                  <>
                    <CheckIcon className="w-4 h-4" />
                    Copied
                  </>
                ) : (
                  <>
                    <ShareIcon className="w-4 h-4" />
                    Share
                  </>
                )}
              </button>
            </div>
          )}
        </div>
      </header>

      <div className="mx-auto max-w-[1320px] px-5 pb-20 sm:px-8">
        {/* Error State */}
        {error && (
          <div role="alert" className="mb-6 flex items-start gap-3 rounded-[20px] bg-terracotta-50 p-4 text-terracotta-800 ring-1 ring-terracotta-200">
            <AlertIcon className="w-5 h-5 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {/* Selector or Comparison */}
        {showSelector || !hasComparison ? (
          <div className="space-y-12">
            {/* Treatment Selector */}
            <TreatmentSelector
              selectedSlugs={pendingSelection}
              onSelectionChange={handleTreatmentsChange}
              onCompare={() => setShowSelector(false)}
              maxSelections={4}
            />

            {/* Curated Comparisons Section */}
            {curatedComparisons.length > 0 && (
              <div className="mx-auto max-w-4xl">
                <h2 className="hp-heading mb-2 text-[26px] sm:text-[30px]">
                  Medically reviewed comparisons
                </h2>
                <p className="mb-6 text-[16px] text-label-secondary">
                  These comparisons have been reviewed by our medical team for accuracy and clinical relevance.
                </p>
                <div className="grid gap-3">
                  {curatedComparisons.map((comp) => (
                    <Link
                      key={comp.slug}
                      href={`/treatments/compare/${comp.slug}`}
                      className={cn(
                        "block rounded-[22px] bg-botanical-50 p-5 ring-1 ring-botanical-100 sm:p-6",
                        "transition-shadow duration-200 hover:shadow-elevated",
                        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2"
                      )}
                    >
                      <div className="flex items-start justify-between gap-4">
                        <div>
                          <h3 className="hp-heading mb-1 text-[22px]">
                            {comp.name}
                          </h3>
                          <p className="text-sm text-label-secondary line-clamp-2">
                            {comp.description}
                          </p>
                        </div>
                        {comp.drug_class && (
                          <span className="shrink-0 rounded-full bg-surface px-2.5 py-1 text-[12.5px] font-medium text-botanical-800">
                            {comp.drug_class}
                          </span>
                        )}
                      </div>
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </div>
        ) : (
          <>
            {/* Unified Comparison Experience */}
            <UnifiedComparison
              comparison={comparison}
              depthLevel={depthLevel}
              viewMode={viewMode}
              onDepthChange={setDepthLevel}
              onViewModeChange={setViewMode}
              onRemoveTreatment={handleRemoveTreatment}
              onClear={handleClear}
            />

            {/* Disclaimer */}
            <div className="mt-10 rounded-[22px] bg-caution-50 p-5 ring-1 ring-caution-100">
              <div className="flex items-start gap-3">
                <InfoIcon className="w-5 h-5 text-caution-600 shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-medium text-caution-800 mb-1">
                    Medical Disclaimer
                  </p>
                  <p className="text-sm text-caution-700">
                    This comparison is for educational purposes only and does not constitute medical advice.
                    Treatment decisions should be made with a qualified healthcare provider who knows your
                    individual situation.
                  </p>
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}


// =============================================================================
// ICONS
// =============================================================================

function ShareIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      fill="none"
      viewBox="0 0 24 24"
      stroke="currentColor"
      strokeWidth={2}
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z"
      />
    </svg>
  );
}

function CheckIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      fill="none"
      viewBox="0 0 24 24"
      stroke="currentColor"
      strokeWidth={2.5}
    >
      <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
    </svg>
  );
}

function AlertIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      fill="none"
      viewBox="0 0 24 24"
      stroke="currentColor"
      strokeWidth={2}
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
      />
    </svg>
  );
}

function InfoIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      fill="none"
      viewBox="0 0 24 24"
      stroke="currentColor"
      strokeWidth={2}
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
      />
    </svg>
  );
}
