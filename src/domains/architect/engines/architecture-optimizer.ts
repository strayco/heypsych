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
 * 3. Enumerates irredundant covers: sets of products in which every needed
 *    function is covered and no product could be removed without leaving a
 *    function uncovered. This is exact set-cover enumeration by branching on
 *    the hardest-to-cover function first, each cover produced once.
 * 4. Scores each cover on five objectives and keeps the non-dominated set
 *    (Pareto frontier): a setup is dropped only if another is at least as
 *    good on every objective and better on one.
 *
 * Objectives:
 *   known monthly cost (lower), unpriced tools (fewer), vendors (fewer),
 *   coverage depth (higher), fit (higher).
 *
 * Unpriced is its own objective so a setup never looks cheaper because a
 * tool's price is unknown. Nothing commercial is an input.
 *
 * Pure and deterministic.
 */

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

export const OPTIMIZER_VERSION = "1.0.0";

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
}

export interface ArchitectureObjectives {
  knownMonthlyCents: number;
  unpricedCount: number;
  vendorCount: number;
  /** Mean best coverage strength over the needed capabilities, 0–1. */
  coverageDepth: number;
  /** Capability-weighted mean fit score of the chosen products, 0–100. */
  fit: number;
}

export interface ArchitectureCoverage {
  /** Needed capabilities covered by some product in the setup. */
  covered: number;
  needed: number;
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

export interface OptimizationResult {
  version: string;
  needed: { objectId: string; name: string }[];
  /** Needed functions no eligible product covers. Never hidden. */
  uncoverable: { objectId: string; name: string }[];
  explored: number;
  /** True when the search stopped at its node budget (the frontier may be incomplete). */
  truncated: boolean;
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

function evaluate(
  chosen: Option[],
  functions: { objectId: string; name: string; capabilityIds: CapabilityId[] }[],
  needed: CapabilityId[],
  metadataBySlug: Map<string, ProductArchitectureMetadata>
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
  let fitWeighted = 0;
  let fitWeight = 0;
  const products: ArchitectureProduct[] = [];
  for (const o of [...chosen].sort((a, b) => a.slug.localeCompare(b.slug))) {
    const capabilityIds = responsible.get(o.slug) ?? [];
    const cost = o.option.cost;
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
    const weight = Math.max(1, capabilityIds.length);
    fitWeighted += (o.option.fitScore ?? 0) * weight;
    fitWeight += weight;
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
    });
  }

  const depth = needed.length ? needed.reduce((t, c) => t + bestStrengthValue(chosen, c), 0) / needed.length : 1;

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
      coverageDepth: depth,
      fit: fitWeight ? fitWeighted / fitWeight : 0,
    },
    coverage: { covered: needed.filter((c) => bestStrengthValue(chosen, c) > 0).length, needed: needed.length },
    integrations: { recorded, pairs: links.length, links },
    openQuestions: chosen.reduce((t, o) => t + o.option.uncertainties.length, 0),
  };
}

/** a dominates b: no worse on every objective and better on at least one. */
export function dominates(a: ArchitectureObjectives, b: ArchitectureObjectives): boolean {
  const EPS = 1e-9;
  const noWorse =
    a.knownMonthlyCents <= b.knownMonthlyCents &&
    a.unpricedCount <= b.unpricedCount &&
    a.vendorCount <= b.vendorCount &&
    a.coverageDepth >= b.coverageDepth - EPS &&
    a.fit >= b.fit - EPS;
  const better =
    a.knownMonthlyCents < b.knownMonthlyCents ||
    a.unpricedCount < b.unpricedCount ||
    a.vendorCount < b.vendorCount ||
    a.coverageDepth > b.coverageDepth + EPS ||
    a.fit > b.fit + EPS;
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
        (c) => !project.decisions.some((d) => d.capabilityId === c)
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

  const options = eligibleOptions(functions, needed, fingerprint, products);

  const coverableIdx = new Set(options.flatMap((o) => [...o.covers]));
  const uncoverable = functions.filter((_, i) => !coverableIdx.has(i)).map(({ objectId, name }) => ({ objectId, name }));
  const target = [...coverableIdx];

  const bySlug = new Map(options.map((o) => [o.slug, o]));
  const forced = mustInclude.map((s) => bySlug.get(s)).filter((o): o is Option => !!o);

  const found = new Map<string, Option[]>();
  let explored = 0;
  let truncated = false;

  const coveredBy = (set: Option[]) => {
    const covered = new Set<number>();
    for (const o of set) for (const i of o.covers) covered.add(i);
    return covered;
  };

  // Branch on the uncovered function with the fewest remaining candidates.
  // `banned` holds products already tried for an earlier sibling branch, so
  // each cover is generated once.
  const search = (chosen: Option[], banned: Set<string>) => {
    if (truncated) return;
    explored++;
    if (explored > nodeBudget) {
      truncated = true;
      return;
    }
    const covered = coveredBy(chosen);
    const open = target.filter((i) => !covered.has(i));
    if (open.length === 0) {
      // Irredundant: every non-forced product is needed for some function.
      const irredundant = chosen.every(
        (o) => forced.includes(o) || [...o.covers].some((i) => !chosen.some((p) => p !== o && p.covers.has(i)))
      );
      if (irredundant) {
        const key = chosen.map((o) => o.slug).sort().join("+");
        if (!found.has(key)) found.set(key, chosen);
      }
      return;
    }
    if (chosen.length >= maxVendors) return;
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
      search([...chosen, cand], localBan);
      localBan.add(cand.slug);
      if (truncated) return;
    }
  };

  search(forced, new Set());

  const candidates = [...found.values()]
    .map((set) => evaluate(set, functions, needed, metadataBySlug))
    .sort((a, b) => a.id.localeCompare(b.id));

  return {
    version: OPTIMIZER_VERSION,
    needed: functions.map(({ objectId, name }) => ({ objectId, name })),
    uncoverable,
    explored,
    truncated,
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
  const evaluated = evaluate(chosen, functions, needed, metadataBySlug);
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
  const depth = span((o) => o.coverageDepth);
  const fit = span((o) => o.fit);
  const unpriced = span((o) => o.unpricedCount);
  const score = (c: ArchitectureCandidate) =>
    p.cost * costScore(c.objectives) +
    p.simplicity * (1 - vendors(c.objectives.vendorCount)) +
    p.coverage * depth(c.objectives.coverageDepth) +
    p.fit * fit(c.objectives.fit) +
    p.certainty * (1 - unpriced(c.objectives.unpricedCount));
  return [...candidates].sort((a, b) => score(b) - score(a) || a.id.localeCompare(b.id));
}

/** The setup that is best on one objective (ties broken by the others, then id). */
export function bestOn(candidates: ArchitectureCandidate[], objective: keyof ArchitectureObjectives): ArchitectureCandidate | null {
  // "Lowest cost" is only meaningful among setups whose prices are all published.
  if (objective === "knownMonthlyCents") candidates = candidates.filter((c) => c.objectives.unpricedCount === 0);
  if (candidates.length === 0) return null;
  const dir: Record<keyof ArchitectureObjectives, 1 | -1> = { knownMonthlyCents: 1, unpricedCount: 1, vendorCount: 1, coverageDepth: -1, fit: -1 };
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
