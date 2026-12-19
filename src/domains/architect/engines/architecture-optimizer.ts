/**
 * Architecture optimizer — complete tool setups and their trade-offs.
 *
 * A clinician rarely wants "the best EHR"; they want a complete setup for
 * every function their practice needs, balanced against what they care
 * about. This engine:
 *
 * 1. Takes the functions (world objects) the practice still needs, minus
 *    those it handles elsewhere or does not need.
 * 2. Takes every eligible product and what it covers, from the existing
 *    recommendation engine (eligibility, fit and cost are not reimplemented).
 * 3. Enumerates useful complete setups: every needed function is covered and
 *    every tool earns its place (it alone covers a function, or it alone
 *    brings some needed capability to full coverage). Minimal covers are
 *    enumerated exactly by branching on the hardest-to-cover function first;
 *    each is then extended by tools that bring a capability to full
 *    coverage. Within the vendor limit and step budget this is exhaustive.
 * 4. Scores each cover on five objectives and keeps the non-dominated set
 *    (Pareto frontier): a setup is dropped only if another is at least as
 *    good on every objective and better on one.
 *
 * Objectives (all counts or tiers, no invented precision):
 *   known monthly cost (lower), unpriced tools (fewer), vendors (fewer),
 *   capabilities at full coverage (more), weakest tool's fit tier (higher).
 *
 * Unpriced is its own objective so a setup never looks cheaper because a
 * tool's price is unknown. Nothing commercial is an input.
 *
 * Pure and deterministic.
 */

import { isCapabilityApplicable } from "../adapters/profile-to-fingerprint";
import type { PracticeFingerprint } from "../schemas/fingerprint";
import type { CapabilityId } from "../schemas/lifecycle";
import { CAPABILITY_STRENGTH_VALUES, type CapabilityStrength, type ProductArchitectureMetadata } from "../schemas/product-metadata";
import type { PracticeProject, ToolAssignment } from "../schemas/practice-project";
import {
  recommendProductsForCapabilities,
  type FitTier,
  type ProductOption,
} from "../services/capability-recommendation-service";
import { deriveWorldState } from "../world/world-state";
import { calculateProductCost, practiceVolume, type PracticeVolume } from "./cost-engine";
import { exampleAssumptions } from "@/domains/practice-economics/examples";

export const OPTIMIZER_VERSION = "1.1.0";

/** Strengths that count as covering a function. Integration-only does not. */
const COVERING: ReadonlySet<CapabilityStrength> = new Set(["core", "strong", "partial", "addon"]);

export interface OptimizerProduct {
  metadata: ProductArchitectureMetadata;
  name: string;
  tagline?: string;
}

export interface ArchitectureProduct {
  slug: string;
  name: string;
  /** Listed monthly cost at this headcount (low end), or null if unknown or by quote. */
  monthlyCents: number | null;
  requiresQuote: boolean;
  fitTier: FitTier;
  fitScore: number;
  /** Capabilities this product is responsible for in this setup. */
  capabilityIds: CapabilityId[];
  /** Functions (object names) it covers in this setup. */
  functions: string[];
  /** Paid add-ons this setup relies on, priced when known. */
  addons: { capabilityId: CapabilityId; name: string; monthlyCents: number | null }[];
  /**
   * The published plan `monthlyCents` is priced on, when the practice or the
   * work this setup gives the product ruled out cheaper plans.
   */
  plan?: string;
}

export interface ArchitectureObjectives {
  knownMonthlyCents: number;
  unpricedCount: number;
  vendorCount: number;
  /** Needed capabilities covered at full strength (core or strong, not an add-on). */
  fullCoverage: number;
  /** Fit tier of the weakest tool in the setup: 3 strong, 2 good, 1 possible, 0 weak. */
  fitFloor: number;
}

export interface ArchitectureCoverage {
  /** Needed capabilities covered by some product in the setup, at any strength. */
  covered: number;
  /** Of those, covered at full strength. */
  full: number;
  needed: number;
}

/** Strengths that count as full coverage. Partial, add-on and integration-only do not. */
const FULL: ReadonlySet<CapabilityStrength> = new Set(["core", "strong"]);
const FIT_RANK: Record<FitTier, number> = { strong: 3, good: 2, possible: 1, weak: 0 };
export const FIT_FLOOR_TIERS: FitTier[] = ["weak", "possible", "good", "strong"];

/** The weakest-fit measure in words: what it guarantees about every tool. */
export function fitFloorText(floor: number): string {
  return ["Includes a weak fit", "Includes a possible fit", "Every tool a good fit or better", "Every tool a strong fit"][Math.max(0, Math.min(3, floor))];
}

export interface ArchitectureCandidate {
  /** Sorted product slugs joined by "+": stable identity. */
  id: string;
  products: ArchitectureProduct[];
  objectives: ArchitectureObjectives;
  coverage: ArchitectureCoverage;
  /** Recorded integrations between products in this setup. Unrecorded means unknown, not unsupported. */
  integrations: { recorded: number; pairs: number; links: { a: string; b: string; recorded: boolean }[] };
  /** Evidence questions the engine raised for products in this setup. */
  openQuestions: number;
}

/**
 * What the search established, stated no more strongly than it was.
 *
 * - `exhaustive`: every useful complete setup was evaluated; the frontier is
 *   exact for this catalog and these functions.
 * - `exhaustive-within-vendor-limit`: exact among setups of at most
 *   `maxVendors` tools; larger useful setups exist and were not evaluated.
 * - `budget-limited`: the search stopped at its step budget; other setups may exist.
 * - `infeasible-within-vendor-limit`: no complete setup of at most `maxVendors` tools.
 * - `nothing-to-cover`: every needed function is resolved or left out.
 *
 * Separately, `uncoverable` lists functions no eligible product covers
 * (a data or catalog limitation, never hidden).
 */
export type SearchOutcome =
  | "exhaustive"
  | "exhaustive-within-vendor-limit"
  | "budget-limited"
  | "infeasible-within-vendor-limit"
  | "nothing-to-cover";

export interface OptimizationResult {
  version: string;
  needed: { objectId: string; name: string }[];
  /** Needed functions no eligible product covers. Never hidden. */
  uncoverable: { objectId: string; name: string }[];
  explored: number;
  /** True when the search stopped at its node budget (the frontier may be incomplete). */
  truncated: boolean;
  outcome: SearchOutcome;
  maxVendors: number;
  /** One sentence stating exactly what the result proves. */
  claim: string;
  candidates: ArchitectureCandidate[];
  frontier: ArchitectureCandidate[];
}

export interface OptimizeInput {
  project: PracticeProject;
  fingerprint: PracticeFingerprint;
  products: OptimizerProduct[];
  /** Largest setup to consider. */
  maxVendors?: number;
  /** Products every setup must include (hard constraint). */
  mustInclude?: string[];
  /** Functions (object ids) left out of this comparison. Saved decisions are untouched. */
  exclude?: string[];
  /** Upper bound on explored search nodes. */
  nodeBudget?: number;
}

interface Option {
  option: ProductOption;
  slug: string;
  /** Strength by needed capability. */
  strengths: Map<CapabilityId, CapabilityStrength>;
  addonPrice: Map<CapabilityId, number | undefined>;
  /** Indexes of needed functions it covers. */
  covers: Set<number>;
}

function bestStrengthValue(options: Option[], capabilityId: CapabilityId): number {
  let best = 0;
  for (const o of options) {
    const s = o.strengths.get(capabilityId);
    if (s && COVERING.has(s)) best = Math.max(best, CAPABILITY_STRENGTH_VALUES[s]);
  }
  return best;
}

/**
 * What a setup is priced for: the practice's headcount and volume. Each tool
 * is priced on the cheapest plan whose own limits fit the work the setup
 * gives it (cost engine), not on the product's cheapest plan.
 */
interface SetupPricing {
  fingerprint: PracticeFingerprint;
  practice: PracticeVolume;
}

/** The practice's volume, from its economics or the example shaped by its profile. */
export function setupPricingFor(project: PracticeProject, fingerprint: PracticeFingerprint): SetupPricing {
  const assumptions = project.economics ?? exampleAssumptions(project.profile);
  return { fingerprint, practice: practiceVolume(assumptions.clinicians) };
}

function evaluate(
  chosen: Option[],
  functions: { objectId: string; name: string; capabilityIds: CapabilityId[] }[],
  needed: CapabilityId[],
  metadataBySlug: Map<string, ProductArchitectureMetadata>,
  pricing?: SetupPricing
): ArchitectureCandidate {
  // Assign each needed capability to the single chosen product that covers it
  // best (then by breadth, then slug), so a setup never double-assigns.
  const responsible = new Map<string, CapabilityId[]>();
  const sortedChosen = [...chosen].sort((a, b) => b.covers.size - a.covers.size || a.slug.localeCompare(b.slug));
  for (const capabilityId of needed) {
    let owner: Option | null = null;
    let ownerValue = 0;
    for (const o of sortedChosen) {
      const s = o.strengths.get(capabilityId);
      if (!s || !COVERING.has(s)) continue;
      const v = CAPABILITY_STRENGTH_VALUES[s];
      if (v > ownerValue) {
        owner = o;
        ownerValue = v;
      }
    }
    if (owner) responsible.set(owner.slug, [...(responsible.get(owner.slug) ?? []), capabilityId]);
  }

  let known = 0;
  let unpriced = 0;
  let fitFloor = 3;
  const products: ArchitectureProduct[] = [];
  for (const o of [...chosen].sort((a, b) => a.slug.localeCompare(b.slug))) {
    const capabilityIds = responsible.get(o.slug) ?? [];
    const cost = pricing
      ? calculateProductCost(o.slug, metadataBySlug.get(o.slug), pricing.fingerprint, { jobs: capabilityIds, practice: pricing.practice })
      : o.option.cost;
    const monthly = cost.requiresQuote ? null : cost.minMonthlyCents;
    if (monthly === null) unpriced++;
    else known += monthly;
    const addons: ArchitectureProduct["addons"] = [];
    for (const c of capabilityIds) {
      if (o.strengths.get(c) === "addon") {
        const price = o.addonPrice.get(c) ?? null;
        addons.push({ capabilityId: c, name: o.option.coversRequested.find((x) => x.capabilityId === c)?.capabilityName ?? c, monthlyCents: price });
        if (price === null) unpriced++;
        else known += price;
      }
    }
    fitFloor = Math.min(fitFloor, FIT_RANK[o.option.fitTier]);
    products.push({
      slug: o.slug,
      name: o.option.productName,
      monthlyCents: monthly,
      requiresQuote: cost.requiresQuote,
      fitTier: o.option.fitTier,
      fitScore: o.option.fitScore ?? 0,
      capabilityIds,
      functions: functions.filter((_, i) => o.covers.has(i)).map((f) => f.name),
      addons,
      ...("plan" in cost && cost.plan ? { plan: cost.plan } : {}),
    });
  }

  const isFull = (c: CapabilityId) => chosen.some((o) => FULL.has(o.strengths.get(c) as CapabilityStrength));
  const fullCount = needed.filter(isFull).length;

  // Integrations recorded in either direction between chosen products.
  const slugs = new Set(chosen.map((o) => o.slug));
  const list = [...slugs].sort();
  const links: { a: string; b: string; recorded: boolean }[] = [];
  for (let i = 0; i < list.length; i++) {
    for (let j = i + 1; j < list.length; j++) {
      const a = metadataBySlug.get(list[i]);
      const b = metadataBySlug.get(list[j]);
      const linked =
        !!a?.integrations.some((x) => x.targetSlug === list[j]) || !!b?.integrations.some((x) => x.targetSlug === list[i]);
      links.push({ a: list[i], b: list[j], recorded: linked });
    }
  }
  const recorded = links.filter((l) => l.recorded).length;

  return {
    id: list.join("+"),
    products,
    objectives: {
      knownMonthlyCents: known,
      unpricedCount: unpriced,
      vendorCount: chosen.length,
      fullCoverage: fullCount,
      fitFloor: chosen.length ? fitFloor : 0,
    },
    coverage: { covered: needed.filter((c) => bestStrengthValue(chosen, c) > 0).length, full: fullCount, needed: needed.length },
    integrations: { recorded, pairs: links.length, links },
    openQuestions: chosen.reduce((t, o) => t + o.option.uncertainties.length, 0),
  };
}

/** a dominates b: no worse on every objective and better on at least one. */
export function dominates(a: ArchitectureObjectives, b: ArchitectureObjectives): boolean {
  const noWorse =
    a.knownMonthlyCents <= b.knownMonthlyCents &&
    a.unpricedCount <= b.unpricedCount &&
    a.vendorCount <= b.vendorCount &&
    a.fullCoverage >= b.fullCoverage &&
    a.fitFloor >= b.fitFloor;
  const better =
    a.knownMonthlyCents < b.knownMonthlyCents ||
    a.unpricedCount < b.unpricedCount ||
    a.vendorCount < b.vendorCount ||
    a.fullCoverage > b.fullCoverage ||
    a.fitFloor > b.fitFloor;
  return noWorse && better;
}

export function paretoFrontier(candidates: ArchitectureCandidate[]): ArchitectureCandidate[] {
  return candidates.filter((c) => !candidates.some((d) => d !== c && dominates(d.objectives, c.objectives)));
}

/** Needed functions: applicable, internal, and not resolved by a decision. */
export function neededFunctions(project: PracticeProject) {
  const world = deriveWorldState(project);
  return world.objects
    .filter((o) => !o.definition.isExternal && o.definition.capabilityIds.length > 0)
    .filter((o) => o.state === "configured" || o.state === "unconfigured")
    .map((o) => ({
      objectId: o.definition.objectId as string,
      name: o.definition.name,
      // A function's needed capabilities exclude any the clinician resolved
      // without a product.
      capabilityIds: o.definition.capabilityIds.filter(
        (c) => isCapabilityApplicable(c, project.profile) && !project.decisions.some((d) => d.capabilityId === c)
      ),
    }))
    .filter((f) => f.capabilityIds.length > 0);
}

/** The existing recommendation engine over every needed capability: eligible products only. */
function eligibleOptions(
  functions: { capabilityIds: CapabilityId[] }[],
  needed: CapabilityId[],
  fingerprint: PracticeFingerprint,
  products: OptimizerProduct[]
): Option[] {
  const rec = recommendProductsForCapabilities({ capabilityIds: needed, fingerprint, products, alternativeCount: 0 });
  const eligible = [rec.recommended, ...rec.alternatives, ...rec.others].filter((o): o is ProductOption => !!o);
  return eligible
    .map((option) => {
      const strengths = new Map<CapabilityId, CapabilityStrength>();
      const addonPrice = new Map<CapabilityId, number | undefined>();
      for (const c of option.coversRequested) {
        // Regulated claims awaiting verification (EPCS) still cover, as the
        // inspector shows, and stay counted as open questions.
        strengths.set(c.capabilityId, c.requiresAddon ? "addon" : c.strength);
        if (c.requiresAddon) addonPrice.set(c.capabilityId, c.addonPriceCents);
      }
      const covers = new Set<number>();
      functions.forEach((f, i) => {
        if (f.capabilityIds.some((c) => COVERING.has(strengths.get(c) as CapabilityStrength))) covers.add(i);
      });
      return { option, slug: option.productSlug, strengths, addonPrice, covers };
    })
    .filter((o) => o.covers.size > 0)
    .sort((a, b) => a.slug.localeCompare(b.slug));
}

export function optimizeArchitecture(input: OptimizeInput): OptimizationResult {
  const { project, fingerprint, products, maxVendors = 5, mustInclude = [], nodeBudget = 60_000, exclude = [] } = input;
  const functions = neededFunctions(project).filter((f) => !exclude.includes(f.objectId));
  const needed = [...new Set(functions.flatMap((f) => f.capabilityIds))];
  const metadataBySlug = new Map(products.map((p) => [p.metadata.productSlug, p.metadata]));
  const setupPricing = setupPricingFor(project, fingerprint);

  const options = eligibleOptions(functions, needed, fingerprint, products);

  const coverableIdx = new Set(options.flatMap((o) => [...o.covers]));
  const uncoverable = functions.filter((_, i) => !coverableIdx.has(i)).map(({ objectId, name }) => ({ objectId, name }));
  const target = [...coverableIdx];

  const bySlug = new Map(options.map((o) => [o.slug, o]));
  const forced = mustInclude.map((s) => bySlug.get(s)).filter((o): o is Option => !!o);

  const found = new Map<string, Option[]>();
  const visited = new Set<string>();
  let explored = 0;
  let truncated = false;
  let vendorLimitBinding = false;

  const coveredBy = (set: Option[]) => {
    const covered = new Set<number>();
    for (const o of set) for (const i of o.covers) covered.add(i);
    return covered;
  };
  // Bitmasks: functions each tool covers, and needed capabilities it covers
  // at full strength. Set operations in the search become single ops.
  // (BigInt() rather than literals: the project compiles to ES2017.)
  const ZERO = BigInt(0);
  const ONE = BigInt(1);
  const fnMask = new Map<Option, bigint>();
  const fullMask = new Map<Option, bigint>();
  for (const o of options) {
    let f = ZERO;
    for (const i of o.covers) f |= ONE << BigInt(i);
    let c = ZERO;
    needed.forEach((cap, j) => {
      if (FULL.has(o.strengths.get(cap) as CapabilityStrength)) c |= ONE << BigInt(j);
    });
    fnMask.set(o, f);
    fullMask.set(o, c);
  }
  const union = (set: Option[], masks: Map<Option, bigint>, except?: Option) =>
    set.reduce((m, p) => (p === except ? m : m | masks.get(p)!), ZERO);

  // Every tool earns its place: it alone covers some function, or it alone
  // gives some needed capability full coverage (a dedicated telehealth tool
  // beside an EHR whose video is partial). Forced tools are exempt.
  const isUseful = (set: Option[]) =>
    set.every(
      (o) =>
        forced.includes(o) ||
        (fnMask.get(o)! & ~union(set, fnMask, o)) !== ZERO ||
        (fullMask.get(o)! & ~union(set, fullMask, o)) !== ZERO
    );
  // Tools that would bring a needed capability to full coverage.
  const upgrades = (set: Option[]) => {
    const have = union(set, fullMask);
    return options.filter((q) => !set.includes(q) && (fullMask.get(q)! & ~have) !== ZERO);
  };

  const step = () => {
    explored++;
    if (explored > nodeBudget) truncated = true;
    return !truncated;
  };

  // Phase 2: from a complete setup, add tools that strictly deepen a needed
  // capability. Every useful setup is a minimal cover plus such additions,
  // in any order, so this reaches all of them within the vendor limit.
  const deepen = (set: Option[]) => {
    const key = set.map((o) => o.slug).sort().join("+");
    if (visited.has(key) || !step()) return;
    visited.add(key);
    if (isUseful(set) && !found.has(key)) found.set(key, set);
    const next = upgrades(set);
    if (set.length >= maxVendors) {
      if (next.length > 0) vendorLimitBinding = true;
      return;
    }
    for (const q of next) {
      deepen([...set, q]);
      if (truncated) return;
    }
  };

  // Phase 1: reach every minimal cover once, branching on the uncovered
  // function with the fewest candidates; `banned` holds products already
  // tried for an earlier sibling.
  const cover = (chosen: Option[], banned: Set<string>) => {
    if (!step()) return;
    const covered = coveredBy(chosen);
    const open = target.filter((i) => !covered.has(i));
    if (open.length === 0) {
      deepen(chosen);
      return;
    }
    if (chosen.length >= maxVendors) {
      vendorLimitBinding = true;
      return;
    }
    let pickCandidates: Option[] = [];
    let fewest = Infinity;
    for (const i of open) {
      const cands = options.filter((o) => o.covers.has(i) && !banned.has(o.slug) && !chosen.includes(o));
      if (cands.length < fewest) {
        fewest = cands.length;
        pickCandidates = cands;
      }
    }
    if (pickCandidates.length === 0) return;
    // Broad products first: complete setups are found early under a budget.
    pickCandidates.sort((a, b) => b.covers.size - a.covers.size || a.slug.localeCompare(b.slug));
    const localBan = new Set(banned);
    for (const cand of pickCandidates) {
      cover([...chosen, cand], localBan);
      localBan.add(cand.slug);
      if (truncated) return;
    }
  };

  if (target.length > 0) cover(forced, new Set());

  const candidates = [...found.values()]
    .map((set) => evaluate(set, functions, needed, metadataBySlug, setupPricing))
    .sort((a, b) => a.id.localeCompare(b.id));

  const outcome: SearchOutcome =
    target.length === 0
      ? "nothing-to-cover"
      : truncated
        ? "budget-limited"
        : candidates.length === 0
          ? "infeasible-within-vendor-limit"
          : vendorLimitBinding
            ? "exhaustive-within-vendor-limit"
            : "exhaustive";
  const claim = {
    "nothing-to-cover": "Every needed function is already resolved or left out of this comparison.",
    "budget-limited": `The search stopped after ${explored.toLocaleString("en-US")} steps, so other setups may exist; the setups shown are the best of those found.`,
    "infeasible-within-vendor-limit": `No setup of ${maxVendors} tools or fewer covers every function compared.`,
    "exhaustive-within-vendor-limit": `Every useful setup of up to ${maxVendors} tools was evaluated. Larger setups exist and were not evaluated.`,
    exhaustive: "Every useful complete setup in the catalog was evaluated.",
  }[outcome];

  return {
    version: OPTIMIZER_VERSION,
    needed: functions.map(({ objectId, name }) => ({ objectId, name })),
    uncoverable,
    explored,
    truncated,
    outcome,
    maxVendors,
    claim,
    candidates,
    frontier: paretoFrontier(candidates),
  };
}

/** Evaluate an arbitrary set of products (e.g. the clinician's current tools) on the same objectives. */
export function evaluateProductSet(input: Omit<OptimizeInput, "maxVendors" | "nodeBudget">, slugs: string[]): ArchitectureCandidate & { uncovered: string[] } {
  const { project, fingerprint, products, exclude = [] } = input;
  const functions = neededFunctions(project).filter((f) => !exclude.includes(f.objectId));
  const needed = [...new Set(functions.flatMap((f) => f.capabilityIds))];
  const metadataBySlug = new Map(products.map((p) => [p.metadata.productSlug, p.metadata]));
  const chosen = eligibleOptions(functions, needed, fingerprint, products).filter((o) => slugs.includes(o.slug));
  const evaluated = evaluate(chosen, functions, needed, metadataBySlug, setupPricingFor(project, fingerprint));
  const covered = new Set(chosen.flatMap((o) => [...o.covers]));
  return { ...evaluated, uncovered: functions.filter((_, i) => !covered.has(i)).map((f) => f.name) };
}

// ============================================================================
// PREFERENCES
// ============================================================================

export interface ArchitecturePriorities {
  cost: number;
  simplicity: number;
  coverage: number;
  fit: number;
  certainty: number;
}

export const EQUAL_PRIORITIES: ArchitecturePriorities = { cost: 1, simplicity: 1, coverage: 1, fit: 1, certainty: 1 };

/**
 * Order setups by the clinician's priorities. Each objective is normalized
 * across the given setups (min–max), weighted and summed. A preference
 * ordering only: it never removes a setup from the frontier.
 */
export function rankByPriorities(candidates: ArchitectureCandidate[], p: ArchitecturePriorities): ArchitectureCandidate[] {
  if (candidates.length <= 1) return [...candidates];
  const span = (get: (o: ArchitectureObjectives) => number) => {
    const values = candidates.map((c) => get(c.objectives));
    const min = Math.min(...values);
    const max = Math.max(...values);
    return (v: number) => (max === min ? 1 : (v - min) / (max - min));
  };
  // Cost is only comparable when every price is published. A setup with an
  // unknown price is not known to be cheap, so it earns no cost credit.
  const priced = candidates.filter((c) => c.objectives.unpricedCount === 0);
  const costValues = (priced.length ? priced : candidates).map((c) => c.objectives.knownMonthlyCents);
  const costMin = Math.min(...costValues);
  const costMax = Math.max(...costValues);
  const costScore = (o: ArchitectureObjectives) =>
    o.unpricedCount > 0 ? 0 : costMax === costMin ? 1 : 1 - (o.knownMonthlyCents - costMin) / (costMax - costMin);
  const vendors = span((o) => o.vendorCount);
  const depth = span((o) => o.fullCoverage);
  const fit = span((o) => o.fitFloor);
  const unpriced = span((o) => o.unpricedCount);
  const score = (c: ArchitectureCandidate) =>
    p.cost * costScore(c.objectives) +
    p.simplicity * (1 - vendors(c.objectives.vendorCount)) +
    p.coverage * depth(c.objectives.fullCoverage) +
    p.fit * fit(c.objectives.fitFloor) +
    p.certainty * (1 - unpriced(c.objectives.unpricedCount));
  return [...candidates].sort((a, b) => score(b) - score(a) || a.id.localeCompare(b.id));
}

/** The setup that is best on one objective (ties broken by the others, then id). */
export function bestOn(candidates: ArchitectureCandidate[], objective: keyof ArchitectureObjectives): ArchitectureCandidate | null {
  // "Lowest cost" is only meaningful among setups whose prices are all published.
  if (objective === "knownMonthlyCents") candidates = candidates.filter((c) => c.objectives.unpricedCount === 0);
  if (candidates.length === 0) return null;
  const dir: Record<keyof ArchitectureObjectives, 1 | -1> = { knownMonthlyCents: 1, unpricedCount: 1, vendorCount: 1, fullCoverage: -1, fitFloor: -1 };
  return [...candidates].sort((a, b) => {
    const d = dir[objective] * (a.objectives[objective] - b.objectives[objective]);
    if (Math.abs(d) > 1e-9) return d;
    return rankByPriorities([a, b], EQUAL_PRIORITIES)[0] === a ? -1 : 1;
  })[0];
}

// ============================================================================
// APPLYING A SETUP
// ============================================================================

/**
 * The assignments that put a setup into the project. Each product is bound to
 * the capabilities it is responsible for in the setup, so nothing is
 * double-assigned and the room shows no false overlaps. Choosing a whole
 * setup is the clinician's own choice, so nothing is marked as suggested.
 */
export function assignmentsForSetup(candidate: ArchitectureCandidate, now: string): ToolAssignment[] {
  return candidate.products
    .filter((p) => p.capabilityIds.length > 0)
    .map((p) => ({
      productSlug: p.slug,
      productName: p.name,
      capabilityIds: [...p.capabilityIds],
      primaryCapabilityId: p.capabilityIds[0],
      source: "selected" as const,
      assignedAt: now,
      needsReview: false,
      suggested: false,
      quotedMonthlyCents: p.monthlyCents,
    }));
}
