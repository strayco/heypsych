/**
 * The demonstration practice: fictional, clearly labelled, never a customer.
 *
 * Its tools are the architecture optimizer's top-ranked complete setup over
 * the live catalog (what "Compare setups" shows first), so the sample
 * Blueprint shows real products and real prices. Its financial assumptions are illustrative
 * round numbers, not benchmarks.
 */

import { profileToFingerprint } from "@/domains/architect/adapters/profile-to-fingerprint";
import type { ProductArchitectureMetadata } from "@/domains/architect/schemas/product-metadata";
import { createProject, type PracticeProject, type ToolAssignment } from "@/domains/architect/schemas/practice-project";
import type { ArchitectProductDisplay } from "@/domains/architect/services/architect-product-service";
import { draftPracticeStack } from "@/domains/architect/services/draft-stack-service";
import {
  assignmentsForSetup,
  EQUAL_PRIORITIES,
  optimizeArchitecture,
  rankByPriorities,
} from "@/domains/architect/engines/architecture-optimizer";
import type { EconomicsAssumptions } from "@/domains/practice-economics/schema";

export const SAMPLE_REPORT_ID = "sample-maple-street";
export const SAMPLE_GENERATED_AT = "2026-12-01T12:00:00.000Z";
export const SAMPLE_PRACTICE_NAME = "Maple Street Counseling (fictional)";

export const SAMPLE_ECONOMICS: EconomicsAssumptions = {
  modelVersion: "1.0.0",
  clinicians: [
    { id: "owner", label: "Owner (LCSW)", count: 1, sessionsPerWeek: 22, weeksPerYear: 46, pay: { kind: "owner" } },
    { id: "associates", label: "Associate therapists", count: 2, sessionsPerWeek: 24, weeksPerYear: 46, pay: { kind: "percent-of-collections", rate: 0.6 } },
  ],
  payers: [
    { id: "private-pay", label: "Private pay", kind: "private-pay", share: 0.45, ratePerSessionCents: 16_500, collectionRate: 0.98, paymentLagMonths: 0 },
    { id: "insurance", label: "Insurance", kind: "insurance", share: 0.55, ratePerSessionCents: 10_500, collectionRate: 0.92, paymentLagMonths: 1 },
  ],
  noShowRate: 0.08,
  lateFee: { cents: 7_500, collectedShare: 0.5 },
  billingServiceRate: 0.06,
  cardProcessingRate: 0.03,
  fixedMonthly: { rent: 180_000, staff: null, malpractice: 7_500, marketing: 15_000, other: 20_000 },
  startupCosts: [
    { id: "formation", label: "Business formation, licenses and NPI setup", cents: 100_000 },
    { id: "legal", label: "Legal and accounting setup", cents: 150_000 },
    { id: "website", label: "Website and directory listings", cents: 120_000 },
    { id: "furnishing", label: "Office furniture and equipment", cents: 450_000 },
  ],
  reserveMonths: 3,
  rampMonths: 8,
  startingCaseloadShare: 0.25,
  ownerTargetAnnualCents: 9_500_000,
  // Every group is set for the fictional practice, so the sample shows what a
  // finished Blueprint looks like. It is labelled fictional throughout.
  confirmed: [
    "clinicians", "payers", "attendance", "billing", "rent", "malpractice",
    "marketing", "other", "startup", "reserve", "ramp", "ownerIncome",
  ],
};

export function buildSampleProject(
  metadataMap: Map<string, ProductArchitectureMetadata>,
  displayMap: Map<string, ArchitectProductDisplay>
): PracticeProject {
  const base = createProject({ id: SAMPLE_REPORT_ID, now: SAMPLE_GENERATED_AT, name: SAMPLE_PRACTICE_NAME });
  const project: PracticeProject = {
    ...base,
    onboardingComplete: true,
    profile: {
      roles: ["social-worker", "therapist"],
      stage: "new",
      size: "2-5",
      providerCount: 3,
      states: ["OR"],
      delivery: "hybrid",
      payment: "both",
      services: ["psychotherapy", "couples-family-therapy"],
    },
    economics: SAMPLE_ECONOMICS,
  };
  // Cover and bookkeeping arranged outside practice software, as most
  // practices do. External objects use their object id as the decision key.
  const decisions: PracticeProject["decisions"] = [
    { capabilityId: "insurance_frame", decision: "handled-elsewhere", note: "Policy through a malpractice insurer", decidedAt: SAMPLE_GENERATED_AT },
    { capabilityId: "accounting", decision: "handled-elsewhere", note: "Bookkeeper", decidedAt: SAMPLE_GENERATED_AT },
  ];
  const decided: PracticeProject = { ...project, decisions };
  const products = [...metadataMap.entries()].map(([slug, metadata]) => ({
    metadata,
    name: displayMap.get(slug)?.name ?? slug,
    tagline: displayMap.get(slug)?.tagline,
  }));
  const fingerprint = profileToFingerprint(project.profile);

  // The optimizer's top setup at equal priorities, preferring setups whose
  // prices are all published: what a clinician comparing setups would see
  // first. Falls back to the greedy draft if the catalog yields no setup.
  const result = optimizeArchitecture({ project: decided, fingerprint, products });
  const priced = result.frontier.filter((c) => c.objectives.unpricedCount === 0);
  const top = rankByPriorities(priced.length ? priced : result.frontier, EQUAL_PRIORITIES)[0];
  let assignments: ToolAssignment[];
  if (top) {
    assignments = assignmentsForSetup(top, SAMPLE_GENERATED_AT);
  } else {
    const draft = draftPracticeStack({ project: decided, fingerprint, products });
    assignments = [];
    for (const pick of draft.picks) {
      const existing = assignments.find((a) => a.productSlug === pick.assignment.productSlug);
      if (existing) existing.capabilityIds = [...new Set([...existing.capabilityIds, ...pick.assignment.capabilityIds])];
      else assignments.push({ ...pick.assignment, suggested: false, assignedAt: SAMPLE_GENERATED_AT });
    }
  }
  return { ...project, assignments, decisions };
}
