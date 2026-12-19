/**
 * Architecture moves: the changes a clinician can make to their practice's
 * architecture, each expressed as the practice it would become.
 *
 * Every move is computed by the existing engines: product sets are evaluated
 * by the architecture optimizer (`evaluateProductSet`, `optimizeArchitecture`)
 * and turned into assignments by `assignmentsForSetup`, so a move never
 * claims coverage the catalog does not support. The consequences of a move
 * are the derived practice model (cost engine, economics engine) of the
 * proposed project against the current one. Nothing here prices, ranks or
 * models money itself.
 */

import { isCapabilityApplicable, profileToFingerprint } from "../adapters/profile-to-fingerprint";
import {
  assignmentsForSetup,
  EQUAL_PRIORITIES,
  evaluateProductSet,
  neededFunctions,
  optimizeArchitecture,
  rankByPriorities,
  type ArchitectureCandidate,
  type OptimizerProduct,
} from "../engines/architecture-optimizer";
import type { CapabilityId } from "../schemas/lifecycle";
import type { PracticeProject, ToolAssignment } from "../schemas/practice-project";
import type { ProductArchitectureMetadata } from "../schemas/product-metadata";
import type { DerivedPracticeModel } from "./practice-model";
import type { ArchitectProductDisplay } from "./architect-product-service";
import { assumptionsFor, clinicianHeadcount } from "@/domains/practice-economics/bridge";
import { compareFigures } from "@/domains/practice-economics";
import type { ArchitectureDecision } from "@/domains/decision/architecture-decision";
import { WORLD_OBJECTS } from "../world/object-registry";
import { derivePracticeMap } from "../world/practice-map";

export interface MoveContext {
  metadataMap: Map<string, ProductArchitectureMetadata>;
  displayMap: Map<string, ArchitectProductDisplay>;
}

export interface ArchitectureMove {
  id: string;
  kind: "replace" | "remove" | "version" | "compose";
  /** Short label, e.g. "Replace with SimplePractice". */
  label: string;
  /** Product slugs the move brings in and takes out. */
  adds: string[];
  removes: string[];
  /** The practice as it would be. */
  project: PracticeProject;
}

function productsOf(ctx: MoveContext): OptimizerProduct[] {
  return [...ctx.metadataMap.entries()].map(([slug, metadata]) => ({
    metadata,
    name: ctx.displayMap.get(slug)?.name ?? slug,
    tagline: ctx.displayMap.get(slug)?.tagline,
  }));
}

function fingerprintFor(project: PracticeProject) {
  const headcount = clinicianHeadcount(assumptionsFor(project));
  return profileToFingerprint({ ...project.profile, providerCount: headcount });
}

const currentSlugs = (project: PracticeProject) => [...new Set(project.assignments.map((a) => a.productSlug))];

/**
 * The practice using exactly these products, each bound to what it is best
 * placed to carry. Products that would carry nothing are dropped by the
 * optimizer's assignment, which is itself a finding (redundant spend).
 */
export function withProductSet(project: PracticeProject, ctx: MoveContext, slugs: string[], now: string): PracticeProject {
  const candidate = evaluateProductSet({ project, fingerprint: fingerprintFor(project), products: productsOf(ctx) }, slugs);
  return { ...project, assignments: assignmentsForSetup(candidate, now) };
}

function moveFromCandidate(project: PracticeProject, candidate: ArchitectureCandidate, now: string, kind: ArchitectureMove["kind"], label: string): ArchitectureMove {
  const before = new Set(currentSlugs(project));
  const assignments: ToolAssignment[] = assignmentsForSetup(candidate, now);
  const after = new Set(assignments.map((a) => a.productSlug));
  return {
    id: `${kind}:${candidate.id}`,
    kind,
    label,
    adds: [...after].filter((s) => !before.has(s)),
    removes: [...before].filter((s) => !after.has(s)),
    project: { ...project, assignments },
  };
}

/**
 * Ways to replace one product while keeping the rest: the optimizer runs
 * with every other current product as a hard constraint, and the best
 * complete setups that do not contain `slug` are the replacements. The last
 * option is always removing it outright, so the gap it leaves is visible.
 */
export function replacementMoves(project: PracticeProject, ctx: MoveContext, slug: string, now: string, limit = 4): ArchitectureMove[] {
  const others = currentSlugs(project).filter((s) => s !== slug);
  const fingerprint = fingerprintFor(project);
  const products = productsOf(ctx).filter((p) => p.metadata.productSlug !== slug);
  const name = (s: string) => ctx.displayMap.get(s)?.name ?? s;
  const result = optimizeArchitecture({ project, fingerprint, products, mustInclude: others, maxVendors: Math.min(6, others.length + 2) });
  const ranked = rankByPriorities(result.frontier.length ? result.frontier : result.candidates, EQUAL_PRIORITIES);
  const moves: ArchitectureMove[] = [];
  const seen = new Set<string>();
  for (const c of ranked) {
    const move = moveFromCandidate(project, c, now, "replace", "");
    const key = move.adds.slice().sort().join("+");
    if (move.adds.length === 0 || seen.has(key)) continue;
    seen.add(key);
    move.label = `Replace with ${move.adds.map(name).join(" + ")}`;
    moves.push(move);
    if (moves.length >= limit) break;
  }

  const without = withProductSet(project, ctx, others, now);
  moves.push({
    id: `remove:${slug}`,
    kind: "remove",
    label: `Remove ${name(slug)}`,
    adds: [],
    removes: currentSlugs(project).filter((s) => !without.assignments.some((a) => a.productSlug === s)),
    project: without,
  });
  return moves;
}

/**
 * Compose the practice: the optimizer's best-balanced complete setup, placed
 * as suggestions (the clinician did not choose them one by one).
 */
export function composeMove(project: PracticeProject, ctx: MoveContext, now: string): ArchitectureMove | null {
  const result = optimizeArchitecture({ project: { ...project, assignments: [] }, fingerprint: fingerprintFor(project), products: productsOf(ctx) });
  const top = rankByPriorities(result.frontier, EQUAL_PRIORITIES)[0];
  if (!top) return null;
  const move = moveFromCandidate(project, top, now, "compose", "Composed for this practice");
  move.project = { ...move.project, assignments: move.project.assignments.map((a) => ({ ...a, suggested: true })) };
  return move;
}

/**
 * The parts of the work still open, by the practice map's one rule: every
 * needed part of a function nothing does, and the parts that matter missing
 * from one partly covered. Coding help in a private-pay practice is not
 * among them, so no tool is ever added for it.
 */
function openParts(project: PracticeProject, ctx: MoveContext): Set<CapabilityId> {
  const decided = new Set(project.decisions.map((d) => d.capabilityId as string));
  return new Set(
    derivePracticeMap(project, ctx.metadataMap).stations.flatMap((s) =>
      s.state === "open" ? WORLD_OBJECTS[s.objectId].capabilityIds.filter((c) => isCapabilityApplicable(c, project.profile) && !decided.has(c)) : s.missingCapabilityIds
    )
  );
}

/**
 * Carry what is open while keeping every product already in the practice:
 * the optimizer with the current products as a hard constraint. `only`
 * limits it to some functions (those a change has just opened), leaving
 * anything open before as it was. A product brought in takes only open
 * parts (`openParts`), never a part merely useful here.
 */
export function fillOpenMove(project: PracticeProject, ctx: MoveContext, now: string, only?: string[]): ArchitectureMove | null {
  const open = openParts(project, ctx);
  if (open.size === 0) return null;
  const keep = currentSlugs(project);
  const result = optimizeArchitecture({
    project,
    fingerprint: fingerprintFor(project),
    products: productsOf(ctx),
    mustInclude: keep,
    maxVendors: Math.min(7, keep.length + 3),
    exclude: only ? neededFunctions(project).map((f) => f.objectId).filter((id) => !only.includes(id)) : undefined,
  });
  const ranked = rankByPriorities(result.frontier, EQUAL_PRIORITIES);
  // Every current product keeps exactly what it carries; a product brought
  // in takes only work nothing carries now. (Rebinding the whole setup would
  // let a newcomer that also does a current product's job push it out.)
  const carried = new Set(project.assignments.flatMap((a) => a.capabilityIds));
  for (const c of ranked) {
    const additions = assignmentsForSetup(c, now)
      .filter((a) => !keep.includes(a.productSlug))
      .map((a) => ({ ...a, capabilityIds: a.capabilityIds.filter((id) => !carried.has(id) && open.has(id)) }))
      .filter((a) => a.capabilityIds.length > 0);
    if (additions.length === 0) continue;
    const name = (s: string) => ctx.displayMap.get(s)?.name ?? s;
    const adds = additions.map((a) => a.productSlug);
    return {
      id: `compose:${c.id}`,
      kind: "compose",
      label: `Add ${adds.map(name).join(" + ")} for what is open`,
      adds,
      removes: [],
      project: { ...project, assignments: [...project.assignments, ...additions] },
    };
  }
  return null;
}

/** A complete setup from the decision artifact as a move. */
export function versionMove(
  project: PracticeProject,
  ctx: MoveContext,
  decision: ArchitectureDecision,
  alternativeId: string,
  label: string,
  now: string
): ArchitectureMove | null {
  const alt = decision.alternatives.find((a) => a.id === alternativeId);
  if (!alt) return null;
  // The same evaluation the decision used for this setup (same products,
  // nothing left out), bound to what each product carries.
  const next = withProductSet(project, ctx, alt.products.map((p) => p.slug), now);
  const before = new Set(currentSlugs(project));
  const after = new Set(next.assignments.map((a) => a.productSlug));
  return {
    id: `version:${alt.id}`,
    kind: "version",
    label,
    adds: [...after].filter((s) => !before.has(s)),
    removes: [...before].filter((s) => !after.has(s)),
    project: next,
  };
}

export interface PracticeVersion {
  alternativeId: string;
  /** What this version is best at, from the optimizer's own labels. */
  label: string;
  isCurrent: boolean;
  products: { slug: string; name: string }[];
}

/**
 * A small set of genuinely distinct complete setups: the top-ranked one and
 * each setup the optimizer marked best on one objective, without repeats.
 * Nothing is invented: when one setup is best on everything, one is shown.
 */
export function practiceVersions(decision: ArchitectureDecision, max = 4): PracticeVersion[] {
  const out: PracticeVersion[] = [];
  const add = (id: string, label: string) => {
    if (out.some((v) => v.alternativeId === id) || out.length >= max) return;
    const alt = decision.alternatives.find((a) => a.id === id);
    if (!alt) return;
    out.push({ alternativeId: id, label, isCurrent: alt.isCurrent, products: alt.products.map((p) => ({ slug: p.slug, name: p.name })) });
  };
  const top = decision.alternatives[0];
  if (top) add(top.id, top.labels[0] ?? "Best balance");
  for (const wanted of ["Fewest vendors", "Lowest cost", "Deepest coverage", "Best fit"]) {
    const alt = decision.alternatives.find((a) => a.labels.includes(wanted));
    if (alt) add(alt.id, wanted);
  }
  return out;
}

// ============================================================================
// CONSEQUENCES
// ============================================================================

export interface MoveConsequences {
  softwareDeltaCents: number;
  /** Tools without a published price, before and after. */
  unpricedBefore: number;
  unpricedAfter: number;
  vendorsBefore: number;
  vendorsAfter: number;
  /** Operating profit per year, before and after; null when the model cannot run. */
  profitBefore: number | null;
  profitAfter: number | null;
  breakEvenBefore: number | null;
  breakEvenAfter: number | null;
}

/** The difference between two derived models, read from the engines' own figures. */
export function consequencesOf(before: DerivedPracticeModel, after: DerivedPracticeModel): MoveConsequences {
  const b = before.economics.status === "complete" ? before.economics.figures : null;
  const a = after.economics.status === "complete" ? after.economics.figures : null;
  const delta = b && a ? compareFigures(b, a) : null;
  const get = (id: string, side: "base" | "variant") => delta?.find((d) => d.id === id)?.[side] ?? null;
  return {
    softwareDeltaCents: after.cost.knownMonthlyCents - before.cost.knownMonthlyCents,
    unpricedBefore: before.cost.unknownCount + before.cost.quoteCount,
    unpricedAfter: after.cost.unknownCount + after.cost.quoteCount,
    vendorsBefore: before.cost.lines.length,
    vendorsAfter: after.cost.lines.length,
    profitBefore: b ? b.annual.operatingProfitCents : null,
    profitAfter: a ? a.annual.operatingProfitCents : null,
    breakEvenBefore: get("break-even", "base"),
    breakEvenAfter: get("break-even", "variant"),
  };
}
