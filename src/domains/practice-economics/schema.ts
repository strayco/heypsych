/**
 * Practice economics — assumptions schema.
 *
 * The assumptions a clinician makes about how their practice earns and
 * spends money. Stored on the Practice Project (the Living Practice Model) so
 * Architect, the economics view and the Launch Blueprint all read the same
 * numbers.
 *
 * Rules:
 * - Money is integer cents. Rates are fractions between 0 and 1.
 * - `null` means "not entered". It is never treated as zero: the engine
 *   leaves the item out and reports it under `excluded`.
 * - Every group carries provenance. A group the clinician has not set or
 *   confirmed is an example value, and every output says which ones are.
 * - Technology cost is not stored here. It is derived from the products the
 *   practice chose in Architect, so a price change can never leave a stale
 *   figure frozen in storage.
 */

import { z } from "zod";

export const ECONOMICS_MODEL_VERSION = "1.0.0";

/** Upper bound on any single money value: $100M, in cents. */
const MAX_CENTS = 10_000_000_000;

export const CentsZ = z.number().int().min(0).max(MAX_CENTS);
export const RateZ = z.number().min(0).max(1);

// ============================================================================
// CLINICIANS
// ============================================================================

/**
 * How a group of clinicians is paid.
 *
 * `owner` is paid from what the practice earns, not as an expense. Keeping
 * owner pay out of expenses is what lets the model distinguish operating
 * profit from what the owner takes home.
 */
export const ClinicianPayZ = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("owner") }),
  z.object({
    kind: z.literal("percent-of-collections"),
    /** Share of the revenue their sessions collect that is paid to them. */
    rate: RateZ,
  }),
  z.object({
    kind: z.literal("per-session"),
    /** Paid per delivered session. */
    cents: CentsZ,
  }),
  z.object({
    kind: z.literal("salary"),
    /** Annual salary per clinician. */
    annualCents: CentsZ,
    /** Employer payroll taxes and benefits, as a share of salary. */
    burdenRate: RateZ,
  }),
]);
export type ClinicianPay = z.infer<typeof ClinicianPayZ>;

export const ClinicianGroupZ = z.object({
  id: z.string().min(1).max(40),
  label: z.string().min(1).max(60),
  count: z.number().int().min(1).max(200),
  /** Sessions booked per clinician per working week. */
  sessionsPerWeek: z.number().min(0).max(60),
  /** Working weeks per clinician per year (after holidays and leave). */
  weeksPerYear: z.number().min(1).max(52),
  pay: ClinicianPayZ,
});
export type ClinicianGroup = z.infer<typeof ClinicianGroupZ>;

// ============================================================================
// PAYERS
// ============================================================================

export const PayerKindZ = z.enum(["private-pay", "insurance"]);
export type PayerKind = z.infer<typeof PayerKindZ>;

export const PayerZ = z.object({
  id: z.string().min(1).max(40),
  label: z.string().min(1).max(60),
  kind: PayerKindZ,
  /** Share of delivered sessions paid this way. Shares must sum to 1. */
  share: RateZ,
  /** Fee (private pay) or expected allowed amount (insurance) per session. */
  ratePerSessionCents: CentsZ,
  /** Share of the billed amount that is actually collected. */
  collectionRate: RateZ,
  /** Whole months between the session and the payment arriving. */
  paymentLagMonths: z.number().int().min(0).max(6),
});
export type Payer = z.infer<typeof PayerZ>;

// ============================================================================
// COSTS
// ============================================================================

/** Monthly fixed costs. `null` means not entered (never zero). */
export const FixedMonthlyZ = z.object({
  rent: CentsZ.nullable(),
  staff: CentsZ.nullable(),
  malpractice: CentsZ.nullable(),
  marketing: CentsZ.nullable(),
  other: CentsZ.nullable(),
});
export type FixedMonthly = z.infer<typeof FixedMonthlyZ>;

export const FIXED_COST_LABELS: Record<keyof FixedMonthly, string> = {
  rent: "Office rent",
  staff: "Administrative staff",
  malpractice: "Malpractice insurance",
  marketing: "Marketing and directories",
  other: "Other fixed costs",
};

export const StartupItemZ = z.object({
  id: z.string().min(1).max(40),
  label: z.string().min(1).max(80),
  cents: CentsZ,
});
export type StartupItem = z.infer<typeof StartupItemZ>;

// ============================================================================
// PROVENANCE
// ============================================================================

/**
 * Assumption groups. Editing any value in a group marks the group as the
 * clinician's own; until then it is an example value.
 */
export const AssumptionKeyZ = z.enum([
  "clinicians",
  "payers",
  "attendance",
  "billing",
  "rent",
  "staff",
  "malpractice",
  "marketing",
  "other",
  "startup",
  "reserve",
  "ramp",
  "ownerIncome",
]);
export type AssumptionKey = z.infer<typeof AssumptionKeyZ>;

export const ASSUMPTION_LABELS: Record<AssumptionKey, string> = {
  clinicians: "Clinicians and caseload",
  payers: "Fees, payer mix and collections",
  attendance: "No-shows and late-cancellation fees",
  billing: "Billing service and card processing",
  rent: "Office rent",
  staff: "Administrative staff",
  malpractice: "Malpractice insurance",
  marketing: "Marketing and directories",
  other: "Other fixed costs",
  startup: "One-time startup costs",
  reserve: "Cash reserve",
  ramp: "Caseload ramp-up",
  ownerIncome: "Owner income target",
};

// ============================================================================
// ASSUMPTIONS
// ============================================================================

export const EconomicsAssumptionsZ = z.object({
  modelVersion: z.string().default(ECONOMICS_MODEL_VERSION),

  clinicians: z.array(ClinicianGroupZ).min(1).max(12),
  payers: z.array(PayerZ).min(1).max(10),

  /** Share of booked sessions that do not happen (late cancellation or no-show). */
  noShowRate: RateZ,
  /** Late-cancellation fee, or null when the practice charges none. */
  lateFee: z
    .object({
      cents: CentsZ,
      /** Share of missed sessions where the fee is actually collected. */
      collectedShare: RateZ,
    })
    .nullable(),

  /** Outsourced billing, as a share of insurance collections. Null = not entered. */
  billingServiceRate: RateZ.nullable(),
  /** Card processing, as a share of private-pay collections. Null = not entered. */
  cardProcessingRate: RateZ.nullable(),

  fixedMonthly: FixedMonthlyZ,

  startupCosts: z.array(StartupItemZ).max(30),
  /** Months of fixed costs (what continues if sessions stop) held in reserve. */
  reserveMonths: z.number().int().min(0).max(12),

  /** Months until the caseload is full. 0 = full from the first month. */
  rampMonths: z.number().int().min(0).max(24),
  /** Share of the full caseload booked in the first month. */
  startingCaseloadShare: RateZ,

  /** What the owner wants to take home per year, or null. */
  ownerTargetAnnualCents: CentsZ.nullable(),

  /** Groups the clinician has set or confirmed. Everything else is an example. */
  confirmed: z.array(AssumptionKeyZ).default([]),

  /**
   * The individual values the clinician typed or confirmed, by path
   * ("payers.private-pay.ratePerSessionCents", "fixedMonthly.rent"), so a
   * value is shown as theirs or as an example one field at a time. Display
   * provenance only: the engine and `followProfile` read `confirmed`.
   * Optional and additive; older builds strip it.
   */
  entered: z.array(z.string().max(80)).max(300).optional(),
});

export type EconomicsAssumptions = z.infer<typeof EconomicsAssumptionsZ>;
export type EconomicsAssumptionsInput = z.input<typeof EconomicsAssumptionsZ>;

/** Mark a group as the clinician's own. Returns a new object. */
export function confirmAssumption(
  assumptions: EconomicsAssumptions,
  key: AssumptionKey
): EconomicsAssumptions {
  if (assumptions.confirmed.includes(key)) return assumptions;
  return { ...assumptions, confirmed: [...assumptions.confirmed, key] };
}

/** Record values the clinician typed or confirmed (see `entered`). Returns a new object. */
export function markEntered(assumptions: EconomicsAssumptions, paths: string[]): EconomicsAssumptions {
  const have = new Set(assumptions.entered ?? []);
  const add = paths.filter((p) => !have.has(p));
  if (add.length === 0) return assumptions;
  return { ...assumptions, entered: [...(assumptions.entered ?? []), ...add].slice(-300) };
}

/** Whether one value is the clinician's own: typed by them, or confirmed with its group before values were tracked one by one. */
export function isEntered(assumptions: EconomicsAssumptions, path: string, key: AssumptionKey): boolean {
  if (assumptions.entered?.includes(path)) return true;
  // Saved before values were tracked one by one: the group's confirmation is all there is.
  return assumptions.entered === undefined && assumptions.confirmed.includes(key);
}

/** Groups still at example values, in a stable order. */
export function exampleAssumptionKeys(
  assumptions: EconomicsAssumptions
): AssumptionKey[] {
  const confirmed = new Set(assumptions.confirmed);
  // Optional costs that were never entered are reported as excluded, not as
  // examples, so they are not listed twice.
  const notEntered = new Set<AssumptionKey>(
    (Object.keys(assumptions.fixedMonthly) as (keyof FixedMonthly)[]).filter(
      (k) => assumptions.fixedMonthly[k] === null
    )
  );
  if (assumptions.ownerTargetAnnualCents === null) notEntered.add("ownerIncome");
  if (
    assumptions.billingServiceRate === null &&
    assumptions.cardProcessingRate === null
  ) {
    notEntered.add("billing");
  }
  return AssumptionKeyZ.options.filter(
    (k) => !confirmed.has(k) && !notEntered.has(k)
  );
}
