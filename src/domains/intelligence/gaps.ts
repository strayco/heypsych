/**
 * Knowledge gaps — what limits native intelligence, ranked for research.
 *
 * Native and pure. Runs the existing optimizer on a fixed set of fictional
 * practice shapes, so it needs no customer data, then lists the missing or
 * stale facts that most affect the decisions those practices would make.
 *
 * Priority is a weighted sum of explicit factors, each reported with its
 * value and contribution, so a reviewer can see why a gap ranks where it
 * does. Weights are a documented heuristic (FOUNDRY.md), not a model.
 */

import { profileToFingerprint } from "@/domains/architect/adapters/profile-to-fingerprint";
import { optimizeArchitecture } from "@/domains/architect/engines/architecture-optimizer";
import { calculateProductCost } from "@/domains/architect/engines/cost-engine";
import { fingerprintForProviders } from "@/domains/architect/schemas/fingerprint";
import { createProject, type PracticeProfile, type PracticeProject } from "@/domains/architect/schemas/practice-project";
import type { ProductArchitectureMetadata } from "@/domains/architect/schemas/product-metadata";
import { freshnessStateForClaim } from "@/lib/tools/evidence-freshness";
import type { IntelligenceDomain } from "./asset";

export const GAPS_VERSION = "1.0.0";

export { GAP_ID_PATTERN, isGapId } from "./ids";

export type GapKind =
  | "pricing-unknown"
  | "pricing-quote-only"
  | "pricing-stale"
  | "setup-fee-unknown"
  | "integration-unknown"
  | "capability-unreviewed"
  | "conflicting-record";

export interface GapProduct {
  slug: string;
  name: string;
  /** V4 primary category, used to decide which pairs exchange data. */
  category: string;
  metadata: ProductArchitectureMetadata;
  pricingUrl?: string;
  websiteUrl?: string;
  /** YYYY-MM-DD of HeyPsych's last price check, if any. */
  priceVerifiedOn?: string;
}

export interface RepresentativePractice {
  id: string;
  label: string;
  project: PracticeProject;
}

export interface PriorityFactor {
  factor: "decision-impact" | "affected-capabilities" | "financial" | "freshness" | "source-availability" | "risk" | "encounters";
  /** 0–1. */
  value: number;
  weight: number;
  contribution: number;
  detail: string;
}

export interface KnowledgeGap {
  id: string;
  kind: GapKind;
  domain: IntelligenceDomain;
  /** Product slugs involved (two for an integration pair). */
  entities: string[];
  /** V4 attribute a candidate would update. */
  attribute: string;
  title: string;
  detail: string;
  /** 0–100. */
  priority: number;
  factors: PriorityFactor[];
  /** A public source exists to research it. */
  researchable: boolean;
  sources: { pricingUrl?: string; websiteUrl?: string };
}

export interface GapRun {
  version: string;
  gaps: KnowledgeGap[];
  frontierAppearances: Record<string, number>;
  timings: { practice: string; ms: number; candidates: number; frontier: number; truncated: boolean }[];
}

const WEIGHTS: Record<PriorityFactor["factor"], number> = {
  "decision-impact": 30,
  "affected-capabilities": 20,
  financial: 20,
  freshness: 10,
  "source-availability": 10,
  risk: 5,
  encounters: 5,
};

function practice(id: string, label: string, profile: Partial<PracticeProfile>): RepresentativePractice {
  const base = createProject({ id, now: "2026-01-01T00:00:00.000Z" });
  return { id, label, project: { ...base, onboardingComplete: true, profile: { ...base.profile, ...profile } } };
}

/** Fictional practice shapes. No customer data. */
export const REPRESENTATIVE_PRACTICES: RepresentativePractice[] = [
  practice("solo-therapist", "Solo therapist, hybrid, private pay and insurance", { roles: ["therapist"], stage: "new", size: "solo", providerCount: 1, states: ["CA"], delivery: "hybrid", payment: "both", services: ["psychotherapy"] }),
  practice("solo-prescriber", "Solo psychiatrist, telehealth, private pay", { roles: ["psychiatrist"], stage: "new", size: "solo", providerCount: 1, states: ["NY"], delivery: "telehealth", payment: "cash", services: ["medication-management"], prescribing: "controlled" }),
  practice("small-group", "Group of 3 therapists, insurance", { roles: ["therapist", "social-worker"], stage: "established", size: "2-5", providerCount: 3, states: ["TX"], delivery: "in-person", payment: "insurance", services: ["psychotherapy", "couples-family-therapy"] }),
  practice("mid-group", "Group of 12 with prescribers", { roles: ["therapist", "psychiatric-np", "administrator"], stage: "expanding", size: "11-25", providerCount: 12, states: ["IL", "WI"], delivery: "hybrid", payment: "both", services: ["psychotherapy", "medication-management", "group-therapy"], prescribing: "non-controlled" }),
  practice("telehealth-only", "Solo counselor, telehealth only, private pay", { roles: ["counselor"], stage: "new", size: "solo", providerCount: 1, states: ["FL"], delivery: "telehealth", payment: "cash", services: ["psychotherapy"] }),
];

function factor(f: PriorityFactor["factor"], value: number, detail: string): PriorityFactor {
  const v = Math.max(0, Math.min(1, value));
  return { factor: f, value: v, weight: WEIGHTS[f], contribution: Math.round(v * WEIGHTS[f] * 10) / 10, detail };
}

function daysSince(date: string | undefined, now: number): number | null {
  if (!date) return null;
  const t = Date.parse(`${date}T00:00:00Z`);
  return Number.isNaN(t) ? null : Math.floor((now - t) / 86_400_000);
}

/**
 * Pairs whose integration matters: the record system and a tool that must
 * exchange client or billing data with it. A directory listing and a
 * bookkeeping service, for example, never need to integrate.
 */
const RECORD_SYSTEM = "ehr-practice-management";
const EXCHANGES_WITH_RECORD = new Set(["ai-scribe-documentation", "billing-rcm-insurance", "telehealth-communication", "measurement-outcomes-dtx"]);

export function integrationMatters(a: GapProduct, b: GapProduct): boolean {
  return (
    (a.category === RECORD_SYSTEM && EXCHANGES_WITH_RECORD.has(b.category)) ||
    (b.category === RECORD_SYSTEM && EXCHANGES_WITH_RECORD.has(a.category))
  );
}

function normalizeName(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]/g, "");
}

export function detectKnowledgeGaps(input: {
  products: GapProduct[];
  practices?: RepresentativePractice[];
  now: number;
  /** Encounter counts per gap id (aggregate, anonymous), if collected. */
  encounters?: Record<string, number>;
}): GapRun {
  const practices = input.practices ?? REPRESENTATIVE_PRACTICES;
  const { products, now } = input;
  const optimizerProducts = products.map((p) => ({ metadata: p.metadata, name: p.name }));
  const bySlug = new Map(products.map((p) => [p.slug, p]));

  // 1. Decision impact: how often each product (and each pair) sits on a
  //    frontier across the representative practices.
  const appearances: Record<string, number> = {};
  const pairCount = new Map<string, number>();
  const timings: GapRun["timings"] = [];
  for (const rp of practices) {
    const t0 = performance.now();
    const result = optimizeArchitecture({ project: rp.project, fingerprint: profileToFingerprint(rp.project.profile), products: optimizerProducts });
    timings.push({
      practice: rp.id,
      ms: Math.round((performance.now() - t0) * 10) / 10,
      candidates: result.candidates.length,
      frontier: result.frontier.length,
      truncated: result.truncated,
    });
    for (const c of result.frontier) {
      for (const p of c.products) appearances[p.slug] = (appearances[p.slug] ?? 0) + 1;
      for (const l of c.integrations.links) {
        if (l.recorded) continue;
        const key = `${l.a}+${l.b}`;
        pairCount.set(key, (pairCount.get(key) ?? 0) + 1);
      }
    }
  }
  const maxAppear = Math.max(1, ...Object.values(appearances));
  const maxCaps = Math.max(1, ...products.map((p) => p.metadata.capabilities.length));
  const maxPair = Math.max(1, ...pairCount.values());
  const encounters = input.encounters ?? {};
  const maxEnc = Math.max(0, ...Object.values(encounters));
  const encFactor = (id: string) => {
    const n = encounters[id] ?? 0;
    return factor("encounters", maxEnc > 0 ? Math.log10(1 + n) / Math.log10(1 + maxEnc) : 0, n > 0 ? `${n} anonymous encounters` : "No encounters recorded");
  };
  const sourceFactor = (p: GapProduct) =>
    factor(
      "source-availability",
      p.pricingUrl ? 1 : p.websiteUrl ? 0.5 : 0.1,
      p.pricingUrl ? "Vendor pricing page on record" : p.websiteUrl ? "Vendor site only" : "No public source on record"
    );
  const impactFactor = (slug: string) =>
    factor("decision-impact", (appearances[slug] ?? 0) / maxAppear, `On ${appearances[slug] ?? 0} frontier setups across ${practices.length} practice shapes`);
  const capsFactor = (p: GapProduct) =>
    factor("affected-capabilities", p.metadata.capabilities.length / maxCaps, `Covers ${p.metadata.capabilities.length} capabilities`);

  const gaps: KnowledgeGap[] = [];
  const push = (g: Omit<KnowledgeGap, "priority">) => {
    const priority = Math.round(g.factors.reduce((t, f) => t + f.contribution, 0));
    gaps.push({ ...g, priority });
  };

  for (const p of products) {
    const pricing = p.metadata.pricing;
    const freeBasis = pricing?.basis === "free" || pricing?.basis === "freemium";
    const verifiedDays = daysSince(p.priceVerifiedOn, now);
    const broad = p.metadata.capabilities.length >= 8;

    // Price unknown or only by quote.
    if (!pricing || (pricing.minPriceCents === undefined && !freeBasis && !pricing.requiresQuote)) {
      const id = `pricing-unknown:${p.slug}`;
      push({
        id,
        kind: "pricing-unknown",
        domain: "pricing",
        entities: [p.slug],
        attribute: "pricing.starting_price_cents",
        title: `${p.name}: no published price on record`,
        detail: "Its cost is left out of every setup total, and setups that include it cannot be ranked on cost.",
        factors: [impactFactor(p.slug), capsFactor(p), factor("financial", broad ? 1 : 0.6, broad ? "Primary system: likely a large share of software cost" : "Unknown share of software cost"), factor("freshness", 1, "Never priced"), sourceFactor(p), factor("risk", 0.4, "Nonclinical fact"), encFactor(id)],
        researchable: Boolean(p.pricingUrl || p.websiteUrl),
        sources: { pricingUrl: p.pricingUrl, websiteUrl: p.websiteUrl },
      });
    } else if (pricing.requiresQuote) {
      const id = `pricing-quote-only:${p.slug}`;
      push({
        id,
        kind: "pricing-quote-only",
        domain: "pricing",
        entities: [p.slug],
        attribute: "pricing.starting_price_cents",
        title: `${p.name}: price by quote only`,
        detail: "Check whether the vendor now publishes a starting price.",
        factors: [impactFactor(p.slug), capsFactor(p), factor("financial", 0.5, "Unknown until quoted"), factor("freshness", verifiedDays === null ? 1 : Math.min(1, verifiedDays / 365), verifiedDays === null ? "Never checked" : `Checked ${verifiedDays} days ago`), factor("source-availability", p.pricingUrl ? 0.5 : 0.1, "Quote pricing is rarely public"), factor("risk", 0.4, "Nonclinical fact"), encFactor(id)],
        researchable: Boolean(p.pricingUrl),
        sources: { pricingUrl: p.pricingUrl, websiteUrl: p.websiteUrl },
      });
    }

    // Stale or never-verified price (only when a price is recorded).
    if (pricing && pricing.minPriceCents !== undefined && !pricing.requiresQuote) {
      const state = freshnessStateForClaim(p.priceVerifiedOn, "pricing", now);
      if (state !== "current") {
        const id = `pricing-stale:${p.slug}`;
        // The cost engine at three clinicians, as Practice Architect would price it.
        const monthly3 = calculateProductCost(p.slug, p.metadata, fingerprintForProviders(3)).minMonthlyCents;
        push({
          id,
          kind: "pricing-stale",
          domain: "pricing",
          entities: [p.slug],
          attribute: "pricing.starting_price_cents",
          title: `${p.name}: price ${state === "never_reviewed" ? "never checked by HeyPsych" : `last checked ${p.priceVerifiedOn}`}`,
          detail: "Shown to clinicians with a 'not yet checked' or stale label until re-verified.",
          factors: [
            impactFactor(p.slug),
            capsFactor(p),
            monthly3 === null
              ? factor("financial", 0.5, "Monthly cost depends on usage")
              : factor("financial", Math.min(1, monthly3 / 30_000), `Listed ≈ $${Math.round(monthly3 / 100)}/month at 3 clinicians`),
            factor("freshness", verifiedDays === null ? 1 : Math.min(1, verifiedDays / 365), verifiedDays === null ? "Never checked" : `Checked ${verifiedDays} days ago (target 90)`),
            sourceFactor(p),
            factor("risk", 0.3, "Nonclinical fact"),
            encFactor(id),
          ],
          researchable: Boolean(p.pricingUrl || p.websiteUrl),
          sources: { pricingUrl: p.pricingUrl, websiteUrl: p.websiteUrl },
        });
      }
    }

    // Setup fee unknown: low priority, and V4 has no field for it yet.
    if (pricing && pricing.implementationFeeCents === undefined && broad && (appearances[p.slug] ?? 0) > 0) {
      const id = `setup-fee-unknown:${p.slug}`;
      push({
        id,
        kind: "setup-fee-unknown",
        domain: "setup-fee",
        entities: [p.slug],
        attribute: "pricing.setup_fee_cents",
        title: `${p.name}: setup or onboarding fee unknown`,
        detail: "Startup capital cannot include software setup costs. The V4 schema has no setup-fee field yet, so a candidate can be researched but not published.",
        factors: [impactFactor(p.slug), capsFactor(p), factor("financial", 0.3, "One-time cost"), factor("freshness", 1, "Never recorded"), sourceFactor(p), factor("risk", 0.2, "Nonclinical fact"), encFactor(id)].map((f) => ({ ...f, contribution: Math.round(f.contribution * 0.5 * 10) / 10 })),
        researchable: Boolean(p.pricingUrl),
        sources: { pricingUrl: p.pricingUrl, websiteUrl: p.websiteUrl },
      });
    }

    // Capability map unreviewed for products that are actually recommended.
    if (p.metadata.capabilityMapStatus !== "reviewed-complete" && (appearances[p.slug] ?? 0) > 0) {
      const id = `capability-unreviewed:${p.slug}`;
      push({
        id,
        kind: "capability-unreviewed",
        domain: "capability",
        entities: [p.slug],
        attribute: "capabilities",
        title: `${p.name}: feature coverage not fully reviewed`,
        detail: "Coverage comes from category inference and vendor claims; recommendations say so and ask for a demo.",
        factors: [impactFactor(p.slug), capsFactor(p), factor("financial", 0.3, "Affects fit, not price"), factor("freshness", p.metadata.capabilityMapLastReviewed ? 0.5 : 1, p.metadata.capabilityMapLastReviewed ? `Partly reviewed ${p.metadata.capabilityMapLastReviewed}` : "Never reviewed"), sourceFactor(p), factor("risk", 0.6, "Wrong coverage misleads the setup choice"), encFactor(id)],
        researchable: Boolean(p.websiteUrl),
        sources: { pricingUrl: p.pricingUrl, websiteUrl: p.websiteUrl },
      });
    }
  }

  // Unknown integrations between products that appear together on frontiers.
  for (const [pair, count] of pairCount) {
    const [a, b] = pair.split("+");
    const pa = bySlug.get(a);
    const pb = bySlug.get(b);
    if (!pa || !pb || !integrationMatters(pa, pb)) continue;
    const id = `integration-unknown:${pair}`;
    push({
      id,
      kind: "integration-unknown",
      domain: "integration",
      entities: [a, b],
      attribute: "integrations",
      title: `${pa.name} ↔ ${pb.name}: no integration on record`,
      detail: "Shown to clinicians as unknown (not unsupported) in every setup that uses both.",
      factors: [
        factor("decision-impact", count / maxPair, `Together on ${count} frontier setups`),
        factor("affected-capabilities", 0.6, "Client or billing data must move between the record system and this tool"),
        factor("financial", 0.4, "Manual work or a connector if missing"),
        factor("freshness", 1, "Never recorded"),
        factor("source-availability", pa.websiteUrl || pb.websiteUrl ? 0.6 : 0.1, "Vendor integration pages"),
        factor("risk", 0.5, "Assuming an integration that does not exist is costly"),
        encFactor(id),
      ],
      researchable: Boolean(pa.websiteUrl || pb.websiteUrl),
      sources: { websiteUrl: pa.websiteUrl ?? pb.websiteUrl },
    });
  }

  // Conflicting records: two catalog products with the same name.
  const byName = new Map<string, GapProduct[]>();
  for (const p of products) byName.set(normalizeName(p.name), [...(byName.get(normalizeName(p.name)) ?? []), p]);
  for (const group of byName.values()) {
    if (group.length < 2) continue;
    const slugs = group.map((g) => g.slug).sort();
    const id = `conflicting-record:${slugs[0]}+${slugs[1]}`;
    push({
      id,
      kind: "conflicting-record",
      domain: "lifecycle",
      entities: slugs,
      attribute: "slug",
      title: `${group[0].name}: ${group.length} records`,
      detail: "Duplicate records can double-count a product. Merge or redirect one.",
      factors: [factor("decision-impact", 1, "Duplicates distort every comparison"), factor("risk", 0.8, "Double counting"), factor("source-availability", 1, "Internal")],
      researchable: true,
      sources: {},
    });
  }

  gaps.sort((x, y) => y.priority - x.priority || x.id.localeCompare(y.id));
  return { version: GAPS_VERSION, gaps, frontierAppearances: appearances, timings };
}
