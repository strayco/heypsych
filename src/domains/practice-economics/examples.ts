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
  // A prescriber's malpractice cover costs far more than a therapist's, and
  // HeyPsych has no example for it: it is left not entered, never guessed.
  const prescribing = (profile.services ?? []).includes("medication-management") || (profile.roles ?? []).some((r) => r === "psychiatrist" || r === "psychiatric-np");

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
      malpractice: prescribing ? null : 2_500 * headcount,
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

/**
 * The practice profile changed (size, payment, delivery, stage): example
 * values follow it, values the clinician set or confirmed stay exactly as
 * they are. Clinicians the clinician confirmed are resized to the profile's
 * headcount by adding or removing non-owner clinicians, so the economics
 * and the software are priced for one headcount.
 */
export function followProfile(current: EconomicsAssumptions, profile: PracticeProfile): EconomicsAssumptions {
  const example = exampleAssumptions(profile);
  const confirmed = new Set(current.confirmed);
  const next: EconomicsAssumptions = { ...current };
  const fromExample = <K extends keyof EconomicsAssumptions>(key: K) => {
    next[key] = example[key];
  };

  if (!confirmed.has("clinicians")) fromExample("clinicians");
  else {
    const target = Math.min(200, Math.max(1, headcountFromProfile(profile)));
    next.clinicians = resizeClinicians(current.clinicians, target);
  }
  if (!confirmed.has("payers")) fromExample("payers");
  else if (!sameKinds(current.payers, example.payers)) {
    // The practice is now paid differently (it started taking insurance, or
    // stopped). The clinician's own rates are kept for the ways of paying
    // that remain; the mix and any new payer are examples again.
    next.payers = example.payers.map((p) => {
      const mine = current.payers.find((c) => c.kind === p.kind);
      return mine ? { ...mine, share: p.share } : p;
    });
    next.confirmed = current.confirmed.filter((k) => k !== "payers");
  }
  if (!confirmed.has("attendance")) {
    fromExample("noShowRate");
    fromExample("lateFee");
  }
  if (!confirmed.has("billing")) {
    fromExample("billingServiceRate");
    fromExample("cardProcessingRate");
  }
  const fixed = { ...current.fixedMonthly };
  for (const key of Object.keys(fixed) as (keyof typeof fixed)[]) {
    if (!confirmed.has(key)) fixed[key] = example.fixedMonthly[key];
  }
  next.fixedMonthly = fixed;
  if (!confirmed.has("startup")) fromExample("startupCosts");
  if (!confirmed.has("reserve")) fromExample("reserveMonths");
  if (!confirmed.has("ramp")) {
    fromExample("rampMonths");
    fromExample("startingCaseloadShare");
  }
  if (!confirmed.has("ownerIncome")) fromExample("ownerTargetAnnualCents");
  return next;
}

function sameKinds(a: Payer[], b: Payer[]): boolean {
  const kinds = (list: Payer[]) => [...new Set(list.map((p) => p.kind))].sort().join("+");
  return kinds(a) === kinds(b);
}

/** Add or remove non-owner clinicians until the total is `target` (owners stay). */
function resizeClinicians(groups: EconomicsAssumptions["clinicians"], target: number): EconomicsAssumptions["clinicians"] {
  const total = groups.reduce((t, g) => t + g.count, 0);
  if (total === target) return groups;
  if (target > total) {
    const template = groups.find((g) => g.pay.kind !== "owner");
    if (template) return groups.map((g) => (g === template ? { ...g, count: g.count + (target - total) } : g));
    const owner = groups[0];
    return [
      ...groups,
      {
        id: "associates",
        label: "Associate clinicians",
        count: target - total,
        sessionsPerWeek: owner?.sessionsPerWeek ?? 25,
        weeksPerYear: owner?.weeksPerYear ?? 46,
        pay: { kind: "percent-of-collections" as const, rate: 0.6 },
      },
    ];
  }
  let remove = total - target;
  const out: EconomicsAssumptions["clinicians"] = [];
  for (const g of [...groups].reverse()) {
    if (remove > 0 && g.pay.kind !== "owner") {
      const take = Math.min(remove, g.count);
      remove -= take;
      if (g.count - take > 0) out.unshift({ ...g, count: g.count - take });
      continue;
    }
    out.unshift(g);
  }
  return out.length ? out : groups.slice(0, 1);
}
