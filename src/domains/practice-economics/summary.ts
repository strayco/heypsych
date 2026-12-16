/**
 * Practice economics — figures read across the monthly projection.
 *
 * A year at a full caseload is what a practice earns once it is full; the
 * first year is what it earns while it fills. Both come from the engine's
 * own projection; this only adds its months together.
 */

import type { EconomicsFigures } from "./engine";

/** Operating cash over the first twelve projected months: cash in minus costs, before the owner is paid and before one-time setup costs. */
export function firstYearOperatingCash(figures: EconomicsFigures): number {
  return figures.monthly.filter((m) => m.month <= 12).reduce((t, m) => t + m.netCents, 0);
}

/** Pay to clinicians other than the owners, a year at a full caseload. */
export function clinicianPayCents(figures: EconomicsFigures): number {
  return figures.annual.byClinician.filter((c) => !c.isOwner).reduce((t, c) => t + c.payCents, 0);
}
