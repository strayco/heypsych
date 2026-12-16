/**
 * Practice economics — the practice against the salary it would replace.
 *
 * For a clinician leaving a salaried job, the question is not what the
 * practice earns in a good month but when it has paid for itself against the
 * job (its setup costs and every month of salary given up, each dollar
 * counted once) and how much savings that takes. Everything here is read from the authoritative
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
   * below zero. It does not count the setup costs, which the same early cash
   * also repays; for the cash a clinician actually needs, use
   * `savingsNeededCents`.
   */
  bridgeCents: number;
  /**
   * First month the practice's cumulative operating cash, after its one-time
   * setup costs, has caught up with the salary the job would have paid over
   * the same months: when leaving has paid for itself, before tax. Null when
   * that does not happen within the projection.
   */
  levelMonth: number | null;
  /**
   * The most the clinician would be behind staying in the job at any point
   * (the salary not earned plus the setup costs, less what the practice has
   * brought in), counting each dollar once.
   */
  peakGapCents: number;
  /** `peakGapCents` plus the reserve held back: the savings that keep their income level until `levelMonth`. */
  savingsNeededCents: number;
}

export function compareWithSalary(figures: EconomicsFigures): SalaryComparison | null {
  const target = figures.annual.ownerTarget;
  if (!target) return null;
  const monthly = target.targetCents / 12;
  const match = figures.monthly.find((m) => m.netCents >= monthly);
  const bridge = figures.monthly
    .filter((m) => !match || m.month < match.month)
    .reduce((t, m) => t + Math.max(0, monthly - Math.max(0, m.netCents)), 0);
  // Each dollar once: the setup costs are spent at opening, every month the
  // practice's operating cash comes in, and a month's salary is what staying
  // would have paid. The gap is how far behind the job the clinician is.
  let cumulative = -figures.startup.oneTimeCents;
  let peak = figures.startup.oneTimeCents;
  let level: number | null = null;
  for (const m of figures.monthly) {
    cumulative += m.netCents;
    const gap = m.month * monthly - cumulative;
    if (gap > peak) peak = gap;
    if (level === null && gap <= 0) level = m.month;
  }
  return {
    targetAnnualCents: target.targetCents,
    fullCaseloadGapCents: target.gapCents,
    sessionsPerWeek: figures.breakEven.withOwnerTarget?.sessionsPerWeek ?? null,
    matchMonth: match?.month ?? null,
    bridgeCents: Math.round(bridge),
    levelMonth: level,
    peakGapCents: Math.round(Math.max(0, peak)),
    savingsNeededCents: Math.round(Math.max(0, peak) + figures.startup.reserveCents),
  };
}
