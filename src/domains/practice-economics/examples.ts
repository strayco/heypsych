/**
 * Practice economics — example starting values.
 *
 * A clinician should see a working model in seconds, not face a blank form.
 * These values are deliberately round placeholders shaped by the practice
 * profile. They are NOT benchmarks or typical figures: every surface labels
 * them as examples until the clinician replaces or confirms them, and the
 * Blueprint lists any that remain.
 */

import type { PracticeProfile } from "@/domains/architect/schemas/practice-project";
import type { PracticeSizeBucket } from "@/domains/architect/schemas/fingerprint";
import {
  ECONOMICS_MODEL_VERSION,
  type EconomicsAssumptions,
  type Payer,
} from "./schema";

/** Midpoint headcount for a size bucket when no exact count was given. */
const BUCKET_HEADCOUNT: Record<PracticeSizeBucket, number> = {
  solo: 1,
  "2-5": 3,
  "6-10": 8,
  "11-25": 15,
  "26-50": 35,
  "51-100": 70,
  "101-250": 150,
  "250+": 250,
};

export function headcountFromProfile(profile: PracticeProfile): number {
  if (profile.providerCount) return profile.providerCount;
  return profile.size ? BUCKET_HEADCOUNT[profile.size] : 1;
}

const PRIVATE_PAY: Payer = {
  id: "private-pay",
  label: "Private pay",
  kind: "private-pay",
  share: 1,
  ratePerSessionCents: 17_500,
  collectionRate: 0.98,
  paymentLagMonths: 0,
};

const INSURANCE: Payer = {
  id: "insurance",
  label: "Insurance",
  kind: "insurance",
  share: 1,
  ratePerSessionCents: 11_000,
  collectionRate: 0.92,
  paymentLagMonths: 1,
};

export function exampleAssumptions(profile: PracticeProfile): EconomicsAssumptions {
  const headcount = Math.min(200, Math.max(1, headcountFromProfile(profile)));
  const payment = profile.payment ?? "cash";
  const payers: Payer[] =
    payment === "cash"
      ? [PRIVATE_PAY]
      : payment === "insurance"
        ? [INSURANCE]
        : [
            { ...PRIVATE_PAY, share: 0.4 },
            { ...INSURANCE, share: 0.6 },
          ];
  const hasPrivate = payers.some((p) => p.kind === "private-pay");
  const hasInsurance = payers.some((p) => p.kind === "insurance");
  const telehealthOnly = profile.delivery === "telehealth";
  const isNew = profile.stage === undefined || profile.stage === "new";

  return {
    modelVersion: ECONOMICS_MODEL_VERSION,
    clinicians: [
      { id: "owner", label: "You", count: 1, sessionsPerWeek: 25, weeksPerYear: 46, pay: { kind: "owner" } },
      ...(headcount > 1
        ? [
            {
              id: "associates",
              label: "Associate clinicians",
              count: headcount - 1,
              sessionsPerWeek: 25,
              weeksPerYear: 46,
              pay: { kind: "percent-of-collections" as const, rate: 0.6 },
            },
          ]
        : []),
    ],
    payers,
    noShowRate: 0.08,
    lateFee: hasPrivate ? { cents: 7_500, collectedShare: 0.5 } : null,
    billingServiceRate: hasInsurance ? 0.06 : null,
    cardProcessingRate: hasPrivate ? 0.03 : null,
    fixedMonthly: {
      rent: telehealthOnly ? 0 : 120_000,
      staff: headcount > 5 ? 400_000 : null,
      malpractice: 2_500 * headcount,
      marketing: 10_000,
      other: null,
    },
    startupCosts: isNew
      ? [
          { id: "formation", label: "Business formation, licenses and NPI setup", cents: 100_000 },
          { id: "legal", label: "Legal and accounting setup", cents: 150_000 },
          { id: "website", label: "Website and directory listings", cents: 120_000 },
          ...(telehealthOnly
            ? [{ id: "equipment", label: "Computer, camera and headset", cents: 150_000 }]
            : [{ id: "furnishing", label: "Office furniture and equipment", cents: 400_000 }]),
        ]
      : [],
    reserveMonths: isNew ? 3 : 0,
    rampMonths: isNew ? 9 : 0,
    startingCaseloadShare: isNew ? 0.2 : 1,
    ownerTargetAnnualCents: null,
    confirmed: [],
  };
}
