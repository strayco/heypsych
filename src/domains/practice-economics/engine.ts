/**
 * Practice economics — the authoritative calculation.
 *
 * Pure and deterministic: the same assumptions and technology cost always
 * produce the same result. No dates, randomness, storage or network. The UI,
 * the Launch Blueprint and any future API call this function; nothing else
 * computes practice money.
 *
 * Definitions (also printed in the Blueprint's methodology):
 * - Booked sessions = clinicians × sessions per week × working weeks.
 * - Delivered sessions = booked × (1 − no-show rate). Missed sessions earn
 *   nothing except a collected late fee.
 * - Billed = delivered sessions × fee or allowed amount, per payer.
 * - Collected = billed × collection rate. The uncollected part is reported
 *   but is not also counted as an expense (no double counting).
 * - Revenue = collected + late fees collected.
 * - Owner pay is not an expense. Operating profit is what is left for the
 *   owners before they pay themselves and before income tax.
 * - Variable costs move with sessions or collections (clinician splits and
 *   per-session pay, billing service, card processing). Fixed costs do not
 *   (technology, rent, staff, malpractice, marketing, other, salaries).
 * - Break-even = fixed costs ÷ contribution per delivered session, at the
 *   current payer and clinician mix.
 *
 * Money is computed in cents and each reported line is rounded to a whole
 * cent; totals are sums of the rounded lines, so tables always add up.
 */

import {
  ECONOMICS_MODEL_VERSION,
  FIXED_COST_LABELS,
  exampleAssumptionKeys,
  type AssumptionKey,
  type EconomicsAssumptions,
  type FixedMonthly,
} from "./schema";

export const PROJECTION_MONTHS = 24;

/** Technology cost derived from the practice's chosen tools (Architect). */
export interface TechnologyCost {
  /** Monthly cost of tools with a published price, in cents. */
  knownMonthlyCents: number;
  /** Tools without a published price or that need a quote. Never counted as $0. */
  unpricedCount: number;
  /** Chosen tools in total. */
  toolCount: number;
}

export const NO_TECHNOLOGY: TechnologyCost = {
  knownMonthlyCents: 0,
  unpricedCount: 0,
  toolCount: 0,
};

export interface EconomicsIssue {
  path: string;
  message: string;
}

export interface ExpenseLine {
  id: string;
  label: string;
  kind: "variable" | "fixed";
  annualCents: number;
  note?: string;
}

export interface PayerLine {
  id: string;
  label: string;
  kind: "private-pay" | "insurance";
  deliveredSessions: number;
  billedCents: number;
  collectedCents: number;
}

export interface ClinicianLine {
  id: string;
  label: string;
  count: number;
  isOwner: boolean;
  deliveredSessions: number;
  /** Revenue their sessions collect (excluding late fees). */
  collectedCents: number;
  /** What the practice pays them. 0 for owners (paid from profit). */
  payCents: number;
  /** Collected minus pay: what their sessions contribute to fixed costs and profit. */
  contributionCents: number;
}

export interface MonthLine {
  month: number;
  /** Share of the full caseload booked this month. */
  caseloadShare: number;
  deliveredSessions: number;
  cashInCents: number;
  costsCents: number;
  netCents: number;
  cumulativeCents: number;
}

export interface ExcludedItem {
  key: AssumptionKey | "technology";
  label: string;
  reason: string;
}

export interface EconomicsFigures {
  volume: {
    bookedPerYear: number;
    deliveredPerYear: number;
    missedPerYear: number;
    /** Delivered sessions per week across the practice at full caseload. */
    deliveredPerWeek: number;
    /** Session-weighted working weeks per year. */
    averageWeeksPerYear: number;
  };
  annual: {
    billedCents: number;
    collectedCents: number;
    uncollectedCents: number;
    lateFeeCents: number;
    revenueCents: number;
    byPayer: PayerLine[];
    byClinician: ClinicianLine[];
    expenses: ExpenseLine[];
    variableCents: number;
    fixedCents: number;
    totalExpensesCents: number;
    /** Revenue minus expenses, before owner pay and income tax. */
    operatingProfitCents: number;
    /** Operating profit ÷ revenue, or null with no revenue. */
    operatingMargin: number | null;
    ownerTarget: { targetCents: number; gapCents: number } | null;
  };
  perSession: {
    revenueCents: number;
    variableCostCents: number;
    contributionCents: number;
  } | null;
  breakEven: {
    /** Delivered sessions per week the whole practice needs. Null if never. */
    sessionsPerWeek: number | null;
    sessionsPerYear: number | null;
    revenueCents: number | null;
    /** Break-even sessions ÷ full-caseload sessions. */
    shareOfCapacity: number | null;
    /** Same, to also pay the owner's income target. */
    withOwnerTarget: { sessionsPerWeek: number | null; revenueCents: number | null } | null;
  };
  monthly: MonthLine[];
  startup: {
    oneTimeCents: number;
    /** Largest cumulative operating cash shortfall during the projection. */
    rampShortfallCents: number;
    reserveCents: number;
    totalCents: number;
    /** First month whose operating cash flow is not negative, or null. */
    firstPositiveMonth: number | null;
    /** First month cumulative cash recovers the one-time costs, or null. */
    paybackMonth: number | null;
  };
  technology: TechnologyCost;
}

export type EconomicsResult =
  | {
      status: "complete";
      modelVersion: string;
      figures: EconomicsFigures;
      excluded: ExcludedItem[];
      examples: AssumptionKey[];
      caveats: string[];
    }
  | {
      status: "invalid";
      modelVersion: string;
      issues: EconomicsIssue[];
    };

export const ECONOMICS_CAVEATS = [
  "Every clinician sees the same payer mix.",
  "Sessions are spread evenly across working weeks; seasonality is not modeled.",
  "Insurance and other payments arrive after the delay you set. Costs that depend on collections follow the cash; per-session pay follows the session.",
  "Excludes income tax, loan interest, depreciation and the owner's living costs while the caseload builds.",
];

// ============================================================================
// VALIDATION
// ============================================================================

const SHARE_TOLERANCE = 0.001;

export function validateAssumptions(a: EconomicsAssumptions): EconomicsIssue[] {
  const issues: EconomicsIssue[] = [];
  const shareSum = a.payers.reduce((sum, p) => sum + p.share, 0);
  if (Math.abs(shareSum - 1) > SHARE_TOLERANCE) {
    issues.push({
      path: "payers",
      message: `Payer shares add up to ${Math.round(shareSum * 1000) / 10}%. They need to add up to 100%.`,
    });
  }
  const ids = new Set<string>();
  for (const g of a.clinicians) {
    if (ids.has(g.id)) issues.push({ path: "clinicians", message: `Two clinician groups share the id "${g.id}".` });
    ids.add(g.id);
  }
  ids.clear();
  for (const p of a.payers) {
    if (ids.has(p.id)) issues.push({ path: "payers", message: `Two payers share the id "${p.id}".` });
    ids.add(p.id);
  }
  return issues;
}

// ============================================================================
// CALCULATION
// ============================================================================

const round = (n: number) => Math.round(n);

function caseloadShare(a: EconomicsAssumptions, month: number): number {
  if (month < 1) return 0;
  if (a.rampMonths === 0) return 1;
  const share =
    a.startingCaseloadShare +
    ((1 - a.startingCaseloadShare) * (month - 1)) / a.rampMonths;
  return Math.min(1, share);
}

/**
 * Steady-state annual figures at full caseload, unrounded. Shared by the
 * annual statement, break-even, the monthly projection and sensitivity runs.
 */
function steadyState(a: EconomicsAssumptions, tech: TechnologyCost) {
  const groups = a.clinicians.map((g) => {
    const booked = g.count * g.sessionsPerWeek * g.weeksPerYear;
    return {
      group: g,
      booked,
      delivered: booked * (1 - a.noShowRate),
      deliveredPerWeek: g.count * g.sessionsPerWeek * (1 - a.noShowRate),
    };
  });
  const booked = groups.reduce((s, g) => s + g.booked, 0);
  const delivered = groups.reduce((s, g) => s + g.delivered, 0);
  const deliveredPerWeek = groups.reduce((s, g) => s + g.deliveredPerWeek, 0);
  const missed = booked - delivered;

  const payers = a.payers.map((p) => {
    const sessions = delivered * p.share;
    const billed = sessions * p.ratePerSessionCents;
    return { payer: p, sessions, billed, collected: billed * p.collectionRate };
  });
  const billed = payers.reduce((s, p) => s + p.billed, 0);
  const collected = payers.reduce((s, p) => s + p.collected, 0);
  const insuranceCollected = payers
    .filter((p) => p.payer.kind === "insurance")
    .reduce((s, p) => s + p.collected, 0);
  const privateCollected = collected - insuranceCollected;

  const lateFees = a.lateFee ? missed * a.lateFee.cents * a.lateFee.collectedShare : 0;
  const revenue = collected + lateFees;

  // Clinician pay. Percent splits apply to the collections their sessions
  // bring in, at the practice-wide payer mix.
  const collectedPerSession = delivered > 0 ? collected / delivered : 0;
  const clinicians = groups.map(({ group, delivered: d }) => {
    const groupCollected = d * collectedPerSession;
    let variable = 0;
    let fixed = 0;
    switch (group.pay.kind) {
      case "owner":
        break;
      case "percent-of-collections":
        variable = groupCollected * group.pay.rate;
        break;
      case "per-session":
        variable = d * group.pay.cents;
        break;
      case "salary":
        fixed = group.count * group.pay.annualCents * (1 + group.pay.burdenRate);
        break;
    }
    return { group, delivered: d, collected: groupCollected, variable, fixed };
  });

  const billingService = (a.billingServiceRate ?? 0) * insuranceCollected;
  const cardProcessing = (a.cardProcessingRate ?? 0) * (privateCollected + lateFees);

  return {
    groups,
    clinicians,
    payers,
    booked,
    delivered,
    deliveredPerWeek,
    missed,
    billed,
    collected,
    insuranceCollected,
    privateCollected,
    lateFees,
    revenue,
    billingService,
    cardProcessing,
    tech,
  };
}

type Steady = ReturnType<typeof steadyState>;

function expenseLines(a: EconomicsAssumptions, s: Steady): ExpenseLine[] {
  const lines: ExpenseLine[] = [];

  for (const c of s.clinicians) {
    const pay = c.group.pay;
    if (pay.kind === "percent-of-collections" || pay.kind === "per-session") {
      lines.push({
        id: `pay:${c.group.id}`,
        label: `${c.group.label} pay`,
        kind: "variable",
        annualCents: round(c.variable),
        note:
          pay.kind === "percent-of-collections"
            ? `${formatPercent(pay.rate)} of what their sessions collect`
            : `${formatDollars(pay.cents)} per delivered session`,
      });
    }
  }
  if (a.billingServiceRate !== null && s.insuranceCollected > 0) {
    lines.push({
      id: "billing-service",
      label: "Billing service",
      kind: "variable",
      annualCents: round(s.billingService),
      note: `${formatPercent(a.billingServiceRate)} of insurance collections`,
    });
  }
  if (a.cardProcessingRate !== null && s.privateCollected + s.lateFees > 0) {
    lines.push({
      id: "card-processing",
      label: "Card processing",
      kind: "variable",
      annualCents: round(s.cardProcessing),
      note: `${formatPercent(a.cardProcessingRate)} of private-pay collections`,
    });
  }

  for (const c of s.clinicians) {
    const pay = c.group.pay;
    if (pay.kind === "salary") {
      lines.push({
        id: `pay:${c.group.id}`,
        label: `${c.group.label} salaries`,
        kind: "fixed",
        annualCents: round(c.fixed),
        note: `${c.group.count} × ${formatDollars(pay.annualCents)} plus ${formatPercent(pay.burdenRate)} taxes and benefits`,
      });
    }
  }
  if (s.tech.toolCount > 0) {
    lines.push({
      id: "technology",
      label: "Practice software",
      kind: "fixed",
      annualCents: round(s.tech.knownMonthlyCents * 12),
      note:
        s.tech.unpricedCount > 0
          ? `Published prices only; ${s.tech.unpricedCount} ${s.tech.unpricedCount === 1 ? "tool has" : "tools have"} no published price`
          : "From the tools chosen in Practice Architect",
    });
  }
  for (const key of Object.keys(FIXED_COST_LABELS) as (keyof FixedMonthly)[]) {
    const monthly = a.fixedMonthly[key];
    if (monthly === null) continue;
    lines.push({
      id: key,
      label: FIXED_COST_LABELS[key],
      kind: "fixed",
      annualCents: round(monthly * 12),
    });
  }
  return lines;
}

function excludedItems(a: EconomicsAssumptions, tech: TechnologyCost): ExcludedItem[] {
  const items: ExcludedItem[] = [];
  for (const key of Object.keys(FIXED_COST_LABELS) as (keyof FixedMonthly)[]) {
    if (a.fixedMonthly[key] === null) {
      items.push({ key, label: FIXED_COST_LABELS[key], reason: "Not entered, so not included" });
    }
  }
  if (tech.unpricedCount > 0) {
    items.push({
      key: "technology",
      label: `${tech.unpricedCount} ${tech.unpricedCount === 1 ? "tool" : "tools"} without a published price`,
      reason: "Ask the vendor for a quote; counted as unknown, not $0",
    });
  }
  if (tech.toolCount === 0) {
    items.push({
      key: "technology",
      label: "Practice software",
      reason: "No tools chosen in Practice Architect yet",
    });
  }
  const hasInsurance = a.payers.some((p) => p.kind === "insurance" && p.share > 0);
  const hasPrivate = a.payers.some((p) => p.kind === "private-pay" && p.share > 0) || a.lateFee !== null;
  if (hasInsurance && a.billingServiceRate === null) {
    items.push({ key: "billing", label: "Billing service", reason: "Not entered; in-house billing time is not costed" });
  }
  if (hasPrivate && a.cardProcessingRate === null) {
    items.push({ key: "billing", label: "Card processing fees", reason: "Not entered, so not included" });
  }
  return items;
}

function monthlyProjection(a: EconomicsAssumptions, s: Steady, fixedAnnual: number): MonthLine[] {
  const months: MonthLine[] = [];
  let cumulative = 0;
  for (let m = 1; m <= PROJECTION_MONTHS; m++) {
    const share = caseloadShare(a, m);

    let cashIn = 0;
    let insuranceCash = 0;
    let privateCash = 0;
    for (const p of s.payers) {
      const earnedShare = caseloadShare(a, m - p.payer.paymentLagMonths);
      const cash = (p.collected * earnedShare) / 12;
      cashIn += cash;
      if (p.payer.kind === "insurance") insuranceCash += cash;
      else privateCash += cash;
    }
    const lateFees = (s.lateFees * share) / 12;
    cashIn += lateFees;
    privateCash += lateFees;
    const collectedCash = cashIn - lateFees;

    // Costs that follow the cash, and costs that follow the session.
    let costs = fixedAnnual / 12;
    for (const c of s.clinicians) {
      const pay = c.group.pay;
      if (pay.kind === "percent-of-collections" && s.delivered > 0) {
        costs += collectedCash * (c.delivered / s.delivered) * pay.rate;
      } else if (pay.kind === "per-session") {
        costs += (c.variable * share) / 12;
      }
    }
    costs += (a.billingServiceRate ?? 0) * insuranceCash;
    costs += (a.cardProcessingRate ?? 0) * privateCash;

    const cashInCents = round(cashIn);
    const costsCents = round(costs);
    const netCents = cashInCents - costsCents;
    cumulative += netCents;
    months.push({
      month: m,
      caseloadShare: share,
      deliveredSessions: (s.delivered * share) / 12,
      cashInCents,
      costsCents,
      netCents,
      cumulativeCents: cumulative,
    });
  }
  return months;
}

/**
 * Run the model. Returns `invalid` with reasons rather than a misleading
 * number when the assumptions do not describe a coherent practice.
 */
export function computeEconomics(
  assumptions: EconomicsAssumptions,
  technology: TechnologyCost = NO_TECHNOLOGY
): EconomicsResult {
  const issues = validateAssumptions(assumptions);
  if (issues.length > 0) {
    return { status: "invalid", modelVersion: ECONOMICS_MODEL_VERSION, issues };
  }

  const a = assumptions;
  const s = steadyState(a, technology);

  const byPayer: PayerLine[] = s.payers.map((p) => ({
    id: p.payer.id,
    label: p.payer.label,
    kind: p.payer.kind,
    deliveredSessions: p.sessions,
    billedCents: round(p.billed),
    collectedCents: round(p.collected),
  }));
  const billedCents = byPayer.reduce((t, p) => t + p.billedCents, 0);
  const collectedCents = byPayer.reduce((t, p) => t + p.collectedCents, 0);
  const lateFeeCents = round(s.lateFees);
  const revenueCents = collectedCents + lateFeeCents;

  const expenses = expenseLines(a, s);
  const variableCents = expenses.filter((e) => e.kind === "variable").reduce((t, e) => t + e.annualCents, 0);
  const fixedCents = expenses.filter((e) => e.kind === "fixed").reduce((t, e) => t + e.annualCents, 0);
  const totalExpensesCents = variableCents + fixedCents;
  const operatingProfitCents = revenueCents - totalExpensesCents;

  const byClinician: ClinicianLine[] = s.clinicians.map((c) => {
    const collected = round(c.collected);
    const pay = round(c.variable + c.fixed);
    return {
      id: c.group.id,
      label: c.group.label,
      count: c.group.count,
      isOwner: c.group.pay.kind === "owner",
      deliveredSessions: c.delivered,
      collectedCents: collected,
      payCents: pay,
      contributionCents: collected - pay,
    };
  });

  // Per delivered session at full caseload.
  const perSession =
    s.delivered > 0
      ? {
          revenueCents: revenueCents / s.delivered,
          variableCostCents: variableCents / s.delivered,
          contributionCents: (revenueCents - variableCents) / s.delivered,
        }
      : null;

  const averageWeeksPerYear = s.deliveredPerWeek > 0 ? s.delivered / s.deliveredPerWeek : 0;
  const breakEvenFor = (fixed: number) => {
    if (!perSession || perSession.contributionCents <= 0 || averageWeeksPerYear === 0) {
      return { sessionsPerYear: null, sessionsPerWeek: null, revenueCents: null };
    }
    const perYear = fixed / perSession.contributionCents;
    return {
      sessionsPerYear: perYear,
      sessionsPerWeek: perYear / averageWeeksPerYear,
      revenueCents: round(perYear * perSession.revenueCents),
    };
  };
  const be = breakEvenFor(fixedCents);
  const target = a.ownerTargetAnnualCents;
  const beTarget = target !== null ? breakEvenFor(fixedCents + target) : null;

  const monthly = monthlyProjection(a, s, fixedCents);
  const minCumulative = Math.min(0, ...monthly.map((m) => m.cumulativeCents));
  const oneTimeCents = a.startupCosts.reduce((t, i) => t + i.cents, 0);
  const rampShortfallCents = Math.max(0, -minCumulative);
  // A reserve covers the costs that continue when sessions stop. Variable
  // pay and fees fall with revenue, so they are not reserved for.
  const reserveCents = round((fixedCents / 12) * a.reserveMonths);
  const firstPositive = monthly.find((m) => m.netCents >= 0);
  const payback = monthly.find((m) => m.cumulativeCents - oneTimeCents >= 0 && m.netCents >= 0);

  return {
    status: "complete",
    modelVersion: ECONOMICS_MODEL_VERSION,
    figures: {
      volume: {
        bookedPerYear: s.booked,
        deliveredPerYear: s.delivered,
        missedPerYear: s.missed,
        deliveredPerWeek: s.deliveredPerWeek,
        averageWeeksPerYear,
      },
      annual: {
        billedCents,
        collectedCents,
        uncollectedCents: billedCents - collectedCents,
        lateFeeCents,
        revenueCents,
        byPayer,
        byClinician,
        expenses,
        variableCents,
        fixedCents,
        totalExpensesCents,
        operatingProfitCents,
        operatingMargin: revenueCents > 0 ? operatingProfitCents / revenueCents : null,
        ownerTarget:
          target !== null ? { targetCents: target, gapCents: operatingProfitCents - target } : null,
      },
      perSession,
      breakEven: {
        sessionsPerWeek: be.sessionsPerWeek,
        sessionsPerYear: be.sessionsPerYear,
        revenueCents: be.revenueCents,
        shareOfCapacity:
          be.sessionsPerYear !== null && s.delivered > 0 ? be.sessionsPerYear / s.delivered : null,
        withOwnerTarget: beTarget
          ? { sessionsPerWeek: beTarget.sessionsPerWeek, revenueCents: beTarget.revenueCents }
          : null,
      },
      monthly,
      startup: {
        oneTimeCents,
        rampShortfallCents,
        reserveCents,
        totalCents: oneTimeCents + rampShortfallCents + reserveCents,
        firstPositiveMonth: firstPositive?.month ?? null,
        paybackMonth: payback?.month ?? null,
      },
      technology,
    },
    excluded: excludedItems(a, technology),
    examples: exampleAssumptionKeys(a),
    caveats: ECONOMICS_CAVEATS,
  };
}

// ============================================================================
// FORMATTING (shared so every surface words numbers the same way)
// ============================================================================

export function formatDollars(cents: number, opts: { cents?: boolean } = {}): string {
  const negative = cents < 0;
  const abs = Math.abs(cents) / 100;
  const text = abs.toLocaleString("en-US", {
    minimumFractionDigits: opts.cents ? 2 : 0,
    maximumFractionDigits: opts.cents ? 2 : 0,
  });
  return `${negative ? "−" : ""}$${text}`;
}

export function formatPercent(rate: number, digits = 0): string {
  const pct = rate * 100;
  const rounded = Number(pct.toFixed(digits));
  return `${rounded.toLocaleString("en-US", { maximumFractionDigits: digits })}%`;
}

/** Sessions shown to one decimal place under 10, whole numbers above. */
export function formatSessions(n: number): string {
  if (n < 10) return (Math.round(n * 10) / 10).toLocaleString("en-US");
  return Math.round(n).toLocaleString("en-US");
}
