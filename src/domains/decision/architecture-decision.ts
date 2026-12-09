/**
 * Architecture decision artifact.
 *
 * The one structured record of a complete-setup decision: what was asked,
 * under which constraints and preferences, every alternative the optimizer
 * found worth showing, how each trades off against the current tools, what
 * is unknown, what was selected and why, and every version needed to
 * explain it later. Practice Architect, saved scenarios, reports and any
 * future API consume this object; none of them re-derives the decision.
 *
 * Pure. Built only from the optimizer, the cost engine, the economics
 * engine and the cost explanation service.
 */

import { z } from "zod";
import { profileToFingerprint } from "@/domains/architect/adapters/profile-to-fingerprint";
import {
  assignmentsForSetup,
  bestOn,
  dominates,
  evaluateProductSet,
  fitFloorText,
  OPTIMIZER_VERSION,
  optimizeArchitecture,
  rankByPriorities,
  type ArchitectureCandidate,
  type ArchitecturePriorities,
  type SearchOutcome,
} from "@/domains/architect/engines/architecture-optimizer";
import type { PracticeProject, ToolAssignment } from "@/domains/architect/schemas/practice-project";
import type { ProductArchitectureMetadata } from "@/domains/architect/schemas/product-metadata";
import type { ArchitectProductDisplay } from "@/domains/architect/services/architect-product-service";
import { explainCostChange, type CostChangeExplanation } from "@/domains/architect/services/cost-explanation";
import { calculateProjectCost } from "@/domains/architect/services/project-summary-service";
import { deriveWorldState } from "@/domains/architect/world/world-state";
import { computeEconomics, ECONOMICS_MODEL_VERSION } from "@/domains/practice-economics";
import { assumptionsFor, clinicianHeadcount, technologyFromSummary } from "@/domains/practice-economics/bridge";
import type { DecisionVersion, MissingInfo } from "./types";

export const ARCHITECTURE_DECISION_VERSION = "1.0.0";

export type DimensionId = "knownMonthlyCents" | "unpricedCount" | "vendorCount" | "fullCoverage" | "fitFloor";

export const DECISION_DIMENSIONS: { id: DimensionId; label: string; better: "lower" | "higher" }[] = [
  { id: "knownMonthlyCents", label: "Software per month (published prices)", better: "lower" },
  { id: "unpricedCount", label: "Prices not published", better: "lower" },
  { id: "vendorCount", label: "Vendors", better: "lower" },
  { id: "fullCoverage", label: "Capabilities fully covered", better: "higher" },
  { id: "fitFloor", label: "Fit of the weakest tool", better: "higher" },
];

export interface DecisionAlternative {
  id: string;
  rank: number;
  /** "Lowest cost", "Fewest vendors", "Deepest coverage", "Best fit". */
  labels: string[];
  isCurrent: boolean;
  products: { slug: string; name: string; monthlyCents: number | null; requiresQuote: boolean; fitTier: string; functions: string[] }[];
  objectives: ArchitectureCandidate["objectives"];
  coverage: ArchitectureCandidate["coverage"];
  integrations: { recorded: number; pairs: number };
  openQuestions: number;
  /** Tools added and removed relative to the current setup. */
  changesFromCurrent: number;
  /** Operating profit for a year at full caseload with this setup, or null if the model cannot run. */
  operatingProfitCents: number | null;
  /** Plain trade-offs against the current setup, built from the numbers above. */
  tradeoffs: string[];
}

export interface ArchitectureDecision {
  kind: "architecture-decision";
  version: string;
  createdAt: string;
  objective: "complete-setup";
  practice: { projectId: string; name: string; headcount: number };
  constraints: { maxVendors: number; mustInclude: string[]; excludedFunctions: { objectId: string; name: string }[] };
  preferences: ArchitecturePriorities;
  search: { outcome: SearchOutcome; claim: string; explored: number; setupsFound: number; frontierSize: number };
  functions: { needed: { objectId: string; name: string }[]; uncoverable: { objectId: string; name: string }[] };
  dimensions: typeof DECISION_DIMENSIONS;
  current: {
    id: string;
    objectives: ArchitectureCandidate["objectives"];
    coverage: ArchitectureCandidate["coverage"];
    uncovered: string[];
    operatingProfitCents: number | null;
    /** True when some alternative is at least as good on every dimension and better on one. */
    beatenOnEveryCount: boolean;
  } | null;
  alternatives: DecisionAlternative[];
  selected: {
    id: string;
    assignments: ToolAssignment[];
    functions: { name: string; now: string; next: string }[];
    costChange: CostChangeExplanation;
    links: { a: string; b: string; recorded: boolean }[];
  } | null;
  unknowns: MissingInfo[];
  versions: DecisionVersion & { economicsModel: string; decision: string };
}

export interface BuildDecisionInput {
  project: PracticeProject;
  metadataMap: Map<string, ProductArchitectureMetadata>;
  displayMap: Map<string, ArchitectProductDisplay>;
  catalogVersion: string;
  now: string;
  priorities: ArchitecturePriorities;
  /** Weight for fewer changes to the current tools (0 = ignore). */
  stability?: number;
  exclude?: string[];
  mustInclude?: string[];
  maxVendors?: number;
  selectedId?: string | null;
}

const money = (c: number) => `$${Math.round(Math.abs(c) / 100).toLocaleString("en-US")}`;
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

function tradeoffsAgainst(alt: ArchitectureCandidate, current: ArchitectureCandidate | null, profit: number | null, currentProfit: number | null): string[] {
  if (!current) return [];
  const out: string[] = [];
  const dCost = alt.objectives.knownMonthlyCents - current.objectives.knownMonthlyCents;
  if (dCost !== 0) out.push(`${dCost < 0 ? "Saves" : "Costs"} ${money(dCost)} a month in published prices`);
  const dUnpriced = alt.objectives.unpricedCount - current.objectives.unpricedCount;
  if (dUnpriced !== 0) out.push(`${dUnpriced > 0 ? `Adds ${plural(dUnpriced, "tool", "tools")}` : `Removes ${plural(-dUnpriced, "tool", "tools")}`} without a published price`);
  const dVendors = alt.objectives.vendorCount - current.objectives.vendorCount;
  if (dVendors !== 0) out.push(`${dVendors > 0 ? "Adds" : "Removes"} ${plural(Math.abs(dVendors), "vendor", "vendors")}`);
  const dFull = alt.objectives.fullCoverage - current.objectives.fullCoverage;
  if (dFull !== 0) out.push(`${plural(Math.abs(dFull), "capability", "capabilities")} ${dFull > 0 ? "more" : "fewer"} fully covered`);
  if (alt.objectives.fitFloor !== current.objectives.fitFloor) {
    out.push(`${alt.objectives.fitFloor > current.objectives.fitFloor ? "Better" : "Weaker"} fit: ${fitFloorText(alt.objectives.fitFloor).toLowerCase()}`);
  }
  if (profit !== null && currentProfit !== null && profit !== currentProfit) {
    out.push(`Operating profit ${profit > currentProfit ? "+" : "−"}${money(profit - currentProfit)} a year`);
  }
  return out;
}

export function buildArchitectureDecision(input: BuildDecisionInput): ArchitectureDecision {
  const { project, metadataMap, displayMap, catalogVersion, now, priorities, stability = 0, exclude = [], mustInclude = [], maxVendors = 5 } = input;
  const economics = assumptionsFor(project);
  const headcount = clinicianHeadcount(economics);
  const fingerprint = profileToFingerprint({ ...project.profile, providerCount: headcount });
  const products = [...metadataMap.entries()].map(([slug, metadata]) => ({
    metadata,
    name: displayMap.get(slug)?.name ?? slug,
    tagline: displayMap.get(slug)?.tagline,
  }));

  const result = optimizeArchitecture({ project, fingerprint, products, exclude, mustInclude, maxVendors });
  const currentSlugs = [...new Set(project.assignments.map((a) => a.productSlug))];
  const current = currentSlugs.length ? evaluateProductSet({ project, fingerprint, products, exclude }, currentSlugs) : null;

  const currentCost = calculateProjectCost(project, fingerprint, metadataMap);
  const profitFor = (summary: ReturnType<typeof calculateProjectCost>) => {
    const r = computeEconomics(economics, technologyFromSummary(summary));
    return r.status === "complete" ? r.figures.annual.operatingProfitCents : null;
  };
  const currentProfit = profitFor(currentCost);
  const costFor = (c: ArchitectureCandidate) => calculateProjectCost({ ...project, assignments: assignmentsForSetup(c, now) }, fingerprint, metadataMap);

  const currentSet = new Set(currentSlugs);
  const changes = (c: ArchitectureCandidate) => {
    const next = new Set(c.products.map((p) => p.slug));
    return [...next].filter((s) => !currentSet.has(s)).length + [...currentSet].filter((s) => !next.has(s)).length;
  };

  // Rank by priorities; fewer changes to current tools as an optional extra weight.
  let ranked = rankByPriorities(result.frontier, priorities);
  if (stability > 0 && currentSlugs.length && ranked.length > 1) {
    const position = new Map(ranked.map((c, i) => [c.id, i]));
    const maxChange = Math.max(...ranked.map(changes), 1);
    const total = Object.values(priorities).reduce((t, w) => t + w, 0) || 1;
    const score = (c: ArchitectureCandidate) => (1 - position.get(c.id)! / ranked.length) * total + stability * (1 - changes(c) / maxChange);
    ranked = [...ranked].sort((a, b) => score(b) - score(a) || a.id.localeCompare(b.id));
  }

  const labels = new Map<string, string[]>();
  const label = (c: ArchitectureCandidate | null, text: string) => c && labels.set(c.id, [...(labels.get(c.id) ?? []), text]);
  label(bestOn(result.frontier, "knownMonthlyCents"), "Lowest cost");
  label(bestOn(result.frontier, "vendorCount"), "Fewest vendors");
  label(bestOn(result.frontier, "fullCoverage"), "Deepest coverage");
  label(bestOn(result.frontier, "fitFloor"), "Best fit");

  const alternatives: DecisionAlternative[] = ranked.map((c, i) => {
    const profit = profitFor(costFor(c));
    return {
      id: c.id,
      rank: i + 1,
      labels: labels.get(c.id) ?? [],
      isCurrent: current?.id === c.id,
      products: c.products.map((p) => ({ slug: p.slug, name: p.name, monthlyCents: p.monthlyCents, requiresQuote: p.requiresQuote, fitTier: p.fitTier, functions: p.functions })),
      objectives: c.objectives,
      coverage: c.coverage,
      integrations: { recorded: c.integrations.recorded, pairs: c.integrations.pairs },
      openQuestions: c.openQuestions,
      changesFromCurrent: changes(c),
      operatingProfitCents: profit,
      tradeoffs: tradeoffsAgainst(c, current, profit, currentProfit),
    };
  });

  const selectedCandidate = ranked.find((c) => c.id === input.selectedId) ?? ranked[0] ?? null;
  let selected: ArchitectureDecision["selected"] = null;
  if (selectedCandidate) {
    const assignments = assignmentsForSetup(selectedCandidate, now);
    const world = deriveWorldState(project);
    selected = {
      id: selectedCandidate.id,
      assignments,
      functions: result.needed.map((n) => ({
        name: n.name,
        now: world.byId.get(n.objectId as never)?.assignments.map((a) => a.productName).join(" + ") || "Open",
        next: selectedCandidate.products.filter((p) => p.functions.includes(n.name)).map((p) => p.name).join(" + ") || "—",
      })),
      costChange: explainCostChange(currentCost, costFor(selectedCandidate), { priceCheckedOn: (s) => displayMap.get(s)?.priceVerifiedOn }),
      links: selectedCandidate.integrations.links,
    };
  }

  // What the decision does not know, stated once.
  const unknowns: MissingInfo[] = [];
  const shown = new Set(alternatives.slice(0, 12).flatMap((a) => a.products.map((p) => p.slug)));
  for (const slug of [...shown].sort()) {
    const alt = alternatives.find((a) => a.products.some((p) => p.slug === slug))!;
    const p = alt.products.find((x) => x.slug === slug)!;
    if (p.monthlyCents === null) {
      unknowns.push({ field: `price:${slug}`, impact: `${p.name} has no published price, so setups that include it cannot be compared on cost.`, resolution: "Ask the vendor for a quote." });
    }
  }
  for (const u of result.uncoverable) {
    unknowns.push({ field: `function:${u.objectId}`, impact: `Nothing in the catalog covers ${u.name}.`, resolution: "Handle it outside your software or mark it not needed." });
  }
  if (selected) {
    for (const l of selected.links.filter((x) => !x.recorded)) {
      unknowns.push({
        field: `integration:${l.a}:${l.b}`,
        impact: `No integration is recorded between ${displayMap.get(l.a)?.name ?? l.a} and ${displayMap.get(l.b)?.name ?? l.b}. Unknown, not confirmed unsupported.`,
        resolution: "Ask both vendors how data moves between them.",
      });
    }
  }

  const allFunctions = deriveWorldState(project);
  return {
    kind: "architecture-decision",
    version: ARCHITECTURE_DECISION_VERSION,
    createdAt: now,
    objective: "complete-setup",
    practice: { projectId: project.id, name: project.name, headcount },
    constraints: {
      maxVendors,
      mustInclude,
      excludedFunctions: exclude.map((id) => ({ objectId: id, name: allFunctions.byId.get(id as never)?.definition.name ?? id })),
    },
    preferences: priorities,
    search: { outcome: result.outcome, claim: result.claim, explored: result.explored, setupsFound: result.candidates.length, frontierSize: result.frontier.length },
    functions: { needed: result.needed, uncoverable: result.uncoverable },
    dimensions: DECISION_DIMENSIONS,
    current: current
      ? {
          id: current.id,
          objectives: current.objectives,
          coverage: current.coverage,
          uncovered: current.uncovered,
          operatingProfitCents: currentProfit,
          beatenOnEveryCount: current.uncovered.length === 0 && result.frontier.some((c) => dominates(c.objectives, current.objectives)),
        }
      : null,
    alternatives,
    selected,
    unknowns,
    versions: {
      definition: ARCHITECTURE_DECISION_VERSION,
      evaluator: `architecture-optimizer@${OPTIMIZER_VERSION}`,
      catalog: catalogVersion,
      computedAt: now,
      economicsModel: ECONOMICS_MODEL_VERSION,
      decision: ARCHITECTURE_DECISION_VERSION,
    },
  };
}

/**
 * The stored form: the decision with alternatives capped, so a saved
 * scenario stays small. The selected setup and current state are kept whole.
 */
export function toStoredDecision(decision: ArchitectureDecision, maxAlternatives = 12): ArchitectureDecision {
  const keep = decision.alternatives.filter((a, i) => i < maxAlternatives || a.id === decision.selected?.id || a.isCurrent);
  return { ...decision, alternatives: keep };
}

/** Validation for decisions read back from storage. Structural, not a re-derivation. */
export const StoredArchitectureDecisionZ = z
  .object({
    kind: z.literal("architecture-decision"),
    version: z.string(),
    createdAt: z.string(),
    practice: z.object({ projectId: z.string(), name: z.string(), headcount: z.number() }),
    search: z.object({ outcome: z.string(), claim: z.string() }).passthrough(),
    alternatives: z.array(z.object({ id: z.string(), rank: z.number() }).passthrough()).max(60),
    selected: z.object({ id: z.string() }).passthrough().nullable(),
    versions: z.object({ catalog: z.string().optional(), evaluator: z.string() }).passthrough(),
  })
  .passthrough();
