/**
 * Practice economics: the conditions under which a version of the practice
 * would earn a given operating profit at a full caseload.
 *
 * For a clinician weighing insurance: at the same caseload, what would
 * insurers need to allow per session, or how many sessions would the
 * practice need to hold, for it to earn what it does now? Both answers come
 * from the authoritative engine: operating profit is affine in an insurer's
 * allowed amount (every cost that moves with it moves in proportion to
 * collections) and in the caseload (every cost that moves with sessions or
 * collections scales with it; fixed costs do not), so two runs of
 * `computeEconomics` give the exact condition. They are conditions, not
 * predictions: nothing here says a rate or a caseload is reachable.
 */

import { computeEconomics, type TechnologyCost } from "./engine";
import type { EconomicsAssumptions } from "./schema";

export interface MatchConditions {
  /**
   * The allowed amount per session, for the practice's insurance payer, at
   * which operating profit equals the target with everything else as
   * entered. Null without an insurance payer, or when no rate reaches it.
   */
  insuranceRateCents: number | null;
  /**
   * Held sessions a week across the practice, every clinician's caseload
   * scaled alike, at which operating profit equals the target. Null when no
   * caseload reaches it.
   */
  heldSessionsPerWeek: number | null;
  /** Held sessions a week now, for comparison. */
  heldSessionsNow: number | null;
}

const profitOf = (a: EconomicsAssumptions, tech: TechnologyCost): number | null => {
  const r = computeEconomics(a, tech);
  return r.status === "complete" ? r.figures.annual.operatingProfitCents : null;
};

export function conditionsToMatch(a: EconomicsAssumptions, tech: TechnologyCost, targetProfitCents: number): MatchConditions {
  const base = computeEconomics(a, tech);
  if (base.status !== "complete") return { insuranceRateCents: null, heldSessionsPerWeek: null, heldSessionsNow: null };
  const p0 = base.figures.annual.operatingProfitCents;
  const heldNow = base.figures.volume.deliveredPerWeek;

  // The insurer's allowed amount.
  let insuranceRateCents: number | null = null;
  const i = a.payers.findIndex((p) => p.kind === "insurance" && p.share > 0);
  if (i >= 0) {
    const r0 = a.payers[i].ratePerSessionCents;
    const step = 10_000;
    const p1 = profitOf({ ...a, payers: a.payers.map((p, j) => (j === i ? { ...p, ratePerSessionCents: r0 + step } : p)) }, tech);
    if (p1 !== null && p1 > p0) {
      const rate = r0 + ((targetProfitCents - p0) * step) / (p1 - p0);
      insuranceRateCents = rate >= 0 ? Math.round(rate / 100) * 100 : null;
    }
  }

  // The caseload, every clinician scaled alike.
  let heldSessionsPerWeek: number | null = null;
  const k1 = 0.9;
  const p1 = profitOf({ ...a, clinicians: a.clinicians.map((g) => ({ ...g, sessionsPerWeek: g.sessionsPerWeek * k1 })) }, tech);
  if (p1 !== null && p0 > p1) {
    const k = 1 + ((targetProfitCents - p0) * (1 - k1)) / (p0 - p1);
    heldSessionsPerWeek = k > 0 ? Math.round(heldNow * k * 10) / 10 : null;
  }

  return { insuranceRateCents, heldSessionsPerWeek, heldSessionsNow: heldNow };
}
