/**
 * Golden cases for the practice economics engine.
 *
 * Expected values were worked out by hand (arithmetic shown in comments), not
 * by running the engine, so a regression in the engine cannot also rewrite
 * its own expectations.
 */

import { describe, expect, it } from "vitest";
import {
  computeEconomics,
  sensitivity,
  compareFigures,
  withAddedClinicians,
  clinicianHeadcount,
  exampleAssumptions,
  exampleAssumptionKeys,
  EconomicsAssumptionsZ,
  type EconomicsAssumptions,
  type EconomicsFigures,
  type TechnologyCost,
} from "..";

function complete(a: EconomicsAssumptions, tech?: TechnologyCost): EconomicsFigures {
  const result = computeEconomics(a, tech);
  if (result.status !== "complete") throw new Error(JSON.stringify(result.issues));
  return result.figures;
}

// --- Case A: solo, private pay, no ramp ------------------------------------
const soloA: EconomicsAssumptions = {
  modelVersion: "1.0.0",
  clinicians: [{ id: "owner", label: "You", count: 1, sessionsPerWeek: 20, weeksPerYear: 50, pay: { kind: "owner" } }],
  payers: [
    { id: "pp", label: "Private pay", kind: "private-pay", share: 1, ratePerSessionCents: 15_000, collectionRate: 1, paymentLagMonths: 0 },
  ],
  noShowRate: 0.1,
  lateFee: { cents: 5_000, collectedShare: 0.5 },
  billingServiceRate: null,
  cardProcessingRate: 0.03,
  fixedMonthly: { rent: 100_000, staff: null, malpractice: 5_000, marketing: null, other: null },
  startupCosts: [{ id: "x", label: "Setup", cents: 200_000 }],
  reserveMonths: 2,
  rampMonths: 0,
  startingCaseloadShare: 1,
  ownerTargetAnnualCents: 10_000_000,
  confirmed: ["clinicians", "payers"],
};
const techA: TechnologyCost = { knownMonthlyCents: 10_000, unpricedCount: 0, toolCount: 2 };

describe("case A: solo private-pay practice", () => {
  const f = complete(soloA, techA);

  it("counts sessions: 1 × 20 × 50 booked, 10% missed", () => {
    expect(f.volume.bookedPerYear).toBe(1000);
    expect(f.volume.deliveredPerYear).toBeCloseTo(900, 9);
    expect(f.volume.missedPerYear).toBeCloseTo(100, 9);
    expect(f.volume.deliveredPerWeek).toBeCloseTo(18, 9);
    expect(f.volume.averageWeeksPerYear).toBeCloseTo(50, 9);
  });

  it("revenue = 900 × $150 collected + 100 × $50 × 50% late fees", () => {
    expect(f.annual.billedCents).toBe(13_500_000);
    expect(f.annual.collectedCents).toBe(13_500_000);
    expect(f.annual.uncollectedCents).toBe(0);
    expect(f.annual.lateFeeCents).toBe(250_000);
    expect(f.annual.revenueCents).toBe(13_750_000);
  });

  it("expenses: 3% card processing, software $100/mo, rent $1,000/mo, malpractice $50/mo", () => {
    const byId = Object.fromEntries(f.annual.expenses.map((e) => [e.id, e.annualCents]));
    expect(byId["card-processing"]).toBe(412_500); // 3% × $137,500
    expect(byId["technology"]).toBe(120_000);
    expect(byId["rent"]).toBe(1_200_000);
    expect(byId["malpractice"]).toBe(60_000);
    expect(byId["staff"]).toBeUndefined(); // not entered: excluded, not $0
    expect(f.annual.variableCents).toBe(412_500);
    expect(f.annual.fixedCents).toBe(1_380_000);
    expect(f.annual.totalExpensesCents).toBe(1_792_500);
  });

  it("owner pay is not an expense: operating profit $119,575", () => {
    expect(f.annual.operatingProfitCents).toBe(11_957_500);
    expect(f.annual.operatingMargin).toBeCloseTo(11_957_500 / 13_750_000, 12);
    expect(f.annual.byClinician[0]).toMatchObject({ isOwner: true, payCents: 0 });
    expect(f.annual.ownerTarget).toEqual({ targetCents: 10_000_000, gapCents: 1_957_500 });
  });

  it("break-even: $13,800 fixed ÷ $148.19 contribution per session", () => {
    // contribution = (13,750,000 − 412,500) / 900
    expect(f.perSession!.contributionCents).toBeCloseTo(13_337_500 / 900, 9);
    expect(f.breakEven.sessionsPerYear).toBeCloseTo((1_380_000 * 900) / 13_337_500, 9);
    expect(f.breakEven.sessionsPerWeek).toBeCloseTo((1_380_000 * 900) / 13_337_500 / 50, 9);
    expect(f.breakEven.revenueCents).toBe(1_422_680);
    // With the owner's $100,000 target added to fixed costs.
    expect(f.breakEven.withOwnerTarget!.sessionsPerWeek).toBeCloseTo((11_380_000 * 900) / 13_337_500 / 50, 9);
  });

  it("cash flow is flat with no ramp: $11,458.33 in, $1,493.75 out each month", () => {
    expect(f.monthly).toHaveLength(24);
    expect(f.monthly[0]).toMatchObject({ cashInCents: 1_145_833, costsCents: 149_375, netCents: 996_458 });
    expect(f.monthly[23].cumulativeCents).toBe(996_458 * 24);
  });

  it("startup capital = one-time $2,000 + no shortfall + 2 months of fixed costs", () => {
    expect(f.startup.oneTimeCents).toBe(200_000);
    expect(f.startup.rampShortfallCents).toBe(0);
    expect(f.startup.reserveCents).toBe(230_000); // 2 × $13,800 / 12
    expect(f.startup.totalCents).toBe(430_000);
    expect(f.startup.firstPositiveMonth).toBe(1);
    expect(f.startup.paybackMonth).toBe(1);
  });

  it("tables add up: totals are sums of the rounded lines", () => {
    const sum = f.annual.expenses.reduce((t, e) => t + e.annualCents, 0);
    expect(sum).toBe(f.annual.totalExpensesCents);
    expect(f.annual.revenueCents - f.annual.totalExpensesCents).toBe(f.annual.operatingProfitCents);
  });
});

// --- Case B: group, insurance lag, ramp, three pay models ------------------
const groupB: EconomicsAssumptions = {
  modelVersion: "1.0.0",
  clinicians: [
    { id: "owner", label: "Owner", count: 1, sessionsPerWeek: 20, weeksPerYear: 48, pay: { kind: "owner" } },
    { id: "contractors", label: "Contractors", count: 2, sessionsPerWeek: 25, weeksPerYear: 48, pay: { kind: "percent-of-collections", rate: 0.6 } },
    { id: "employee", label: "Employed clinician", count: 1, sessionsPerWeek: 30, weeksPerYear: 48, pay: { kind: "salary", annualCents: 7_000_000, burdenRate: 0.1 } },
  ],
  payers: [
    { id: "pp", label: "Private pay", kind: "private-pay", share: 0.25, ratePerSessionCents: 20_000, collectionRate: 1, paymentLagMonths: 0 },
    { id: "ins", label: "Insurance", kind: "insurance", share: 0.75, ratePerSessionCents: 10_000, collectionRate: 0.9, paymentLagMonths: 2 },
  ],
  noShowRate: 0.05,
  lateFee: null,
  billingServiceRate: 0.05,
  cardProcessingRate: 0.03,
  fixedMonthly: { rent: 300_000, staff: 400_000, malpractice: null, marketing: 20_000, other: null },
  startupCosts: [],
  reserveMonths: 0,
  rampMonths: 4,
  startingCaseloadShare: 0.5,
  ownerTargetAnnualCents: null,
  confirmed: [],
};
const techB: TechnologyCost = { knownMonthlyCents: 50_000, unpricedCount: 1, toolCount: 3 };

describe("case B: group practice with insurance, ramp and mixed pay", () => {
  const f = complete(groupB, techB);

  it("volume: 4,800 booked, 4,560 delivered, 95 a week over 48 weeks", () => {
    expect(f.volume.bookedPerYear).toBe(4800);
    expect(f.volume.deliveredPerYear).toBeCloseTo(4560, 9);
    expect(f.volume.deliveredPerWeek).toBeCloseTo(95, 9);
    expect(f.volume.averageWeeksPerYear).toBeCloseTo(48, 9);
  });

  it("payers: 1,140 private at $200, 3,420 insurance at $100 × 90%", () => {
    expect(f.annual.byPayer).toEqual([
      expect.objectContaining({ id: "pp", billedCents: 22_800_000, collectedCents: 22_800_000 }),
      expect.objectContaining({ id: "ins", billedCents: 34_200_000, collectedCents: 30_780_000 }),
    ]);
    expect(f.annual.uncollectedCents).toBe(3_420_000); // reported, not also an expense
    expect(f.annual.revenueCents).toBe(53_580_000);
  });

  it("pay: contractors 60% of $267,900; salaried $70,000 + 10%", () => {
    const pay = Object.fromEntries(f.annual.byClinician.map((c) => [c.id, c]));
    expect(pay.contractors.collectedCents).toBe(26_790_000);
    expect(pay.contractors.payCents).toBe(16_074_000);
    expect(pay.employee.payCents).toBe(7_700_000);
    expect(pay.owner.payCents).toBe(0);
  });

  it("expenses and profit", () => {
    expect(f.annual.variableCents).toBe(16_074_000 + 1_539_000 + 684_000);
    expect(f.annual.fixedCents).toBe(7_700_000 + 600_000 + 3_600_000 + 4_800_000 + 240_000);
    expect(f.annual.operatingProfitCents).toBe(53_580_000 - 35_237_000);
  });

  it("break-even at the current mix: 45.6 sessions a week, 48% of capacity", () => {
    expect(f.perSession!.contributionCents).toBeCloseTo(7_737.5, 9);
    expect(f.breakEven.sessionsPerWeek).toBeCloseTo(16_940_000 / 7_737.5 / 48, 9);
    expect(f.breakEven.shareOfCapacity).toBeCloseTo(16_940_000 / 7_737.5 / 4560, 9);
  });

  it("ramp and a 2-month insurance lag create a $13,912.09 shortfall", () => {
    expect(f.monthly.slice(0, 4).map((m) => m.caseloadShare)).toEqual([0.5, 0.625, 0.75, 0.875]);
    expect(f.monthly[0]).toMatchObject({ cashInCents: 950_000, costsCents: 1_725_167, netCents: -775_167 });
    expect(f.monthly[1]).toMatchObject({ cashInCents: 1_187_500, costsCents: 1_803_542, netCents: -616_042 });
    expect(f.monthly[2]).toMatchObject({ cashInCents: 2_707_500, costsCents: 2_330_792, netCents: 376_708 });
    expect(f.monthly[3]).toMatchObject({ cashInCents: 3_265_625, costsCents: 2_521_385 });
    expect(f.startup.rampShortfallCents).toBe(1_391_209);
    expect(f.startup.firstPositiveMonth).toBe(3);
  });

  it("unpriced software stays unknown, never $0", () => {
    const result = computeEconomics(groupB, techB);
    if (result.status !== "complete") throw new Error();
    expect(result.excluded).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ key: "technology", label: "1 tool without a published price" }),
        expect.objectContaining({ key: "malpractice" }),
      ])
    );
  });
});

describe("validation and honesty rules", () => {
  it("rejects payer shares that do not add up to 100%", () => {
    const bad = { ...groupB, payers: groupB.payers.map((p) => ({ ...p, share: 0.4 })) };
    const result = computeEconomics(bad, techB);
    expect(result.status).toBe("invalid");
    if (result.status === "invalid") expect(result.issues[0].message).toContain("80%");
  });

  it("no sessions: no break-even rather than a division by zero", () => {
    const idle = { ...soloA, clinicians: [{ ...soloA.clinicians[0], sessionsPerWeek: 0 }] };
    const f = complete(idle, techA);
    expect(f.perSession).toBeNull();
    expect(f.breakEven.sessionsPerWeek).toBeNull();
    expect(f.annual.operatingMargin).toBeNull();
    expect(f.startup.paybackMonth).toBeNull();
  });

  it("negative contribution: break-even is null (never reached)", () => {
    const losing = {
      ...groupB,
      clinicians: groupB.clinicians.map((g) => ({ ...g, pay: { kind: "per-session" as const, cents: 50_000 } })),
    };
    expect(complete(losing, techB).breakEven.sessionsPerWeek).toBeNull();
  });

  it("is deterministic", () => {
    expect(computeEconomics(groupB, techB)).toEqual(computeEconomics(groupB, techB));
  });

  it("lists unconfirmed groups as examples, and not-entered costs only as excluded", () => {
    const keys = exampleAssumptionKeys(soloA);
    expect(keys).not.toContain("clinicians");
    expect(keys).not.toContain("staff"); // null → excluded, not an example
    expect(keys).toContain("attendance");
  });
});

describe("sensitivity", () => {
  it("re-runs the engine: the rate driver equals a recomputed model", () => {
    const drivers = sensitivity(soloA, techA);
    const rate = drivers.find((d) => d.id === "rate")!;
    const higher = complete(
      { ...soloA, payers: soloA.payers.map((p) => ({ ...p, ratePerSessionCents: 16_500 })) },
      techA
    );
    expect(rate.profitIfHigherCents).toBe(higher.annual.operatingProfitCents);
  });

  it("ranks drivers by swing, largest first", () => {
    const drivers = sensitivity(groupB, techB);
    for (let i = 1; i < drivers.length; i++) {
      expect(drivers[i - 1].swingCents).toBeGreaterThanOrEqual(drivers[i].swingCents);
    }
    expect(drivers.map((d) => d.id)).toContain("pay");
  });

  it("omits clinician pay for an owner-only practice", () => {
    expect(sensitivity(soloA, techA).map((d) => d.id)).not.toContain("pay");
  });
});

describe("counterfactual: add clinicians", () => {
  it("grows the first non-owner group and reports what changed", () => {
    const variant = withAddedClinicians(groupB, 2, { sessionsPerWeek: 25, weeksPerYear: 46, splitRate: 0.6 });
    expect(clinicianHeadcount(variant)).toBe(6);
    const deltas = compareFigures(complete(groupB, techB), complete(variant, techB));
    const revenue = deltas.find((d) => d.id === "revenue")!;
    // 2 more contractors × 25 × 48 × 95% × $117.50 collected per session
    expect(revenue.delta).toBe(Math.round(2 * 25 * 48 * 0.95 * 11_750));
    expect(deltas.find((d) => d.id === "software")!.delta).toBe(0); // caller reprices seats
  });

  it("adds a contractor group when the practice has only owners", () => {
    const variant = withAddedClinicians(soloA, 1, { sessionsPerWeek: 22, weeksPerYear: 46, splitRate: 0.55 });
    expect(variant.clinicians).toHaveLength(2);
    expect(variant.clinicians[1].pay).toEqual({ kind: "percent-of-collections", rate: 0.55 });
  });
});

describe("example starting values", () => {
  it("are valid, complete and flagged as examples for every profile shape", () => {
    for (const payment of ["cash", "insurance", "both"] as const) {
      for (const delivery of ["in-person", "hybrid", "telehealth"] as const) {
        const a = exampleAssumptions({ roles: ["therapist"], states: [], services: [], size: "2-5", payment, delivery, stage: "new" });
        expect(EconomicsAssumptionsZ.safeParse(a).success).toBe(true);
        const result = computeEconomics(a, techA);
        expect(result.status).toBe("complete");
        if (result.status === "complete") expect(result.examples.length).toBeGreaterThan(0);
      }
    }
  });

  it("telehealth-only practices start with $0 rent (stated), not 'not entered'", () => {
    const a = exampleAssumptions({ roles: ["therapist"], states: [], services: [], size: "solo", payment: "cash", delivery: "telehealth" });
    expect(a.fixedMonthly.rent).toBe(0);
  });
});
