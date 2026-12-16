/**
 * How a practice becomes another version of itself.
 *
 * When the practice's shape changes (how it is paid, where it sees clients,
 * who is in it, what it offers), three things follow, all natively:
 * - the work it needs, from the relevance engine (`isCapabilityApplicable`);
 * - its numbers: example values follow the new shape, values the clinician
 *   set stay exactly as they are (`followProfile`);
 * - its tools. A setup HeyPsych composed is recomposed for the new shape by
 *   the architecture optimizer. Tools the clinician chose stay, bound only
 *   to work still needed (a tool left carrying nothing is dropped, which is
 *   itself a finding), and anything newly open is carried by additions the
 *   optimizer picks while keeping them.
 *
 * Nothing here prices, ranks or models money.
 */

import { isCapabilityApplicable } from "../adapters/profile-to-fingerprint";
import type { PracticeProfile, PracticeProject } from "../schemas/practice-project";
import { composeMove, fillOpenMove, type MoveContext } from "../services/architecture-moves";
import { deriveWorldState } from "../world/world-state";
import { reconcileCoverage } from "../world/coverage";
import type { CapabilityId } from "../schemas/lifecycle";
import { followProfile } from "@/domains/practice-economics/examples";

export interface TransitionOptions {
  /** Whether HeyPsych may compose and fill tools (the live draft flag). */
  compose: boolean;
  now: string;
  /**
   * Keep every current tool, suggested or chosen: a "what if" about the
   * practice (how it is paid, who works there) changes only that, and fills
   * only the work it opens. Changing tools is its own what-if.
   */
  keepTools?: boolean;
}

/** The practice with a different profile, its numbers and tools following. */
export function withProfile(project: PracticeProject, profile: PracticeProfile, ctx: MoveContext, opts: TransitionOptions): PracticeProject {
  const next: PracticeProject = {
    ...project,
    profile,
    economics: project.economics ? followProfile(project.economics, profile) : undefined,
  };
  return withToolsFollowingWork(next, ctx, opts, project);
}

const openFunctions = (p: PracticeProject) =>
  new Set(deriveWorldState(p).objects.filter((o) => o.state === "unconfigured" && !o.definition.isExternal).map((o) => o.definition.objectId as string));

/**
 * `previous`, when given, is the practice before the change: chosen tools
 * are then filled only for work the change opened, never for work that was
 * already open (that is its own change, "covered what is open").
 */
export function withToolsFollowingWork(next: PracticeProject, ctx: MoveContext, opts: TransitionOptions, previous?: PracticeProject): PracticeProject {
  const chosen = opts.keepTools ? next.assignments : next.assignments.filter((a) => !a.suggested);
  if (chosen.length === 0) {
    if (!opts.compose) return next;
    const move = composeMove(next, ctx, opts.now);
    return move ? move.project : { ...next, assignments: [] };
  }
  // A chosen tool keeps what it still does here; one left doing only work
  // that is now optional stays as it is (the clinician chose it and pays for
  // it). Then every kept tool takes on newly needed work it already does,
  // exactly as automatic coverage would on the next load.
  const pruned = chosen.map((a) => {
    const caps = a.capabilityIds.filter((c) => isCapabilityApplicable(c, next.profile));
    return caps.length ? { ...a, capabilityIds: caps } : a;
  });
  const needed = new Set<CapabilityId>(
    deriveWorldState({ ...next, assignments: pruned })
      .objects.filter((o) => !o.definition.isExternal)
      .flatMap((o) => o.definition.capabilityIds.filter((c) => isCapabilityApplicable(c, next.profile)))
  );
  const extensions = reconcileCoverage({ ...next, assignments: pruned }, ctx.metadataMap, needed);
  const kept = pruned.map((a) => {
    const more = extensions.find((e) => e.productSlug === a.productSlug)?.capabilityIds ?? [];
    return more.length ? { ...a, capabilityIds: [...a.capabilityIds, ...more] } : a;
  });
  const base: PracticeProject = { ...next, assignments: kept };
  if (!opts.compose) return base;
  const openBefore = previous ? openFunctions(previous) : null;
  const newlyOpen = openBefore ? [...openFunctions(base)].filter((id) => !openBefore.has(id)) : undefined;
  if (newlyOpen && newlyOpen.length === 0) return base;
  const fill = fillOpenMove(base, ctx, opts.now, newlyOpen);
  if (!fill) return base;
  const keptSlugs = new Set(kept.map((a) => a.productSlug));
  return {
    ...fill.project,
    assignments: fill.project.assignments.map((a) => (keptSlugs.has(a.productSlug) ? a : { ...a, suggested: true })),
  };
}
