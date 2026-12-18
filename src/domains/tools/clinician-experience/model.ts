/**
 * Clinician tool experience model
 *
 * Turns a V4 clinician tool record into what the interactive profile page
 * shows. Pure, and limited to the record. Compliance and capability claims
 * are vendor-reported unless the record carries provenance; nothing here
 * upgrades a claim. EPCS in particular is always shown as requiring
 * verification, with the same sentence every other surface uses.
 *
 * Prices come from the cost engine, through the same metadata Practice
 * Architect and Explore use (`deriveArchitectMetadata`): the published range
 * is the engine at one provider, and a plan's estimate is the engine at each
 * headcount the page offers. Nothing here multiplies a price.
 */

import type { ClinicianToolV4, PositioningSegment } from "@/lib/schemas/clinician-tool-v4";
import { getOrgSizeLabel, getRoleLabel, getSettingLabel } from "@/lib/schemas/clinician-tool-v4";
import { SEGMENT_LABELS } from "@/lib/tools/alternatives";
import { EPCS_UNVERIFIED_DETAIL, EPCS_UNVERIFIED_HEADLINE } from "@/domains/architect/engines/eligibility-engine";
import { deriveArchitectMetadata, derivePlans } from "@/domains/architect/adapters/v4-product-adapter";
import { calculateProductCost } from "@/domains/architect/engines/cost-engine";
import { fingerprintForProviders } from "@/domains/architect/schemas/fingerprint";
import type { ProductArchitectureMetadata } from "@/domains/architect/schemas/product-metadata";
import { formatCents } from "./format";

export { formatCents };

/** The estimate's provider slider runs from one to this many. */
export const ESTIMATE_MAX_PROVIDERS = 25;

export interface FitSegment {
  id: PositioningSegment;
  label: string;
  note: string;
}

export interface PlanEstimate {
  /** The plan the cost engine prices (for an additional-provider row, the plan it belongs to). */
  plan: string;
  /**
   * The cost engine's monthly cents for 1, 2, … ESTIMATE_MAX_PROVIDERS
   * providers; a single value when the plan's price doesn't depend on
   * headcount.
   */
  byProviders: number[];
  /** How the vendor charges it, for the footnote: "the listed price × providers". */
  how: string;
  /** From this many providers the vendor quotes a custom price, so the estimate stops before it. */
  quoteFrom?: number;
}

export interface PriceOption {
  id: string;
  name: string;
  price: string | null;
  description: string | null;
  /** Null when the engine has no monthly price for the plan (free, quoted, per session). */
  estimate: PlanEstimate | null;
}

/** A product's published price as every clinician surface shows it. */
export interface PriceSummary {
  /** The cost engine at one provider, a month. A null bound is unknown, never zero. */
  range: { minCents: number | null; maxCents: number | null };
  /** The engine's pricing basis ("per-provider-month", "custom-quote", …). */
  basis: string;
  perProvider: boolean;
  /** "$49–$99", "Free–$39", the vendor's words when nothing can be computed, "By quote" or "Not published". */
  headline: string;
  /** "a month, per provider" or "a month" when the headline is the engine's figures; else null. */
  unit: string | null;
}

export interface ComplianceItem {
  id: "hipaa" | "baa" | "soc2" | "hitrust";
  label: string;
  state: "yes" | "no" | "unknown" | "na";
  /** "SOC 2 Type 2" style detail, when known. */
  detail: string | null;
  source: { url: string; date: string | null; status: string | null } | null;
}

export interface CapabilityGroup {
  id: string;
  label: string;
  items: string[];
}

export interface ClinicianToolExperience {
  name: string;
  company: string | null;
  oneLiner: string | null;
  categoryLabel: string | null;
  facts: string[];
  glance: { id: string; label: string; value: string; href: string; tone: "neutral" | "caution" }[];
  fit: FitSegment[];
  bestFor: string[];
  notFor: string[];
  audience: { roles: string[]; settings: string[]; sizes: string[] };
  pricing: PriceSummary & {
    /** The record's own price text, for the vendor's wording. */
    display: string | null;
    model: string | null;
    options: PriceOption[];
    addOns: { id: string; label: string; price: string | null; description: string | null }[];
    fees: { label: string; value: string }[];
    freeTier: boolean;
    trialDays: number;
    quoteRequired: boolean;
    notes: string | null;
    lastVerified: string | null;
    url: string | null;
  };
  capabilities: CapabilityGroup[];
  compliance: ComplianceItem[];
  epcs: { claimed: boolean; headline: string; detail: string } | null;
  integrations: { name: string; type: string | null; verified: boolean; notes: string | null }[];
}

// ---------------------------------------------------------------------------

const MODEL_LABELS: Record<string, string> = {
  free: "Free",
  freemium: "Free plan + paid tiers",
  "per-provider-month": "Per provider, monthly",
  "per-provider-year": "Per provider, yearly",
  "per-patient": "Per patient",
  "per-encounter": "Per session",
  "flat-monthly": "Flat monthly",
  "flat-annual": "Flat yearly",
  "enterprise-custom": "Quote",
  "usage-based": "Pay as you go",
  "revenue-share": "Share of revenue",
};

const CAPABILITY_LABELS: Record<string, string> = {
  "clinical-notes": "Clinical notes",
  "treatment-planning": "Treatment plans",
  "document-management": "Documents",
  "lab-integration": "Lab results",
  "appointment-scheduling": "Scheduling",
  "patient-portal": "Client portal",
  "secure-messaging": "Secure messaging",
  "calendar-sync": "Calendar sync",
  "waiting-room": "Virtual waiting room",
  "mobile-app": "Mobile app",
  "claims-submission": "Insurance claims",
  "eligibility-verification": "Eligibility checks",
  "prior-authorization": "Prior authorization",
  "payment-processing": "Card payments",
  "denial-management": "Denial follow-up",
  "coding-assistance": "Coding help",
  "patient-financing": "Payment plans",
  "billing-rcm": "Billing / revenue cycle",
  coding: "Coding",
  accounting: "Bookkeeping",
  "payroll-compensation": "Payroll",
  "video-sessions": "Video sessions",
  "async-video": "Async video",
  telehealth: "Telehealth",
  "ambient-listening": "Ambient listening",
  "note-generation": "AI note drafting",
  "clinical-summarization": "Session summaries",
  "voice-transcription": "Dictation",
  "ai-suggestions": "AI suggestions",
  "outcome-tracking": "Outcome tracking",
  "phq9-gad7": "PHQ-9 / GAD-7",
  "custom-assessments": "Custom assessments",
  "progress-monitoring": "Progress monitoring",
  "reporting-dashboards": "Reports",
  "analytics-bi": "Analytics",
  "e-prescribing": "E-prescribing",
  "epcs-controlled": "Controlled-substance e-prescribing (EPCS)",
  "pdmp-integration": "PDMP checks",
  "drug-interaction-check": "Interaction checks",
  "medication-history": "Medication history",
  "ehr-integration": "EHR integration",
  "api-access": "API",
  "hl7-fhir": "HL7 / FHIR",
  "zapier-integration": "Zapier",
  "hipaa-compliant": "HIPAA support (vendor-stated)",
  "baa-available": "BAA offered (vendor-stated)",
  "audit-logging": "Audit log",
  "consent-management": "Consent forms",
  "sso-authentication": "Single sign-on",
  "compliance-security": "Security tools",
  "patient-acquisition": "Client acquisition",
  "reputation-reviews": "Reviews",
  "referral-management": "Referrals",
  "crm-lead-management": "Lead management",
  "clinical-supervision": "Supervision",
  "quality-assurance": "Quality assurance",
  "workforce-management": "Staff management",
};

const CAPABILITY_GROUPS: { id: string; label: string; members: string[] }[] = [
  { id: "clinical", label: "Clinical work", members: ["clinical-notes", "treatment-planning", "document-management", "lab-integration", "clinical-supervision", "quality-assurance"] },
  { id: "clients", label: "Clients & scheduling", members: ["appointment-scheduling", "patient-portal", "secure-messaging", "calendar-sync", "waiting-room", "mobile-app", "consent-management"] },
  { id: "billing", label: "Billing & money", members: ["claims-submission", "eligibility-verification", "prior-authorization", "payment-processing", "denial-management", "coding-assistance", "patient-financing", "billing-rcm", "coding", "accounting", "payroll-compensation"] },
  { id: "telehealth", label: "Telehealth", members: ["video-sessions", "async-video", "telehealth"] },
  { id: "ai", label: "AI documentation", members: ["ambient-listening", "note-generation", "clinical-summarization", "voice-transcription", "ai-suggestions"] },
  { id: "measurement", label: "Measurement", members: ["outcome-tracking", "phq9-gad7", "custom-assessments", "progress-monitoring", "reporting-dashboards", "analytics-bi"] },
  { id: "prescribing", label: "Prescribing", members: ["e-prescribing", "epcs-controlled", "pdmp-integration", "drug-interaction-check", "medication-history"] },
  { id: "connect", label: "Connections", members: ["ehr-integration", "api-access", "hl7-fhir", "zapier-integration"] },
  { id: "security", label: "Security", members: ["hipaa-compliant", "baa-available", "audit-logging", "sso-authentication", "compliance-security"] },
  { id: "growth", label: "Growing the practice", members: ["patient-acquisition", "reputation-reviews", "referral-management", "crm-lead-management", "workforce-management"] },
];

const ADD_ON_LABELS: Record<string, string> = {
  e_prescribing: "E-prescribing",
  eprescribe: "E-prescribing",
  epcs_controlled: "E-prescribing of controlled substances (EPCS)",
  therapyfuel_ai: "TherapyFuel AI notes",
  ai_session_assistant: "AI session assistant",
  telehealth_addon: "Telehealth",
  premium_telehealth: "Premium telehealth",
  group_telehealth: "Group telehealth",
  insurance_billing: "Insurance billing",
  mips_reporting: "MIPS reporting",
  care_aide_ai: "AI notes",
  wiley_treatment_planners: "Wiley treatment planners",
  ai_scribe: "AI notes",
  ai_notes: "AI notes",
  ai_assist: "AI assist",
  telehealth: "Telehealth",
};

const FEE_LABELS: Record<string, string> = {
  payment_processing: "Card payments",
  sms_overage: "Text messages beyond the plan",
  sms_reminders: "Text-message reminders",
  appointment_reminders_sms: "Text-message reminders",
  form_conversion: "Converting your forms",
  era_processing: "Electronic remittance (ERA)",
  ama_cpt_license: "AMA CPT license",
  eligibility_check: "Eligibility checks",
  claims_submission: "Insurance claims",
  credit_card: "Card payments",
  electronic_claims: "Insurance claims",
  paper_claims: "Paper claims",
  eligibility_checks: "Eligibility checks",
  appointment_reminders: "Reminders",
  client_portal: "Client portal",
  document_storage: "Storage",
  monthly_fee: "Monthly fee",
  setup_fee: "Setup",
  cancellation_fee: "Cancellation",
};

/** Acronyms and coined words records spell in lower case, as people write them. */
const WORDS: Record<string, string> = {
  sms: "text-message",
  ai: "AI",
  epcs: "EPCS",
  era: "ERA",
  ama: "AMA",
  cpt: "CPT",
  mips: "MIPS",
  eprescribe: "e-prescribing",
  eprescribing: "e-prescribing",
  therapyfuel: "TherapyFuel",
};

function plain(key: string): string {
  const words = key
    .replace(/[_-]+/g, " ")
    .trim()
    .split(/\s+/)
    .map((w) => WORDS[w.toLowerCase()] ?? w)
    .join(" ");
  return words.charAt(0).toUpperCase() + words.slice(1);
}

function complianceState(value: unknown): ComplianceItem["state"] {
  if (value === true || value === "yes") return "yes";
  if (value === false || value === "no") return "no";
  if (value === "not_applicable") return "na";
  return "unknown";
}

function provenance(value: unknown): ComplianceItem["source"] {
  if (!value || typeof value !== "object") return null;
  const p = value as { source_url?: string; verified_date?: string; status?: string };
  return p.source_url ? { url: p.source_url, date: p.verified_date ?? null, status: p.status ?? null } : null;
}

const STATUS_WORDS: Record<string, string> = {
  verified: "Verified",
  vendor_provided: "Vendor states",
  public_source: "Public source",
  unverified: "Unverified",
};
export function provenanceLabel(status: string | null): string {
  return (status && STATUS_WORDS[status]) || "Source";
}

// ---------------------------------------------------------------------------

const PER_PROVIDER_BASES = new Set(["per-provider-month", "per-provider-year"]);

/**
 * The published price, from the cost engine at one provider: the same figure
 * Practice Architect and Explore show for one clinician. When the engine has
 * no figure, the vendor's own words, then "By quote" if the record says so,
 * else "Not published". Never $0 for a missing price.
 */
export function priceSummaryFor(
  tool: ClinicianToolV4,
  metadata: ProductArchitectureMetadata = deriveArchitectMetadata(tool)
): PriceSummary {
  const cost = calculateProductCost(tool.slug, metadata, fingerprintForProviders(1));
  const range = { minCents: cost.minMonthlyCents, maxCents: cost.maxMonthlyCents };
  const perProvider = PER_PROVIDER_BASES.has(cost.basis);
  const top = cost.maxMonthlyCents ?? cost.minMonthlyCents;
  const record = tool.pricing;

  if (cost.minMonthlyCents !== null && top !== null && top > 0) {
    const lo = cost.minMonthlyCents;
    const headline = lo === 0 ? `Free–${formatCents(top)}` : lo === top ? formatCents(lo) : `${formatCents(lo)}–${formatCents(top)}`;
    return { range, basis: cost.basis, perProvider, headline, unit: perProvider ? "a month, per provider" : "a month" };
  }
  // A known free price: the vendor's words ("Free for therapists"), else "Free".
  if (cost.minMonthlyCents === 0) {
    return { range, basis: cost.basis, perProvider, headline: record?.starting_price_display ?? "Free", unit: null };
  }
  const words = cost.priceDisplayText ?? record?.starting_price_display;
  return {
    range,
    basis: cost.basis,
    perProvider,
    headline: words ?? (record?.quote_required ? "By quote" : "Not published"),
    unit: null,
  };
}

/**
 * The starting monthly price, for structured data: the engine's figure at one
 * provider. Null when there is no paid figure (free, quoted, unpublished).
 */
export function startingMonthlyCents(summary: PriceSummary): number | null {
  return summary.unit && summary.range.minCents !== null && summary.range.minCents > 0 ? summary.range.minCents : null;
}

/** One sentence for a page description: "Pricing from $49 a month per provider." Null when no price is published. */
export function priceSentence(summary: PriceSummary): string | null {
  const per = summary.perProvider ? " a month per provider" : " a month";
  if (summary.unit) {
    const { minCents, maxCents } = summary.range;
    if (minCents !== null && minCents > 0) return `Pricing from ${formatCents(minCents)}${per}.`;
    if (maxCents !== null) return `Free plan; paid plans up to ${formatCents(maxCents)}${per}.`;
  }
  if (summary.headline === "Not published") return null;
  if (summary.headline === "By quote") return "Pricing by quote.";
  return `Pricing: ${summary.headline.replace(/\.$/, "")}.`;
}

/** How the vendor charges a plan, from the engine's plan record, for the estimate's footnote. */
function howCharged(metadata: ProductArchitectureMetadata, planName: string): string {
  const plan = metadata.pricing?.tiers?.find((t) => t.name === planName);
  if (plan?.additionalUnitCents !== undefined) {
    const first = plan.pricePerUnitCents ?? plan.flatPriceCents;
    return `${first !== undefined ? formatCents(first) : "the listed price"} for the first provider and ${formatCents(plan.additionalUnitCents)} for each additional one`;
  }
  return plan?.pricePerUnitCents !== undefined ? "the listed price × providers" : "the listed price";
}

/** A plan's estimate at every headcount the page offers, from the cost engine. Null when the engine can't price it. */
function planEstimate(slug: string, metadata: ProductArchitectureMetadata, plan: string): PlanEstimate | null {
  const byProviders: number[] = [];
  let quoteFrom: number | undefined;
  for (let providers = 1; providers <= ESTIMATE_MAX_PROVIDERS; providers++) {
    const result = calculateProductCost(slug, metadata, fingerprintForProviders(providers), { plan });
    // From the vendor's quote headcount on, there is no published price to show: the estimate stops there.
    if (result.requiresQuote && providers > 1) {
      quoteFrom = providers;
      break;
    }
    if (result.minMonthlyCents === null) return null;
    byProviders.push(result.minMonthlyCents);
  }
  const scales = byProviders.some((cents) => cents !== byProviders[0]);
  return { plan, byProviders: scales ? byProviders : byProviders.slice(0, 1), how: howCharged(metadata, plan), ...(quoteFrom ? { quoteFrom } : {}) };
}

export function buildClinicianToolExperience(
  tool: ClinicianToolV4,
  categoryLabel: string | null = null
): ClinicianToolExperience {
  const p = tool.pricing;
  const c = tool.compliance;
  const metadata = deriveArchitectMetadata(tool);
  const price = priceSummaryFor(tool, metadata);
  const { tierPlans } = derivePlans(tool);

  const options: PriceOption[] = (p?.tiers ?? []).map((tier, i) => {
    const plan = tierPlans[i];
    return {
      id: `tier-${i}`,
      name: tier.name,
      price: tier.price ?? null,
      description: tier.description ?? null,
      estimate: plan ? planEstimate(tool.slug, metadata, plan) : null,
    };
  });

  const epcsClaimed = tool.capabilities.includes("epcs-controlled");
  const capabilities = CAPABILITY_GROUPS.map((g) => ({
    id: g.id,
    label: g.label,
    items: g.members.filter((m) => tool.capabilities.includes(m as never)).map((m) => CAPABILITY_LABELS[m] ?? plain(m)),
  })).filter((g) => g.items.length > 0);
  const grouped = new Set(CAPABILITY_GROUPS.flatMap((g) => g.members));
  const others = tool.capabilities.filter((cap) => !grouped.has(cap)).map((cap) => CAPABILITY_LABELS[cap] ?? plain(cap));
  if (others.length > 0) capabilities.push({ id: "other", label: "Other", items: others });

  const compliance: ComplianceItem[] = [
    { id: "hipaa", label: "HIPAA support", state: complianceState(c?.hipaa_support), detail: null, source: provenance(c?.hipaa_provenance) },
    { id: "baa", label: "Signs a BAA", state: complianceState(c?.baa_available), detail: null, source: provenance(c?.baa_provenance) },
    {
      id: "soc2",
      label: "SOC 2",
      state: complianceState(c?.soc2),
      detail: c?.soc2_type === "type2" ? "Type 2" : c?.soc2_type === "type1" ? "Type 1" : null,
      source: provenance(c?.soc2_provenance),
    },
    { id: "hitrust", label: "HITRUST", state: complianceState(c?.hitrust), detail: null, source: provenance(c?.hitrust_provenance) },
  ];

  const segments = tool.positioning?.segments ?? [];
  const fit = segments
    .map((id) => ({ id, label: SEGMENT_LABELS[id]?.label ?? plain(id), note: tool.positioning?.notes?.[id] ?? "" }))
    .filter((s) => s.note);

  const facts = [
    // Some records already say "From $39/month"; don't print "From From".
    p?.starting_price_display ? `From ${p.starting_price_display.replace(/^from\s+/i, "")}` : p?.quote_required ? "Pricing by quote" : null,
    p?.model ? MODEL_LABELS[p.model] ?? plain(p.model) : null,
    (p?.free_trial_days ?? 0) > 0 ? `${p!.free_trial_days}-day trial` : p?.free_tier ? "Free plan" : null,
    // Headline claims carry their status: unsourced BAA claims say so.
    c?.baa_available === "yes" ? (provenance(c?.baa_provenance) ? "Signs a BAA" : "Signs a BAA (vendor-stated)") : c?.baa_available === "no" ? "No BAA" : null,
    epcsClaimed ? EPCS_UNVERIFIED_HEADLINE : null,
  ].filter((f): f is string => Boolean(f));

  const firstFit = fit[0];
  const glance: ClinicianToolExperience["glance"] = [];
  if (firstFit) glance.push({ id: "fit", label: firstFit.label, value: firstFit.note, href: "#fit", tone: "neutral" });
  if (p?.starting_price_display || p?.quote_required || price.unit) {
    glance.push({
      id: "price",
      label: "What it costs",
      value: [price.unit ? `${price.headline} ${price.unit}` : price.headline, (p?.free_trial_days ?? 0) > 0 ? `${p!.free_trial_days}-day trial` : null].filter(Boolean).join(" · "),
      href: "#pricing",
      tone: "neutral",
    });
  }
  if (tool.not_for?.[0]) {
    glance.push({ id: "not", label: "Probably not for", value: tool.not_for[0], href: "#fit", tone: "caution" });
  }

  return {
    name: tool.name,
    company: tool.company_name ?? null,
    oneLiner: tool.one_liner ?? tool.short_description ?? null,
    categoryLabel,
    facts,
    glance,
    fit,
    bestFor: tool.best_for ?? [],
    notFor: tool.not_for ?? [],
    audience: {
      roles: (tool.audiences?.clinician_roles ?? []).map(getRoleLabel),
      settings: (tool.audiences?.practice_settings ?? []).map(getSettingLabel),
      sizes: (tool.audiences?.organization_sizes ?? []).map(getOrgSizeLabel),
    },
    pricing: {
      ...price,
      display: p?.starting_price_display ?? null,
      model: p?.model ? MODEL_LABELS[p.model] ?? plain(p.model) : null,
      options,
      addOns: Object.entries(p?.add_ons ?? {}).map(([id, a]) => ({
        id,
        label: ADD_ON_LABELS[id] ?? plain(id),
        price: a.price_display ?? null,
        description: a.description ?? null,
      })),
      fees: Object.entries(p?.transaction_fees ?? {})
        .filter((entry): entry is [string, string] => typeof entry[1] === "string" && entry[1].trim().length > 0)
        .map(([key, value]) => ({ label: FEE_LABELS[key] ?? plain(key), value })),
      freeTier: Boolean(p?.free_tier),
      trialDays: p?.free_trial_days ?? 0,
      quoteRequired: Boolean(p?.quote_required),
      notes: p?.notes ?? null,
      lastVerified: p?.last_verified ?? null,
      url: tool.pricing_url ?? null,
    },
    capabilities,
    compliance,
    epcs: epcsClaimed ? { claimed: true, headline: EPCS_UNVERIFIED_HEADLINE, detail: EPCS_UNVERIFIED_DETAIL } : null,
    integrations: (tool.integrations ?? []).map((i) => ({
      name: i.name,
      type: i.integration_type ?? null,
      verified: Boolean(i.verified),
      notes: i.notes ?? null,
    })),
  };
}

