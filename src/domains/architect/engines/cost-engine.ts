/**
 * Cost Engine
 *
 * The one place software is priced: a product's range, one of its published
 * plans, at any headcount, for every surface (Practice Architect, Explore,
 * product pages, comparisons). Never fabricates prices - unknown stays
 * unknown. `tests/unit/single-cost-engine.test.ts` fails if price-times-
 * headcount arithmetic appears anywhere else in src/ (practice money lives in
 * src/domains/practice-economics).
 */

import {
  type PracticeFingerprint,
  type PracticeStack,
  type ProductArchitectureMetadata,
  type PricingTier,
  type StructuredPricing,
  type CostEstimate,
  getEffectiveProviderCount,
} from "../schemas";
import { getCapability, type CapabilityId } from "../schemas/lifecycle";

export type ProductMetadataMap = Map<string, ProductArchitectureMetadata>;

// ============================================================================
// INDIVIDUAL PRODUCT COST
// ============================================================================

export type ProductCostResult = {
  slug: string;
  minMonthlyCents: number | null;
  maxMonthlyCents: number | null;
  basis: string;
  isEstimate: boolean;
  requiresQuote: boolean;
  notes?: string;
  priceDisplayText?: string; // Fallback display (e.g., "$49/provider/mo") when total can't be calculated
  /**
   * The plan the low end is priced on, when the practice or the work ruled
   * out cheaper plans (see `ProductCostOptions.jobs`). Absent when every plan
   * fits or the record cannot tell.
   */
  plan?: string;
};

/** How much a practice books, when it is known (from its economics or its example). */
export type PracticeVolume = {
  /** Sessions the busiest clinician books a month. */
  sessionsPerProviderMonth?: number;
  /** Sessions the whole practice books a month. */
  sessionsPerPracticeMonth?: number;
};

export type ProductCostOptions = {
  /**
   * Price one published plan (a `pricing.tiers` entry, by name) instead of
   * the product's range. A plan with no monthly price is unknown.
   */
  plan?: string;
  /**
   * The work a setup gives this product (Architect capability ids). A plan
   * whose own limits exclude any of it does not price the setup: a
   * documentation-only plan cannot be the price of scheduling and claims.
   */
  jobs?: CapabilityId[];
  /**
   * Price a working practice. Plans the record limits to part-time or
   * low-volume use are left out unless the practice's known volume fits their
   * stated caps; numeric caps are compared with what the practice books.
   */
  practice?: PracticeVolume;
};

// ----------------------------------------------------------------------------
// Plans
// ----------------------------------------------------------------------------

/** Published plans with a monthly price. */
function pricedPlans(pricing: StructuredPricing): PricingTier[] {
  return (pricing.tiers ?? []).filter((t) => t.pricePerUnitCents !== undefined || t.flatPriceCents !== undefined);
}

/** What the first provider on a plan costs a month. */
function firstProviderCents(plan: PricingTier): number | undefined {
  return plan.pricePerUnitCents ?? plan.flatPriceCents;
}

/** True when a plan's price depends on how many providers there are. */
function planScales(plan: PricingTier): boolean {
  return plan.pricePerUnitCents !== undefined || plan.additionalUnitCents !== undefined;
}

/**
 * A plan's monthly price for `providers`: every provider at the per-provider
 * price, or the first at the plan's price and each one after at its
 * additional-provider price. Null when it depends on a headcount that is not
 * known.
 */
function planMonthlyCents(plan: PricingTier, providers: number | undefined): number | null {
  const first = firstProviderCents(plan);
  if (first === undefined) return null;
  if (!planScales(plan)) return first;
  if (providers === undefined) return null;
  if (plan.additionalUnitCents !== undefined) return first + plan.additionalUnitCents * Math.max(0, providers - 1);
  return first * providers;
}

/**
 * A product's range from its plans at a headcount: from the plan its recorded
 * starting price belongs to (the starting price itself, scaled per provider
 * when `startingPerProvider`, if no plan carries it) to its most expensive
 * plan. Null when a plan depends on a headcount that is not known.
 */
function rangeFromPlans(
  plans: PricingTier[],
  startingCents: number,
  providers: number | undefined,
  startingPerProvider: boolean
): { min: number; max: number } | null {
  const costs: number[] = [];
  for (const plan of plans) {
    const cents = planMonthlyCents(plan, providers);
    if (cents === null) return null;
    costs.push(cents);
  }
  const starting = costs.filter((_, i) => firstProviderCents(plans[i]) === startingCents);
  let min: number;
  if (starting.length > 0) min = Math.min(...starting);
  else if (!startingPerProvider) min = startingCents;
  else if (providers === undefined) return null;
  else min = startingCents * providers;
  return { min, max: Math.max(min, ...costs) };
}

function scaledNote(providers: number, isEstimate: boolean): string {
  return isEstimate ? `Scaled for ~${providers} providers` : `Scaled for ${providers} provider${providers === 1 ? "" : "s"}`;
}

/** One plan, at the fingerprint's headcount. */
function calculatePlanCost(
  productSlug: string,
  pricing: StructuredPricing,
  planName: string,
  fingerprint: PracticeFingerprint,
  priceDisplayText: string | undefined
): ProductCostResult {
  const plan = pricedPlans(pricing).find((p) => p.name === planName);
  if (!plan) {
    return {
      slug: productSlug,
      minMonthlyCents: null,
      maxMonthlyCents: null,
      basis: "unknown",
      isEstimate: false,
      requiresQuote: false,
      notes: "No monthly price published for this plan",
      priceDisplayText,
    };
  }
  const providers = getEffectiveProviderCount(fingerprint);
  if (pricing.quoteFromProviders !== undefined && providers !== undefined && providers >= pricing.quoteFromProviders) {
    return quoted(productSlug, pricing.quoteFromProviders, priceDisplayText);
  }
  const cents = planMonthlyCents(plan, providers);
  const scales = planScales(plan);
  const isEstimate = scales && cents !== null && fingerprint.exactProviderCount === undefined;
  return {
    slug: productSlug,
    minMonthlyCents: cents,
    maxMonthlyCents: cents,
    basis: pricing.basis,
    isEstimate,
    requiresQuote: false,
    notes: cents === null ? "Requires provider count" : scales && providers !== undefined ? scaledNote(providers, isEstimate) : undefined,
    priceDisplayText,
  };
}

/** Past the vendor's published headcount: a quote, never a guessed total. */
function quoted(productSlug: string, from: number, priceDisplayText: string | undefined): ProductCostResult {
  return {
    slug: productSlug,
    minMonthlyCents: null,
    maxMonthlyCents: null,
    basis: "custom-quote",
    isEstimate: false,
    requiresQuote: true,
    notes: `Custom pricing from ${from} providers`,
    priceDisplayText,
  };
}

// ----------------------------------------------------------------------------
// Plans that can do the work
// ----------------------------------------------------------------------------

/** What a "documentation features only" plan can carry. */
const DOCUMENTATION_ONLY: ReadonlySet<CapabilityId> = new Set<CapabilityId>([
  "ehr-clinical-record",
  "clinical-documentation",
  "treatment-planning",
  "assessments-mbc",
  "forms-e-signature",
  "compliance-security",
]);

type FitContext = { jobs?: CapabilityId[]; practice?: PracticeVolume; providers?: number };

/**
 * Why a plan cannot price this practice's work, from the plan's own limits;
 * null when nothing the record says rules it out. A cap the practice's volume
 * is unknown against cannot rule a plan out (the record cannot tell), but a
 * plan the record calls part-time or low-volume is not a working practice's
 * plan unless its stated cap is known to fit.
 */
export function planMisfit(plan: PricingTier, ctx: FitContext): string | null {
  const l = plan.limits;
  if (!l) return null;
  const name = plan.name ?? "This plan";
  const jobs = ctx.jobs ?? [];
  const missing = jobs.filter((j) => l.excludes?.includes(j));
  if (missing.length) return `${name} does not include ${missing.map((j) => getCapability(j)?.name.toLowerCase() ?? j).join(", ")}`;
  if (l.scope === "documentation-only" && jobs.some((j) => !DOCUMENTATION_ONLY.has(j))) return `${name} covers documentation only`;
  if (l.maxPractitioners !== undefined && ctx.providers !== undefined && ctx.providers > l.maxPractitioners) {
    return `${name} allows ${l.maxPractitioners} practitioner${l.maxPractitioners === 1 ? "" : "s"}`;
  }
  if (!ctx.practice) return null;
  const volume = l.per === "practice" ? ctx.practice.sessionsPerPracticeMonth : ctx.practice.sessionsPerProviderMonth;
  // Notes are written per session; claims are counted as sessions (an upper bound).
  const caps: [number | undefined, string][] = [
    [l.maxSessionsPerMonth, "sessions"],
    [l.maxNotesPerMonth, "notes"],
    [jobs.includes("claims-submission") ? l.maxClaimsPerMonth : undefined, "claims"],
  ];
  let knownToFit = false;
  for (const [cap, unit] of caps) {
    if (cap === undefined || volume === undefined) continue;
    if (volume > cap) return `${name} allows ${cap} ${unit} a month${l.per === "practice" ? "" : " per practitioner"}`;
    knownToFit = true;
  }
  if (l.caseload && !knownToFit) return `${name} is for ${l.caseload === "part-time" ? "part-time work" : "a low volume"}`;
  return null;
}

/** The cheapest plan that fits, and the range across the plans that fit, at a headcount. */
function fittingRange(
  plans: PricingTier[],
  ctx: FitContext,
  /** Price the fitting plans even when none of these was ruled out (the free plan was). */
  always = false
): { min: number; max: number; plan: string | undefined; reasons: string[] } | null {
  const reasons: string[] = [];
  const fitting: { plan: PricingTier; cents: number }[] = [];
  for (const plan of plans) {
    const why = planMisfit(plan, ctx);
    if (why) {
      reasons.push(why);
      continue;
    }
    const cents = planMonthlyCents(plan, ctx.providers);
    if (cents === null) return null;
    fitting.push({ plan, cents });
  }
  if (fitting.length === 0 || (reasons.length === 0 && !always)) return null;
  fitting.sort((a, b) => a.cents - b.cents);
  return { min: fitting[0].cents, max: fitting[fitting.length - 1].cents, plan: fitting[0].plan.name, reasons };
}

/**
 * Whether a published plan includes a capability, from its own limits: false
 * when the plan excludes it or is documentation-only and it is not
 * documentation; true otherwise when the product carries it; null when the
 * plan is not in the record. For sentences such as "video is in the plan
 * HeyPsych prices".
 */
export function planIncludes(metadata: ProductArchitectureMetadata | undefined, planName: string, capabilityId: CapabilityId): boolean | null {
  // A free plan is not among the priced tiers; it carries its own limits.
  const free = metadata?.pricing?.freeTier?.name === planName ? metadata.pricing.freeTier : undefined;
  const plan = metadata?.pricing?.tiers?.find((t) => t.name === planName) ?? free;
  if (!plan) return null;
  if (plan.limits?.excludes?.includes(capabilityId)) return false;
  if (plan.limits?.scope === "documentation-only" && !DOCUMENTATION_ONLY.has(capabilityId)) return false;
  return metadata!.capabilities.some((c) => c.capabilityId === capabilityId && !c.requiresAddon);
}

/** Sessions booked a month, from a practice's clinician groups (count, sessions a week, weeks a year). */
export function practiceVolume(clinicians: { count: number; sessionsPerWeek: number; weeksPerYear: number }[]): PracticeVolume {
  if (clinicians.length === 0) return {};
  const perClinician = clinicians.map((g) => (g.sessionsPerWeek * g.weeksPerYear) / 12);
  return {
    sessionsPerProviderMonth: Math.round(Math.max(...perClinician)),
    sessionsPerPracticeMonth: Math.round(clinicians.reduce((t, g, i) => t + g.count * perClinician[i], 0)),
  };
}

// ----------------------------------------------------------------------------
// Product
// ----------------------------------------------------------------------------

/**
 * Calculate cost for a single product, or one of its plans.
 *
 * The canonical per-product estimator: the stack cost engine, the capability
 * recommendation service, Explore and the product pages all price through it,
 * so a product costs the same everywhere at the same headcount.
 */
export function calculateProductCost(
  productSlug: string,
  metadata: ProductArchitectureMetadata | undefined,
  fingerprint: PracticeFingerprint,
  options: ProductCostOptions = {}
): ProductCostResult {
  if (!metadata?.pricing) {
    return {
      slug: productSlug,
      minMonthlyCents: null,
      maxMonthlyCents: null,
      basis: "unknown",
      isEstimate: false,
      requiresQuote: false,
      priceDisplayText: undefined,
    };
  }

  // Capture the display text for fallback use (may be updated for percentage pricing)
  let priceDisplayText = metadata.pricing.priceDisplayText;

  const pricing = metadata.pricing;

  // The vendor quotes from a headcount, and this practice is at or past it.
  const headcount = getEffectiveProviderCount(fingerprint);
  if (pricing.quoteFromProviders !== undefined && headcount !== undefined && headcount >= pricing.quoteFromProviders) {
    return quoted(productSlug, pricing.quoteFromProviders, priceDisplayText);
  }

  // Handle custom quote
  if (pricing.requiresQuote || pricing.basis === "custom-quote") {
    return {
      slug: productSlug,
      minMonthlyCents: null,
      maxMonthlyCents: null,
      basis: "custom-quote",
      isEstimate: false,
      requiresQuote: true,
      notes: pricing.notes,
      priceDisplayText,
    };
  }

  // Handle free products
  if (pricing.basis === "free") {
    return {
      slug: productSlug,
      minMonthlyCents: 0,
      maxMonthlyCents: 0,
      basis: "free",
      isEstimate: false,
      requiresQuote: false,
      priceDisplayText: "Free",
    };
  }

  // One published plan rather than the product's range.
  if (options.plan !== undefined) {
    return calculatePlanCost(productSlug, pricing, options.plan, fingerprint, priceDisplayText);
  }

  // Handle freemium. A free tier is often not what a practice would use (a
  // directory's free profile that never appears in search), so when a paid
  // plan is published the estimate uses its starting price and says a free
  // plan exists. Only a freemium product with no published paid price is $0.
  const planAwareEarly = options.jobs !== undefined || options.practice !== undefined;
  const freeMisfit =
    planAwareEarly && pricing.freeTier?.limits
      ? planMisfit({ name: pricing.freeTier.name ?? "The free plan", limits: pricing.freeTier.limits }, { jobs: options.jobs, practice: options.practice, providers: headcount })
      : null;
  if (pricing.basis === "freemium" && pricing.freeTierAvailable && freeMisfit) {
    // The free plan cannot carry this practice's work: the cheapest paid plan that can, or unknown.
    const fitted = fittingRange(pricedPlans(pricing), { jobs: options.jobs, practice: options.practice, providers: headcount }, true);
    return {
      slug: productSlug,
      minMonthlyCents: fitted ? fitted.min : null,
      maxMonthlyCents: fitted ? fitted.max : null,
      basis: "freemium",
      isEstimate: fitted !== null && fingerprint.exactProviderCount === undefined,
      requiresQuote: false,
      notes: fitted ? `Priced on ${fitted.plan}: ${[freeMisfit, ...fitted.reasons].join("; ")}` : `${freeMisfit}; no paid plan with a published monthly price fits`,
      priceDisplayText,
      ...(fitted?.plan ? { plan: fitted.plan } : {}),
    };
  }
  if (pricing.basis === "freemium" && pricing.freeTierAvailable) {
    const paid = pricing.minPriceCents && pricing.minPriceCents > 0 ? pricing.minPriceCents : null;
    return {
      slug: productSlug,
      minMonthlyCents: paid ?? 0,
      maxMonthlyCents: pricing.maxPriceCents ?? paid ?? null,
      basis: "freemium",
      isEstimate: true,
      requiresQuote: false,
      notes: paid ? "Free plan available; estimate uses the lowest paid plan" : "Free tier available; paid features additional",
      priceDisplayText: priceDisplayText || "Free tier available",
    };
  }

  // No recorded price: unknown, never $0. (A per-clinician product with no
  // starting price was being priced at $0 × headcount.)
  if (pricing.minPriceCents === undefined) {
    return {
      slug: productSlug,
      minMonthlyCents: null,
      maxMonthlyCents: null,
      basis: "unknown",
      isEstimate: false,
      requiresQuote: false,
      notes: "Price not published in our records",
      priceDisplayText,
    };
  }

  // Get provider count for per-provider pricing
  const providerCount = getEffectiveProviderCount(fingerprint);
  const startingCents = pricing.minPriceCents;
  // Published plans, when the catalog has them, give the range its top and
  // price each provider after the first the way the vendor does.
  const plans = pricedPlans(pricing);

  let minMonthlyCents: number | null = null;
  let maxMonthlyCents: number | null = null;
  let basis: string = pricing.basis;
  let isEstimate = false;
  const notes: string[] = [];
  // A setup prices the plan that can do its work for this practice.
  const planAware = options.jobs !== undefined || options.practice !== undefined;
  const fitContext: FitContext = { jobs: options.jobs, practice: options.practice };
  let planName: string | undefined;

  switch (pricing.basis) {
    case "per-provider-month": {
      const minPerProvider = startingCents;
      const maxPerProvider = pricing.maxPriceCents ?? minPerProvider;
      if (providerCount !== undefined) {
        const fitted = planAware ? fittingRange(plans, { ...fitContext, providers: providerCount }, freeMisfit !== null) : null;
        const fromPlans = fitted ?? (plans.length > 0 ? rangeFromPlans(plans, minPerProvider, providerCount, true) : null);
        if (freeMisfit && fitted) fitted.reasons.unshift(freeMisfit);
        minMonthlyCents = fromPlans ? fromPlans.min : minPerProvider * providerCount;
        maxMonthlyCents = fromPlans ? fromPlans.max : maxPerProvider * providerCount;
        isEstimate = fingerprint.exactProviderCount === undefined;
        notes.push(scaledNote(providerCount, isEstimate));
        if (fitted) {
          planName = fitted.plan;
          notes.push(planNote(fitted));
        }
      } else {
        notes.push("Requires provider count");
        // Generate fallback display text for per-provider pricing
        if (!priceDisplayText) {
          priceDisplayText =
            minPerProvider === maxPerProvider
              ? formatCost(minPerProvider) + "/provider/mo"
              : `${formatCost(minPerProvider)}–${formatCost(maxPerProvider)}/provider/mo`;
        }
      }
      break;
    }

    case "per-provider-year": {
      const minPerProviderYear = pricing.minPriceCents ?? 0;
      const maxPerProviderYear = pricing.maxPriceCents ?? minPerProviderYear;
      if (providerCount !== undefined) {
        minMonthlyCents = Math.round((minPerProviderYear * providerCount) / 12);
        maxMonthlyCents = Math.round((maxPerProviderYear * providerCount) / 12);
        isEstimate = fingerprint.exactProviderCount === undefined;
        notes.push(
          isEstimate
            ? `Scaled for ~${providerCount} providers (annual)`
            : `Scaled for ${providerCount} provider${providerCount === 1 ? "" : "s"} (annual)`
        );
      } else {
        notes.push("Requires provider count");
        // Generate fallback display text for per-provider pricing
        if (!priceDisplayText) {
          priceDisplayText =
            minPerProviderYear === maxPerProviderYear
              ? formatCost(minPerProviderYear) + "/provider/yr"
              : `${formatCost(minPerProviderYear)}–${formatCost(maxPerProviderYear)}/provider/yr`;
        }
      }
      break;
    }

    case "flat-monthly":
    case "per-practice-month": {
      // A plan that charges per additional provider needs the headcount; without
      // one, the recorded prices stand.
      const fitted = planAware ? fittingRange(plans, { ...fitContext, providers: providerCount }, freeMisfit !== null) : null;
      const fromPlans = fitted ?? (plans.length > 0 ? rangeFromPlans(plans, startingCents, providerCount, false) : null);
      if (freeMisfit && fitted) fitted.reasons.unshift(freeMisfit);
      minMonthlyCents = fromPlans ? fromPlans.min : startingCents;
      maxMonthlyCents = fromPlans ? fromPlans.max : pricing.maxPriceCents ?? minMonthlyCents;
      if (fitted) {
        planName = fitted.plan;
        notes.push(planNote(fitted));
      }
      if (fromPlans && providerCount !== undefined && plans.some(planScales)) {
        isEstimate = fingerprint.exactProviderCount === undefined;
        notes.push(scaledNote(providerCount, isEstimate));
      }
      break;
    }

    case "flat-annual":
      minMonthlyCents = Math.round((pricing.minPriceCents ?? 0) / 12);
      maxMonthlyCents = pricing.maxPriceCents
        ? Math.round(pricing.maxPriceCents / 12)
        : minMonthlyCents;
      break;

    case "per-practice-year":
      minMonthlyCents = Math.round((pricing.minPriceCents ?? 0) / 12);
      maxMonthlyCents = pricing.maxPriceCents
        ? Math.round(pricing.maxPriceCents / 12)
        : minMonthlyCents;
      break;

    case "per-location-month":
      if (fingerprint.exactLocationCount !== undefined) {
        minMonthlyCents = (pricing.minPriceCents ?? 0) * fingerprint.exactLocationCount;
        maxMonthlyCents = pricing.maxPriceCents
          ? pricing.maxPriceCents * fingerprint.exactLocationCount
          : minMonthlyCents;
      } else {
        // Assume 1 location if not specified
        minMonthlyCents = pricing.minPriceCents ?? 0;
        maxMonthlyCents = pricing.maxPriceCents ?? minMonthlyCents;
        notes.push("Assuming 1 location");
        isEstimate = true;
      }
      break;

    case "per-encounter":
      if (fingerprint.monthlyEncounterVolume !== undefined) {
        minMonthlyCents = (pricing.minPriceCents ?? 0) * fingerprint.monthlyEncounterVolume;
        maxMonthlyCents = pricing.maxPriceCents
          ? pricing.maxPriceCents * fingerprint.monthlyEncounterVolume
          : minMonthlyCents;
      } else {
        notes.push("Requires encounter volume");
      }
      break;

    case "per-transaction":
      if (fingerprint.monthlyTransactionVolume !== undefined) {
        minMonthlyCents = (pricing.minPriceCents ?? 0) * fingerprint.monthlyTransactionVolume;
        maxMonthlyCents = pricing.maxPriceCents
          ? pricing.maxPriceCents * fingerprint.monthlyTransactionVolume
          : minMonthlyCents;
      } else {
        notes.push("Requires transaction volume");
      }
      break;

    case "percentage-collections": {
      // Pricing stores basis points: 300 = 3%, 600 = 6%
      const minBasisPoints = pricing.minPriceCents ?? 0;
      const maxBasisPoints = pricing.maxPriceCents ?? minBasisPoints;

      // For calculation: convert to decimal rate (300 bp → 0.03)
      const minDecimalRate = minBasisPoints / 10_000;
      const maxDecimalRate = maxBasisPoints / 10_000;

      // For display: convert to percentage (300 bp → 3%)
      const minPct = minBasisPoints / 100;
      const maxPct = maxBasisPoints / 100;

      if (fingerprint.monthlyCollections !== undefined) {
        // monthlyCollections is in dollars, convert to cents and apply rate
        minMonthlyCents = Math.round(fingerprint.monthlyCollections * 100 * minDecimalRate);
        maxMonthlyCents = Math.round(fingerprint.monthlyCollections * 100 * maxDecimalRate);
        isEstimate = true;
        notes.push(`${minPct}–${maxPct}% of $${fingerprint.monthlyCollections.toLocaleString()} collections`);
      } else {
        notes.push("Requires monthly collections estimate");
      }

      // Always generate display text for percentage-based pricing
      if (!priceDisplayText) {
        priceDisplayText =
          minPct === maxPct
            ? `${minPct}% of collections`
            : `${minPct}–${maxPct}% of collections`;
      }
      break;
    }

    default:
      basis = "unknown";
  }

  return {
    slug: productSlug,
    minMonthlyCents,
    maxMonthlyCents,
    basis,
    isEstimate,
    requiresQuote: false,
    notes: notes.length > 0 ? notes.join("; ") : pricing.notes,
    priceDisplayText,
    ...(planName ? { plan: planName } : {}),
  };
}

/** "Priced on Essential: Starter does not include telehealth". */
function planNote(fitted: { plan: string | undefined; reasons: string[] }): string {
  return `Priced on ${fitted.plan ?? "the plan that fits"}: ${fitted.reasons.join("; ")}`;
}

// ============================================================================
// MAIN ENGINE
// ============================================================================

/**
 * Calculate total stack cost estimate
 */
export function calculateStackCost(
  stack: PracticeStack,
  metadataMap: ProductMetadataMap
): CostEstimate {
  const productCosts: ProductCostResult[] = [];
  const assumptions: string[] = [];

  let knownMinTotal = 0;
  let knownMaxTotal = 0;
  let hasKnownCosts = false;
  let unknownCount = 0;
  let customQuoteCount = 0;

  // Calculate cost for each product
  for (const selected of stack.selectedProducts) {
    // Skip demo products only when NOT in demo mode
    if (!stack.isDemoMode && selected.isDemo) continue;

    const metadata = metadataMap.get(selected.slug);
    const cost = calculateProductCost(selected.slug, metadata, stack.fingerprint);
    productCosts.push(cost);

    if (cost.requiresQuote) {
      customQuoteCount++;
    } else if (cost.minMonthlyCents === null) {
      unknownCount++;
    } else {
      hasKnownCosts = true;
      knownMinTotal += cost.minMonthlyCents;
      knownMaxTotal += cost.maxMonthlyCents ?? cost.minMonthlyCents;
    }

    if (cost.isEstimate && cost.notes) {
      assumptions.push(cost.notes);
    }
  }

  // Calculate per-clinician costs
  const providerCount = getEffectiveProviderCount(stack.fingerprint);
  let perClinicianMinMonthlyCents: number | null = null;
  let perClinicianMaxMonthlyCents: number | null = null;

  if (hasKnownCosts && providerCount !== undefined && providerCount > 0) {
    perClinicianMinMonthlyCents = Math.round(knownMinTotal / providerCount);
    perClinicianMaxMonthlyCents = Math.round(knownMaxTotal / providerCount);
  }

  return {
    knownMinMonthlyCents: hasKnownCosts ? knownMinTotal : null,
    knownMaxMonthlyCents: hasKnownCosts ? knownMaxTotal : null,
    knownMinAnnualCents: hasKnownCosts ? knownMinTotal * 12 : null,
    knownMaxAnnualCents: hasKnownCosts ? knownMaxTotal * 12 : null,
    perClinicianMinMonthlyCents,
    perClinicianMaxMonthlyCents,
    productCount: productCosts.length,
    knownPricingCount: productCosts.filter((p) => p.minMonthlyCents !== null).length,
    unknownPricingCount: unknownCount,
    customQuoteCount,
    assumptions: [...new Set(assumptions)], // Deduplicate
    productCosts,
  };
}

/**
 * Format cost for display
 */
export function formatCost(cents: number): string {
  const dollars = cents / 100;
  if (dollars >= 1000) {
    return `$${(dollars / 1000).toFixed(1)}k`;
  }
  return `$${dollars.toFixed(0)}`;
}

/**
 * Format cost range for display
 */
export function formatCostRange(
  minCents: number | null,
  maxCents: number | null,
  unknownCount: number,
  customQuoteCount: number
): string {
  const parts: string[] = [];

  if (minCents !== null && maxCents !== null) {
    if (minCents === maxCents) {
      parts.push(formatCost(minCents));
    } else {
      parts.push(`${formatCost(minCents)}-${formatCost(maxCents)}`);
    }
  }

  if (customQuoteCount > 0) {
    parts.push(`+${customQuoteCount} custom quote${customQuoteCount > 1 ? "s" : ""}`);
  }

  // Unknown count shown separately below with better context (e.g., "1 product with usage-based pricing")
  // If no known costs, show clearer message
  if (parts.length === 0) {
    return unknownCount > 0 ? "Varies by usage" : "Unknown";
  }

  return parts.join(" ");
}

/**
 * Check if cost is within budget
 */
export function checkBudget(
  estimate: CostEstimate,
  monthlyBudget: number | undefined
): {
  isWithinBudget: boolean | null;
  percentOfBudget: number | null;
  message: string;
} {
  if (!monthlyBudget) {
    return {
      isWithinBudget: null,
      percentOfBudget: null,
      message: "No budget specified",
    };
  }

  if (estimate.knownMaxMonthlyCents === null) {
    return {
      isWithinBudget: null,
      percentOfBudget: null,
      message: "Unable to estimate total cost",
    };
  }

  const budgetCents = monthlyBudget * 100;
  const percentOfBudget = Math.round((estimate.knownMaxMonthlyCents / budgetCents) * 100);

  if (estimate.knownMaxMonthlyCents <= budgetCents) {
    return {
      isWithinBudget: true,
      percentOfBudget,
      message: `Within budget (${percentOfBudget}% of budget)`,
    };
  } else if (estimate.knownMinMonthlyCents !== null && estimate.knownMinMonthlyCents <= budgetCents) {
    return {
      isWithinBudget: null, // Partially within
      percentOfBudget,
      message: `May exceed budget depending on options`,
    };
  } else {
    return {
      isWithinBudget: false,
      percentOfBudget,
      message: `Exceeds budget by ${formatCost(estimate.knownMinMonthlyCents! - budgetCents)}`,
    };
  }
}
