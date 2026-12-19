/**
 * V4 Product Adapter
 *
 * Derives ProductArchitectureMetadata from ClinicianToolV4 data.
 * Used when explicit Architect metadata is not available.
 */

import type { ClinicianToolV4, PricingTierLimitsZ } from "@/lib/schemas/clinician-tool-v4";
import type { z } from "zod";

type TierLimits = z.infer<typeof PricingTierLimitsZ>;
import {
  ProductArchitectureMetadataZ,
  type ProductArchitectureMetadata,
  type ProductArchitectureMetadataInput,
  type ProductCapabilityInput,
  type ProductIntegration,
  type ProductIntegrationInput,
  type PracticeFitEvidenceInput,
  type StructuredPricingInput,
  type PricingTier,
  type PlanLimits,
  type CapabilityStrength,
  type PricingBasis,
  type PracticeType,
  type PracticeSizeBucket,
  type ClinicalRole,
} from "../schemas";
import { mapV4ToArchitectCapabilities } from "./capability-mapping";
import { CapabilityIdZ, type CapabilityId } from "../schemas/lifecycle";

// ============================================================================
// ADD-ON CAPABILITY MAPPINGS
// ============================================================================

/**
 * Maps V4 add-on keys to Architect capability IDs
 * Used to detect when a capability is provided via paid add-on
 */
/**
 * Paid add-ons in the records (`pricing.add_ons`, keyed by the vendor's own
 * add-on name) and the capabilities they gate. An add-on never adds a
 * capability: it marks one the product otherwise claims as available only at
 * extra cost, so it reads as "add-on" (with its price where recorded), never
 * as included. Every key here was checked against the records' add-on names;
 * names that gate no capability (seats, tax filing, quality reporting, a
 * website builder) or that only upgrade something already included
 * (premium or group video) are deliberately absent.
 */
const ADDON_TO_CAPABILITIES: Record<string, string[]> = {
  // A generic e-prescribing add-on covers legend drugs. It is not evidence of
  // EPCS, which must come from an explicit controlled-substance claim; when
  // the add-on's own description names EPCS, an EPCS claim is gated by it
  // too (see EPCS_IN_ADDON below).
  e_prescribing: ["prescribing-erx"],
  eprescribing: ["prescribing-erx"],
  eprescribe: ["prescribing-erx"],
  care_aide_ai: ["ai-documentation-scribe"],
  ai_scribe: ["ai-documentation-scribe"],
  ai_notes: ["ai-documentation-scribe"],
  ai_session_assistant: ["ai-documentation-scribe"],
  therapyfuel_ai: ["ai-documentation-scribe"],
  wiley_treatment_planners: ["treatment-planning"],
  labs: ["labs-results"],
  telehealth: ["telehealth"],
  telehealth_addon: ["telehealth"],
  insurance_billing: ["claims-submission", "clearinghouse", "eligibility-verification", "denial-management"],
  payroll: ["payroll-compensation"],
};

/** An e-prescribing add-on whose own description says it carries EPCS. */
const EPCS_IN_ADDON = /\bEPCS\b|controlled substances?/i;

/** Listed among add-ons but included in every plan: not an add-on. */
function includedInEveryPlan(addon: { price_cents?: number; price_display?: string; description?: string }): boolean {
  if (addon.price_cents && addon.price_cents > 0) return false;
  return /^\s*included\s*$/i.test(addon.price_display ?? "") || /included in all plans/i.test(addon.description ?? "");
}

// ============================================================================
// AUDIENCE MAPPINGS
// ============================================================================

const PRACTICE_SETTING_TO_TYPE: Record<string, PracticeType> = {
  "solo-practice": "solo-clinician",
  "group-practice": "therapy-group",
  "community-mental-health": "community-behavioral-health",
  "hospital-inpatient": "iop-php",
  "telehealth-only": "telehealth-first",
  "multi-site-enterprise": "therapy-group",
  "integrated-care": "therapy-plus-psychiatry",
  "residential-treatment": "iop-php",
};

const ORG_SIZE_TO_BUCKET: Record<string, PracticeSizeBucket[]> = {
  solo: ["solo"],
  "small-2-10": ["2-5", "6-10"],
  "medium-11-50": ["11-25", "26-50"],
  "large-51-200": ["51-100", "101-250"],
  "enterprise-200-plus": ["101-250", "250+"],
};

const CLINICIAN_ROLE_TO_CLINICAL: Record<string, ClinicalRole> = {
  psychiatrist: "psychiatrist",
  psychologist: "psychologist",
  "therapist-lcsw-lmft": "therapist",
  "psychiatric-np-pa": "psychiatric-np",
  "practice-administrator": "administrator",
  "billing-specialist": "biller",
  "care-coordinator": "care-coordinator",
  "medical-director": "psychiatrist",
};

// ============================================================================
// PRIMARY CATEGORY → CORE CAPABILITIES
// ============================================================================

/**
 * Maps V4 primary category to the core Architect capabilities
 * Products in a category should have "core" strength for these
 */
const CATEGORY_CORE_CAPABILITIES: Record<string, string[]> = {
  "ehr-practice-management": [
    "ehr-clinical-record",
    "clinical-documentation",
    "scheduling",
    "appointment-reminders", // Standard EHR feature - virtually all EHRs have this
    "intake", // Standard EHR feature - patient onboarding/intake
  ],
  "ai-scribe-documentation": ["ai-documentation-scribe", "clinical-documentation"],
  // IMPORTANT: billing-rcm-insurance is too broad - it includes:
  // - Full RCM platforms (Waystar, Cedar) - have explicit capabilities
  // - Payment processors (IvyPay, Stripe) - only do payment-processing
  // - Clearinghouses - have clearinghouse capability
  // - Denial management tools - have denial-management capability
  // Don't blanket-map; rely on explicit V4 capabilities for proper mapping
  "billing-rcm-insurance": [],
  "telehealth-communication": ["telehealth", "secure-messaging"],
  // credentialing-workforce: Most tools here handle payer credentialing
  "credentialing-workforce": ["credentialing-payer-enrollment"],
  // clinical-supervision: Supervision platforms for clinicians
  "clinical-supervision": ["clinical-supervision", "quality-assurance"],
  // Provider networks: NOT all have telehealth (e.g., Headway, Alma are credentialing platforms)
  // Telehealth is derived from feature_flags.has_telehealth instead
  "provider-network-virtual-care": [
    "patient-acquisition",
    "provider-matching",
    "credentialing-payer-enrollment",
  ],
  "measurement-outcomes-dtx": ["assessments-mbc"],
  // Digital therapeutics - FDA-cleared treatment delivery tools
  "digital-therapeutics": ["assessments-mbc", "treatment-planning"],
  "ai-copilot-clinical": ["ai-documentation-scribe"],
  // Clinical decision support tools help with diagnosis and treatment planning
  "clinical-decision-support": ["treatment-planning"],
  "patient-engagement": ["patient-portal", "secure-messaging", "appointment-reminders"],
  "intake-scheduling-forms": ["intake", "scheduling", "forms-e-signature"],
  // Category membership is not EPCS evidence. A dedicated e-prescribing
  // product covers legend-drug prescribing; controlled-substance (EPCS)
  // support must come from an explicit `epcs` or `epcs-controlled` claim.
  "prescribing-erx": ["prescribing-erx"],
  "compliance-consent-security": ["compliance-security"],
  "analytics-reporting": ["analytics-bi"],
  "care-coordination-referrals": ["care-coordination", "referrals-transitions"],
};

// ============================================================================
// DERIVATION FUNCTIONS
// ============================================================================

/**
 * Derive Architect metadata from V4 tool data
 */
export function deriveArchitectMetadata(
  tool: ClinicianToolV4
): ProductArchitectureMetadata {
  const input: ProductArchitectureMetadataInput = {
    productSlug: tool.slug,
    capabilityMapStatus: "unreviewed",
    capabilities: deriveCapabilities(tool),
    integrations: deriveIntegrations(tool),
    fitEvidence: deriveFitEvidence(tool),
    pricing: derivePricing(tool),
  };
  // Parse through Zod to apply all defaults
  return ProductArchitectureMetadataZ.parse(input);
}

/**
 * Build a map of capability ID → add-on price (in cents) from V4 pricing add_ons
 */
function buildAddonCapabilityMap(
  tool: ClinicianToolV4
): Map<string, number | undefined> {
  const addonMap = new Map<string, number | undefined>();
  const addOns = tool.pricing?.add_ons;

  if (!addOns) return addonMap;

  for (const [addonKey, addonData] of Object.entries(addOns)) {
    const capabilities = ADDON_TO_CAPABILITIES[addonKey];
    if (!capabilities || !addonData || includedInEveryPlan(addonData)) continue;
    const gated = capabilities.includes("prescribing-erx") && EPCS_IN_ADDON.test(addonData.description ?? "") ? [...capabilities, "epcs"] : capabilities;
    for (const capId of gated) {
      addonMap.set(capId, addonData.price_cents);
    }
  }

  return addonMap;
}

/**
 * Derive capability mappings from V4 tool
 */
function deriveCapabilities(tool: ClinicianToolV4): ProductCapabilityInput[] {
  const caps: ProductCapabilityInput[] = [];
  const seenCaps = new Set<string>();

  // Build map of capabilities that are add-ons
  const addonCapabilities = buildAddonCapabilityMap(tool);

  // Helper to add a capability, checking if it's an add-on
  const addCapability = (
    capId: string,
    defaultStrength: CapabilityStrength,
    provenance: ProductCapabilityInput["provenance"]
  ) => {
    if (seenCaps.has(capId)) return;
    seenCaps.add(capId);

    const isAddon = addonCapabilities.has(capId);
    const addonPrice = addonCapabilities.get(capId);

    caps.push({
      capabilityId: capId as ProductCapabilityInput["capabilityId"],
      strength: isAddon ? "addon" : defaultStrength,
      includedInBase: !isAddon,
      requiresAddon: isAddon,
      addonPriceCents: isAddon ? addonPrice : undefined,
      provenance,
    });
  };

  // Get core capabilities from primary category
  const coreCaps = CATEGORY_CORE_CAPABILITIES[tool.primary_category] ?? [];
  for (const capId of coreCaps) {
    addCapability(capId, "core", "public_source");
  }

  // Get capabilities from secondary categories (with "strong" strength)
  for (const secondaryCat of tool.secondary_categories) {
    const secondaryCaps = CATEGORY_CORE_CAPABILITIES[secondaryCat] ?? [];
    for (const capId of secondaryCaps) {
      addCapability(capId, "strong", "public_source");
    }
  }

  // Map V4 capabilities to Architect
  const architectCaps = mapV4ToArchitectCapabilities(tool.capabilities);
  for (const capId of architectCaps) {
    addCapability(capId, inferStrength(tool, capId), "vendor_provided");
  }

  // Infer from feature flags
  if (tool.feature_flags.has_ai && !seenCaps.has("ai-documentation-scribe")) {
    addCapability("ai-documentation-scribe", "strong", "public_source");
  }

  if (tool.feature_flags.has_telehealth && !seenCaps.has("telehealth")) {
    addCapability(
      "telehealth",
      tool.primary_category === "telehealth-communication" ? "core" : "strong",
      "public_source"
    );
  }

  if (tool.feature_flags.has_patient_portal && !seenCaps.has("patient-portal")) {
    addCapability("patient-portal", "strong", "public_source");
  }

  if (tool.feature_flags.has_e_prescribing && !seenCaps.has("prescribing-erx")) {
    addCapability("prescribing-erx", "strong", "public_source");
  }

  if (tool.feature_flags.has_measurement && !seenCaps.has("assessments-mbc")) {
    addCapability("assessments-mbc", "strong", "public_source");
  }

  // Infer EHR capability from has_ehr flag (for platforms like Blueprint, Alma that include EHR)
  if (tool.feature_flags.has_ehr && !seenCaps.has("ehr-clinical-record")) {
    addCapability(
      "ehr-clinical-record",
      tool.primary_category === "ehr-practice-management" ? "core" : "strong",
      "public_source"
    );
  }

  // Infer clinical documentation from has_ehr (EHRs always have documentation)
  if (tool.feature_flags.has_ehr && !seenCaps.has("clinical-documentation")) {
    addCapability(
      "clinical-documentation",
      tool.primary_category === "ehr-practice-management" ? "core" : "strong",
      "public_source"
    );
  }

  // Infer billing/RCM capability from has_rcm flag
  if (tool.feature_flags.has_rcm && !seenCaps.has("billing-rcm")) {
    addCapability(
      "billing-rcm",
      tool.primary_category === "billing-rcm-insurance" ? "core" : "strong",
      "public_source"
    );
  }

  return caps;
}

/**
 * Infer capability strength from tool context
 */
function inferStrength(
  tool: ClinicianToolV4,
  capabilityId: string
): CapabilityStrength {
  // Check if it's a core capability for the primary category
  const coreCaps = CATEGORY_CORE_CAPABILITIES[tool.primary_category] ?? [];
  if (coreCaps.includes(capabilityId)) {
    return "core";
  }

  // Check secondary categories
  for (const secondaryCat of tool.secondary_categories) {
    const secondaryCore = CATEGORY_CORE_CAPABILITIES[secondaryCat] ?? [];
    if (secondaryCore.includes(capabilityId)) {
      return "strong";
    }
  }

  // If a product explicitly has a V4 capability that maps to this architect capability,
  // it's reasonable to assume at least "strong" strength (not "partial")
  // Partial is reserved for capabilities the product barely touches
  return "strong";
}

/**
 * Derive integrations from V4 tool
 */
function deriveIntegrations(tool: ClinicianToolV4): ProductIntegrationInput[] {
  const integrations: ProductIntegrationInput[] = [];

  for (const v4Int of tool.integrations ?? []) {
    // Only include integrations with slugs (can map to products)
    if (v4Int.slug) {
      integrations.push({
        targetSlug: v4Int.slug,
        type: mapIntegrationType(v4Int.integration_type),
        direction: v4Int.bidirectional ? "bidirectional" : "one-way",
        notes: v4Int.notes,
        provenance: v4Int.verified ? "verified" : "vendor_provided",
      });
    }
  }

  return integrations;
}

/**
 * Map V4 integration type to Architect integration type
 */
function mapIntegrationType(
  v4Type?: string
): ProductIntegration["type"] {
  switch (v4Type) {
    case "native":
      return "native";
    case "api":
    case "hl7":
    case "fhir":
      return "api";
    case "zapier":
    case "partner":
      return "third-party";
    case "file-based":
      return "import-export";
    default:
      return "unknown";
  }
}

/**
 * Derive practice fit evidence from V4 audiences
 */
function deriveFitEvidence(tool: ClinicianToolV4): PracticeFitEvidenceInput {
  const practiceTypes: PracticeType[] = [];
  const idealSizes: PracticeSizeBucket[] = [];
  const clinicalRoles: ClinicalRole[] = [];

  // Map practice settings to types
  for (const setting of tool.audiences.practice_settings) {
    const practiceType = PRACTICE_SETTING_TO_TYPE[setting];
    if (practiceType && !practiceTypes.includes(practiceType)) {
      practiceTypes.push(practiceType);
    }
  }

  // Map organization sizes
  for (const size of tool.audiences.organization_sizes) {
    const buckets = ORG_SIZE_TO_BUCKET[size] ?? [];
    for (const bucket of buckets) {
      if (!idealSizes.includes(bucket)) {
        idealSizes.push(bucket);
      }
    }
  }

  // Map clinician roles
  for (const role of tool.audiences.clinician_roles) {
    const clinicalRole = CLINICIAN_ROLE_TO_CLINICAL[role];
    if (clinicalRole && !clinicalRoles.includes(clinicalRole)) {
      clinicalRoles.push(clinicalRole);
    }
  }

  // Derive notes from best_for
  const notes = tool.best_for?.join(". ") || undefined;

  return {
    practiceTypes,
    idealSizes,
    clinicalRoles,
    notes,
    provenance: "vendor_provided",
  };
}

/**
 * Derive structured pricing from V4 pricing
 */
function derivePricing(tool: ClinicianToolV4): StructuredPricingInput | undefined {
  if (!tool.pricing) return undefined;

  // Helper to convert null to undefined for Zod compatibility
  const orUndefined = <T>(val: T | null | undefined): T | undefined =>
    val === null ? undefined : val;

  const basis = mapPricingBasis(tool.pricing.model);
  let minPriceCents = orUndefined(tool.pricing.starting_price_cents);
  let maxPriceCents: number | undefined;

  // For percentage-based pricing, parse from display text if not in cents field
  if (basis === "percentage-collections" && !minPriceCents) {
    const parsed = parsePercentageFromDisplay(tool.pricing.starting_price_display);
    if (parsed) {
      minPriceCents = parsed.minBasisPoints;
      maxPriceCents = parsed.maxBasisPoints;
    }
  }

  // A subscription's published plans set the top of its price range: plans
  // differ in what they include, and the catalog does not say which plan a
  // given set of work needs. The cost engine prices each plan, so the range
  // and a plan's estimate agree everywhere (derivePlans says which rows count).
  const { plans } = derivePlans(tool);
  if (plans.length > 0 && minPriceCents !== undefined) {
    const top = Math.max(minPriceCents, ...plans.map((p) => (p.pricePerUnitCents ?? p.flatPriceCents) as number));
    if (top > minPriceCents) maxPriceCents = top;
  }

  return {
    productSlug: tool.slug,
    basis,
    minPriceCents,
    maxPriceCents,
    tiers: plans,
    priceDisplayText: orUndefined(tool.pricing.starting_price_display),
    freeTierAvailable: tool.pricing.free_tier ?? false,
    ...freeTierOf(tool),
    freeTrialDays: orUndefined(tool.pricing.free_trial_days),
    requiresQuote: tool.pricing.quote_required ?? false,
    quoteFromProviders: quoteThreshold(tool.pricing.notes),
    notes: orUndefined(tool.pricing.notes),
    provenance: tool.pricing.last_verified ? "verified" : "vendor_provided",
    lastVerified: orUndefined(tool.pricing.last_verified),
  };
}

/** The record's free plan (a $0 tier), with its limits, so a setup can tell whether it carries the work. */
function freeTierOf(tool: ClinicianToolV4): { freeTier?: { name?: string; limits?: PlanLimits } } {
  const free = (tool.pricing?.tiers ?? []).find((t) => t.price_cents === 0);
  if (!free) return {};
  const limits = planLimits(free.limits);
  return { freeTier: { name: free.name, ...(limits ? { limits } : {}) } };
}

/**
 * "Custom pricing for 6+ practitioners": the headcount from which the vendor
 * quotes rather than publishes a price, when the record says so in those
 * words. Narrow on purpose: anything less explicit is left alone.
 */
function quoteThreshold(notes: string | null | undefined): number | undefined {
  const m = notes?.match(/(?:custom|quoted?)\s+pric(?:e|ing)\s+for\s+(\d+)\s*\+\s*(?:practitioners|providers|clinicians)/i);
  return m ? Number(m[1]) : undefined;
}

// ============================================================================
// PLANS
// ============================================================================

/** Bases whose published plans are monthly subscriptions the cost engine prices. */
const PLAN_BASES: ReadonlySet<PricingBasis> = new Set<PricingBasis>([
  "per-provider-month",
  "per-practice-month",
  "flat-monthly",
  "freemium",
]);

/**
 * Whether a plan row is priced in the subscription's own unit, a month. A row
 * quoted per session, claim, encounter or transaction, as a share, or only per
 * year is another unit and is left out. "Billed annually" on a monthly price
 * is still a monthly price.
 */
function isMonthlyPlanPrice(text: string | undefined): boolean {
  if (!text) return true;
  if (/session|encounter|claim|visit|transaction|%/i.test(text)) return false;
  if (/\/\s*mo\b|\bmo\b|month/i.test(text)) return true;
  return !/year|annual|\/\s*yr\b/i.test(text);
}

/** "Plus (Additional Clinician)": what each provider after the first costs on another plan, not a plan. */
function isAdditionalProviderRow(name: string): boolean {
  return /\badditional\b/i.test(name);
}

/** The plan a row belongs to: "Professional (First Practitioner)" and "Professional (Additional)" are both "professional". */
function planFamily(name: string): string {
  return name.replace(/\s*\([^)]*\)\s*$/, "").trim().toLowerCase();
}

/** "$49.90/month base + $20/additional practitioner": the additional-provider price, in cents. */
function inlineAdditionalCents(text: string | undefined): number | undefined {
  const match = text?.match(/\+\s*\$\s*(\d+(?:\.\d{1,2})?)\s*(?:\/|per\s+)\s*(?:each\s+)?additional\b/i);
  return match ? Math.round(parseFloat(match[1]) * 100) : undefined;
}

/**
 * A tier's limits as the cost engine reads them. Excluded capabilities may be
 * written as Architect ids ("appointment-reminders") or V4 slugs
 * ("video-sessions"); both become Architect ids.
 */
function planLimits(limits: TierLimits | undefined): PlanLimits | undefined {
  if (!limits) return undefined;
  const excludes = new Set<CapabilityId>();
  for (const id of limits.excludes ?? []) {
    const own = CapabilityIdZ.safeParse(id);
    if (own.success) excludes.add(own.data);
    else for (const mapped of mapV4ToArchitectCapabilities([id])) excludes.add(mapped);
  }
  const out: PlanLimits = {
    ...(limits.caseload ? { caseload: limits.caseload } : {}),
    ...(limits.scope ? { scope: limits.scope } : {}),
    ...(excludes.size ? { excludes: [...excludes] } : {}),
    ...(limits.max_sessions_per_month ? { maxSessionsPerMonth: limits.max_sessions_per_month } : {}),
    ...(limits.max_notes_per_month ? { maxNotesPerMonth: limits.max_notes_per_month } : {}),
    ...(limits.max_claims_per_month ? { maxClaimsPerMonth: limits.max_claims_per_month } : {}),
    ...(limits.max_active_clients ? { maxActiveClients: limits.max_active_clients } : {}),
    ...(limits.max_practitioners ? { maxPractitioners: limits.max_practitioners } : {}),
    ...(limits.per ? { per: limits.per } : {}),
  };
  return Object.keys(out).length ? out : undefined;
}

export interface DerivedPlans {
  /** The plans the cost engine prices (`pricing.tiers`). */
  plans: PricingTier[];
  /**
   * For each of the record's tiers, in order, the plan that prices it: its
   * own, or for an additional-provider row the plan it belongs to. Null when
   * no plan does (a free, quoted or per-session row).
   */
  tierPlans: (string | null)[];
}

/**
 * The record's published plans as the cost engine reads them. Only for a
 * monthly subscription with a recorded starting price; a free row is the free
 * plan the record already flags, and a row the vendor prices per additional
 * provider becomes that plan's additional-provider price.
 */
export function derivePlans(tool: ClinicianToolV4): DerivedPlans {
  const pricing = tool.pricing;
  const tiers = pricing?.tiers ?? [];
  const tierPlans: (string | null)[] = tiers.map(() => null);
  if (!pricing || pricing.starting_price_cents === undefined || !PLAN_BASES.has(mapPricingBasis(pricing.model))) {
    return { plans: [], tierPlans };
  }
  const perProvider = mapPricingBasis(pricing.model) === "per-provider-month";

  const plans: PricingTier[] = [];
  const additional: { index: number; cents: number; family: string }[] = [];
  tiers.forEach((tier, index) => {
    const cents = tier.price_cents;
    if (cents === undefined || cents <= 0 || !isMonthlyPlanPrice(tier.price)) return;
    if (isAdditionalProviderRow(tier.name)) {
      additional.push({ index, cents, family: planFamily(tier.name) });
      return;
    }
    if (plans.some((p) => p.name === tier.name)) return;
    const extra = inlineAdditionalCents(tier.price);
    const limits = planLimits(tier.limits);
    plans.push({
      name: tier.name,
      ...(perProvider ? { pricePerUnitCents: cents } : { flatPriceCents: cents }),
      ...(extra !== undefined ? { additionalUnitCents: extra } : {}),
      ...(limits ? { limits } : {}),
    });
    tierPlans[index] = tier.name;
  });
  for (const row of additional) {
    const plan = plans.find((p) => p.name !== undefined && planFamily(p.name) === row.family);
    if (!plan?.name) continue;
    if (plan.additionalUnitCents === undefined) plan.additionalUnitCents = row.cents;
    tierPlans[row.index] = plan.name;
  }
  return { plans, tierPlans };
}

/**
 * Parse percentage from display text like "5% of collections" or "3-6% of collections"
 * Returns basis points (5% = 500 basis points)
 */
function parsePercentageFromDisplay(
  display?: string
): { minBasisPoints: number; maxBasisPoints: number } | null {
  if (!display) return null;

  // Match patterns like "5%", "3-6%", "2.75%", "5% of collections"
  const rangeMatch = display.match(/(\d+(?:\.\d+)?)\s*[-–]\s*(\d+(?:\.\d+)?)\s*%/);
  if (rangeMatch) {
    const min = parseFloat(rangeMatch[1]);
    const max = parseFloat(rangeMatch[2]);
    return {
      minBasisPoints: Math.round(min * 100),
      maxBasisPoints: Math.round(max * 100),
    };
  }

  const singleMatch = display.match(/(\d+(?:\.\d+)?)\s*%/);
  if (singleMatch) {
    const pct = parseFloat(singleMatch[1]);
    const basisPoints = Math.round(pct * 100);
    return { minBasisPoints: basisPoints, maxBasisPoints: basisPoints };
  }

  return null;
}

/**
 * Map V4 pricing model to Architect pricing basis
 *
 * V4 models: free, freemium, per-provider-month, per-provider-year,
 *            per-patient, per-encounter, flat-monthly, flat-annual,
 *            enterprise-custom, usage-based, revenue-share
 *
 * Architect basis: free, freemium, per-provider-month, per-provider-year,
 *                  per-practice-month, per-practice-year, per-location-month,
 *                  per-location-year, per-encounter, per-transaction,
 *                  percentage-collections, flat-monthly, flat-annual, custom-quote
 */
function mapPricingBasis(v4Model?: string): PricingBasis {
  switch (v4Model) {
    // Direct mappings (V4 → Architect)
    case "free":
      return "free";
    case "freemium":
      return "freemium";
    case "per-provider-month":
      return "per-provider-month";
    case "per-provider-year":
      return "per-provider-year";
    case "per-encounter":
      return "per-encounter";
    case "flat-monthly":
      return "flat-monthly";
    case "flat-annual":
      return "flat-annual";

    // Semantic mappings
    case "enterprise-custom":
      return "custom-quote";
    case "per-patient":
      return "per-encounter";
    // usage-based → custom-quote: unit types vary (per-transaction, per-minute, per-verification)
    // so we can't reliably calculate estimates without knowing the specific unit
    case "usage-based":
      return "custom-quote";
    case "revenue-share":
      return "percentage-collections";

    // Legacy mappings (for any old data)
    case "subscription":
    case "per-user":
      return "per-provider-month";
    case "per-claim":
    case "per-transaction":
      return "per-encounter";
    case "percentage":
      return "percentage-collections";
    case "flat-rate":
      return "flat-monthly";
    case "custom":
    case "quote":
      return "custom-quote";

    default:
      // Conservative default for unknown models
      return "custom-quote";
  }
}

// ============================================================================
// EXPORTS
// ============================================================================

export {
  PRACTICE_SETTING_TO_TYPE,
  ORG_SIZE_TO_BUCKET,
  CLINICIAN_ROLE_TO_CLINICAL,
  CATEGORY_CORE_CAPABILITIES,
};
