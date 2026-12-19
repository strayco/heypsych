/**
 * Project Summary Service
 *
 * Derives the two persistent numbers shown outside the illustrated world:
 * how many decisions remain, and what the software is estimated to cost.
 *
 * Cost is summed over *unique assigned products*, not over illustrated
 * objects. An EHR that covers records, scheduling, intake, and telehealth
 * lights up four objects and is charged once.
 *
 * Unknown prices stay unknown. The estimate is explicitly labelled incomplete
 * rather than quietly treating an unpriced product as free.
 */

import { calculateProductCost, practiceVolume } from "../engines/cost-engine";
import { exampleAssumptions } from "@/domains/practice-economics/examples";
import type { PracticeFingerprint } from "../schemas/fingerprint";
import type { ProductArchitectureMetadata } from "../schemas/product-metadata";
import type { PracticeProject } from "../schemas/practice-project";

export interface ProjectCostLine {
  productSlug: string;
  productName: string;
  /** Null when the price is unknown or quote-based. The lowest published plan at this headcount. */
  monthlyCents: number | null;
  /**
   * The highest published plan at this headcount, with the same add-ons; null
   * when unknown. Plans differ in what they include, and the catalog does not
   * say which plan a given set of work needs, so the price of the plan a
   * practice actually needs lies between the two.
   */
  maxMonthlyCents: number | null;
  /** Vendor-published display text, used when a total cannot be computed. */
  priceDisplayText?: string;
  requiresQuote: boolean;
  isEstimate: boolean;
  note?: string;
  /** Pricing basis from the cost engine (e.g. "per-provider-month"), for explanations. */
  basis: string;
  /** The published plan the line is priced on, when the practice or its work ruled out cheaper plans. */
  plan?: string;
}

export interface ProjectCostSummary {
  lines: ProjectCostLine[];

  /** Sum of every line with a known price. */
  knownMonthlyCents: number;

  /** The same lines at their highest published plans: the top of the range the real cost falls in. */
  knownMaxMonthlyCents: number;

  /** Products whose price could not be determined. */
  unknownCount: number;

  /** Products that require a sales quote. */
  quoteCount: number;

  /**
   * True when at least one assigned product has no usable price, meaning the
   * total understates the real cost and must be labelled incomplete.
   */
  isIncomplete: boolean;

  /** True when any line was scaled from an assumed provider count. */
  hasEstimatedLines: boolean;

  /** Assumptions behind the number, surfaced in the breakdown. */
  assumptions: string[];
}

/**
 * Compute the cost summary for a project.
 *
 * `metadataBySlug` is the catalog the caller already loaded. Products missing
 * from it are reported as unknown rather than dropped, so a catalog gap can
 * never silently reduce the estimate.
 */
export function calculateProjectCost(
  project: PracticeProject,
  fingerprint: PracticeFingerprint,
  metadataBySlug: Map<string, ProductArchitectureMetadata>
): ProjectCostSummary {
  const lines: ProjectCostLine[] = [];
  const assumptions = new Set<string>();

  let knownMonthlyCents = 0;
  let knownMaxMonthlyCents = 0;
  let unknownCount = 0;
  let quoteCount = 0;
  let hasEstimatedLines = false;

  // Unique products, so shared coverage is never double-charged.
  const seen = new Set<string>();
  // Each tool is priced on the cheapest plan that can do the work it carries
  // for this practice's volume (from its economics, or the example shaped by
  // its profile), not on the product's cheapest plan.
  const practice = practiceVolume((project.economics ?? exampleAssumptions(project.profile)).clinicians);

  for (const assignment of project.assignments) {
    if (seen.has(assignment.productSlug)) continue;
    seen.add(assignment.productSlug);

    const metadata = metadataBySlug.get(assignment.productSlug);
    const jobs = [
      ...new Set(project.assignments.filter((a) => a.productSlug === assignment.productSlug).flatMap((a) => a.capabilityIds)),
    ];
    // A line with work to carry is priced on the plan that can carry it; a bare product (Explore's
    // one-clinician price) keeps its published range.
    const cost = calculateProductCost(assignment.productSlug, metadata, fingerprint, jobs.length > 0 ? { jobs, practice } : {});

    // Use the low end of the range: an estimate that overstates cost is as
    // misleading as one that understates it, and min is the figure vendors
    // publish.
    let monthlyCents = cost.minMonthlyCents;
    let maxMonthlyCents = cost.maxMonthlyCents ?? cost.minMonthlyCents;

    // Paid add-ons the practice relies on: a capability this product carries
    // here only as an add-on is paid for, exactly as the setup optimizer
    // counts it. An add-on without a published price makes the line unknown,
    // never cheaper.
    const carried = new Set(
      project.assignments.filter((a) => a.productSlug === assignment.productSlug).flatMap((a) => a.capabilityIds)
    );
    const addons = (metadata?.capabilities ?? []).filter((c) => c.requiresAddon && carried.has(c.capabilityId));
    let addonNote: string | undefined;
    if (addons.length > 0 && monthlyCents !== null && !cost.requiresQuote) {
      if (addons.some((c) => c.addonPriceCents === undefined)) {
        monthlyCents = null;
        maxMonthlyCents = null;
        addonNote = "Relies on a paid add-on without a published price";
      } else {
        const extra = addons.reduce((t, c) => t + (c.addonPriceCents ?? 0), 0);
        monthlyCents += extra;
        if (maxMonthlyCents !== null) maxMonthlyCents += extra;
        addonNote = `Includes $${Math.round(extra / 100)}/mo in paid add-ons`;
      }
    }

    if (cost.requiresQuote) {
      quoteCount++;
    } else if (monthlyCents === null) {
      unknownCount++;
    } else {
      knownMonthlyCents += monthlyCents;
      knownMaxMonthlyCents += Math.max(monthlyCents, maxMonthlyCents ?? monthlyCents);
    }

    if (cost.isEstimate) {
      hasEstimatedLines = true;
    }
    if (cost.notes) {
      assumptions.add(cost.notes);
    }
    if (addonNote) assumptions.add(`${assignment.productName}: ${addonNote.toLowerCase()}`);

    lines.push({
      productSlug: assignment.productSlug,
      productName: assignment.productName,
      monthlyCents: cost.requiresQuote ? null : monthlyCents,
      maxMonthlyCents: cost.requiresQuote || monthlyCents === null ? null : Math.max(monthlyCents, maxMonthlyCents ?? monthlyCents),
      priceDisplayText: cost.priceDisplayText,
      requiresQuote: cost.requiresQuote,
      isEstimate: cost.isEstimate,
      note: [cost.notes, addonNote].filter((n) => !!n).join(". ") || undefined,
      basis: cost.basis,
      ...(cost.plan ? { plan: cost.plan } : {}),
    });
  }

  lines.sort((a, b) => a.productName.localeCompare(b.productName));

  if (fingerprint.exactProviderCount === undefined && fingerprint.sizeBucket) {
    assumptions.add(
      "Per-provider prices are scaled from your practice size, not an exact headcount"
    );
  }

  return {
    lines,
    knownMonthlyCents,
    knownMaxMonthlyCents,
    unknownCount,
    quoteCount,
    isIncomplete: unknownCount > 0 || quoteCount > 0,
    hasEstimatedLines,
    assumptions: [...assumptions],
  };
}

/**
 * Format the headline cost string.
 *
 * Never renders a bare number when the estimate is incomplete.
 */
export function formatProjectCost(summary: ProjectCostSummary): string {
  const dollars = Math.round(summary.knownMonthlyCents / 100);

  if (summary.lines.length === 0) {
    return "No tools selected yet";
  }

  const missing = summary.unknownCount + summary.quoteCount;

  // Leading with "$0/month" when nothing could be priced reads as a free
  // stack. The absence of a price is not a price of zero.
  if (summary.knownMonthlyCents === 0 && missing > 0) {
    return missing === 1
      ? "1 tool, price not published"
      : `${missing} tools, prices not published`;
  }

  const base = `$${dollars.toLocaleString()}/month`;
  if (!summary.isIncomplete) return base;

  return `${base} + ${missing} unpriced`;
}
