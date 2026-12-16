/**
 * Practice economics — the practice against the salary it would replace.
 *
 * For a clinician leaving a salaried job, the question is not only what the
 * practice earns but when it pays what the job pays, and how much income is
 * missing until then. Everything here is read from the authoritative
 * engine's own figures (the owner's income target, break-even with that
 * target, and the monthly projection); nothing models money another way.
 *
 * Operating profit is before the owner's income tax, self-employment tax and
 * the benefits a job provides, so every surface states that a salary and an
 * owner's operating profit are not the same kind of money.
 */

import type { EconomicsFigures } from "./engine";

export interface SalaryComparison {
  /** The salary being compared with (the owner's income target). */
  targetAnnualCents: number;
  /** Operating profit at a full caseload minus the salary. */
  fullCaseloadGapCents: number;
  /** Delivered sessions a week at which operating profit equals the salary; null if never. */
  sessionsPerWeek: number | null;
  /** First projected month whose operating cash covers a month of the salary; null within the projection. */
  matchMonth: number | null;
  /**
   * Over the months before `matchMonth` (or the whole projection), a month's
   * salary minus what the practice leaves for the owner that month, never
   * below zero: the income to bridge while the caseload builds.
   */
  bridgeCents: number;
}

export function compareWithSalary(figures: EconomicsFigures): SalaryComparison | null {
  const target = figures.annual.ownerTarget;
  if (!target) return null;
  const monthly = target.targetCents / 12;
  const match = figures.monthly.find((m) => m.netCents >= monthly);
  const bridge = figures.monthly
    .filter((m) => !match || m.month < match.month)
    .reduce((t, m) => t + Math.max(0, monthly - Math.max(0, m.netCents)), 0);
  return {
    targetAnnualCents: target.targetCents,
    fullCaseloadGapCents: target.gapCents,
    sessionsPerWeek: figures.breakEven.withOwnerTarget?.sessionsPerWeek ?? null,
    matchMonth: match?.month ?? null,
    bridgeCents: Math.round(bridge),
  };
}
