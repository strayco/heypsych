/**
 * Practice economics — sensitivity and counterfactuals.
 *
 * Both re-run the authoritative engine on modified assumptions. Nothing here
 * estimates a number another way, so a "what if" can never disagree with the
 * model it is a variation of.
 */

import { computeEconomics, type EconomicsFigures, type TechnologyCost } from "./engine";
import type { EconomicsAssumptions } from "./schema";

const clamp01 = (n: number) => Math.min(1, Math.max(0, n));

export interface SensitivityDriver {
  id: string;
  label: string;
  /** What the downward and upward moves are, in words. */
  lowerChange: string;
  higherChange: string;
  /** Operating profit when the input moves down / up. */
  profitIfLowerCents: number;
  profitIfHigherCents: number;
  /** Largest absolute change in operating profit either way. */
  swingCents: number;
}

interface DriverDef {
  id: string;
  label: string;
  lowerChange: string;
  higherChange: string;
  applies: (a: EconomicsAssumptions, tech: TechnologyCost) => boolean;
  apply: (a: EconomicsAssumptions, tech: TechnologyCost, direction: -1 | 1) => [EconomicsAssumptions, TechnologyCost];
}

const scaleFixed = (a: EconomicsAssumptions, factor: number): EconomicsAssumptions => ({
  ...a,
  fixedMonthly: Object.fromEntries(
    Object.entries(a.fixedMonthly).map(([k, v]) => [k, v === null ? null : Math.round(v * factor)])
  ) as EconomicsAssumptions["fixedMonthly"],
});

const DRIVERS: DriverDef[] = [
  {
    id: "sessions",
    label: "Sessions per week",
    lowerChange: "10% fewer sessions",
    higherChange: "10% more sessions",
    applies: () => true,
    apply: (a, tech, d) => [
      { ...a, clinicians: a.clinicians.map((g) => ({ ...g, sessionsPerWeek: g.sessionsPerWeek * (1 + 0.1 * d) })) },
      tech,
    ],
  },
  {
    id: "rate",
    label: "Fee or allowed amount per session",
    lowerChange: "10% lower",
    higherChange: "10% higher",
    applies: () => true,
    apply: (a, tech, d) => [
      { ...a, payers: a.payers.map((p) => ({ ...p, ratePerSessionCents: Math.round(p.ratePerSessionCents * (1 + 0.1 * d)) })) },
      tech,
    ],
  },
  {
    id: "collection",
    label: "Collection rate",
    lowerChange: "5 points lower",
    higherChange: "5 points higher (capped at 100%)",
    applies: () => true,
    apply: (a, tech, d) => [
      { ...a, payers: a.payers.map((p) => ({ ...p, collectionRate: clamp01(p.collectionRate + 0.05 * d) })) },
      tech,
    ],
  },
  {
    id: "no-show",
    label: "No-show and late-cancellation rate",
    lowerChange: "5 points lower",
    higherChange: "5 points higher",
    applies: () => true,
    apply: (a, tech, d) => [{ ...a, noShowRate: clamp01(a.noShowRate + 0.05 * d) }, tech],
  },
  {
    id: "fixed",
    label: "Fixed costs (software, rent, staff and other)",
    lowerChange: "10% lower",
    higherChange: "10% higher",
    applies: (a, tech) => tech.knownMonthlyCents > 0 || Object.values(a.fixedMonthly).some((v) => v !== null && v > 0),
    apply: (a, tech, d) => [
      scaleFixed(a, 1 + 0.1 * d),
      { ...tech, knownMonthlyCents: Math.round(tech.knownMonthlyCents * (1 + 0.1 * d)) },
    ],
  },
  {
    id: "pay",
    label: "Clinician pay",
    lowerChange: "10% lower",
    higherChange: "10% higher",
    applies: (a) => a.clinicians.some((g) => g.pay.kind !== "owner"),
    apply: (a, tech, d) => [
      {
        ...a,
        clinicians: a.clinicians.map((g) => {
          const f = 1 + 0.1 * d;
          switch (g.pay.kind) {
            case "percent-of-collections":
              return { ...g, pay: { ...g.pay, rate: clamp01(g.pay.rate * f) } };
            case "per-session":
              return { ...g, pay: { ...g.pay, cents: Math.round(g.pay.cents * f) } };
            case "salary":
              return { ...g, pay: { ...g.pay, annualCents: Math.round(g.pay.annualCents * f) } };
            default:
              return g;
          }
        }),
      },
      tech,
    ],
  },
];

function profitOf(a: EconomicsAssumptions, tech: TechnologyCost): number | null {
  const result = computeEconomics(a, tech);
  return result.status === "complete" ? result.figures.annual.operatingProfitCents : null;
}

/** Drivers ranked by how much they move annual operating profit. */
export function sensitivity(a: EconomicsAssumptions, tech: TechnologyCost): SensitivityDriver[] {
  const base = profitOf(a, tech);
  if (base === null) return [];
  const drivers: SensitivityDriver[] = [];
  for (const def of DRIVERS) {
    if (!def.applies(a, tech)) continue;
    const lower = profitOf(...def.apply(a, tech, -1));
    const higher = profitOf(...def.apply(a, tech, 1));
    if (lower === null || higher === null) continue;
    drivers.push({
      id: def.id,
      label: def.label,
      lowerChange: def.lowerChange,
      higherChange: def.higherChange,
      profitIfLowerCents: lower,
      profitIfHigherCents: higher,
      swingCents: Math.max(Math.abs(lower - base), Math.abs(higher - base)),
    });
  }
  // Stable: ties keep definition order.
  return drivers
    .map((d, i) => ({ d, i }))
    .sort((x, y) => y.d.swingCents - x.d.swingCents || x.i - y.i)
    .map(({ d }) => d);
}

// ============================================================================
// SCENARIO COMPARISON
// ============================================================================

export interface MetricDelta {
  id: string;
  label: string;
  unit: "cents" | "sessions" | "share" | "month";
  base: number | null;
  variant: number | null;
  /** variant − base; null when either side is unknown. */
  delta: number | null;
}

/** What changes, and what does not, between two complete runs. */
export function compareFigures(base: EconomicsFigures, variant: EconomicsFigures): MetricDelta[] {
  const pick = (
    id: string,
    label: string,
    unit: MetricDelta["unit"],
    get: (f: EconomicsFigures) => number | null
  ): MetricDelta => {
    const b = get(base);
    const v = get(variant);
    return { id, label, unit, base: b, variant: v, delta: b !== null && v !== null ? v - b : null };
  };
  return [
    pick("revenue", "Annual revenue", "cents", (f) => f.annual.revenueCents),
    pick("expenses", "Annual expenses", "cents", (f) => f.annual.totalExpensesCents),
    pick("software", "Practice software per month", "cents", (f) => f.technology.knownMonthlyCents),
    pick("profit", "Operating profit", "cents", (f) => f.annual.operatingProfitCents),
    pick("margin", "Operating margin", "share", (f) => f.annual.operatingMargin),
    pick("break-even", "Break-even sessions per week", "sessions", (f) => f.breakEven.sessionsPerWeek),
    pick("startup", "Startup capital", "cents", (f) => f.startup.totalCents),
    pick("payback", "Payback month", "month", (f) => f.startup.paybackMonth),
  ];
}

/**
 * Add clinicians to the practice. New clinicians copy the first non-owner
 * group's pay and caseload; with none, they are contractors on a split the
 * caller must supply. Returns new assumptions; the caller recomputes the
 * technology cost for the new headcount (per-seat pricing changes).
 */
export function withAddedClinicians(
  a: EconomicsAssumptions,
  count: number,
  fallback: { sessionsPerWeek: number; weeksPerYear: number; splitRate: number }
): EconomicsAssumptions {
  const template = a.clinicians.find((g) => g.pay.kind !== "owner");
  if (template) {
    return {
      ...a,
      clinicians: a.clinicians.map((g) => (g.id === template.id ? { ...g, count: g.count + count } : g)),
    };
  }
  return {
    ...a,
    clinicians: [
      ...a.clinicians,
      {
        id: "added",
        label: "Added clinicians",
        count,
        sessionsPerWeek: fallback.sessionsPerWeek,
        weeksPerYear: fallback.weeksPerYear,
        pay: { kind: "percent-of-collections", rate: fallback.splitRate },
      },
    ],
  };
}

/** Total clinicians across groups: the headcount software is priced for. */
export function clinicianHeadcount(a: EconomicsAssumptions): number {
  return a.clinicians.reduce((t, g) => t + g.count, 0);
}
