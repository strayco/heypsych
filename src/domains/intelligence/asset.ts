/**
 * Intelligence asset contract — one candidate update to a native record.
 *
 * Every change the foundry proposes (AI-researched or human-entered) is a
 * `CandidateUpdate`. It carries what would change, the evidence for it, how
 * it was checked, what it would affect downstream and its review history.
 * Production never reads candidates: only an approved candidate published
 * through Admin live updates becomes part of the catalog. A generated
 * assertion therefore cannot silently become a production fact.
 *
 * Domain-neutral on purpose: pricing is the first domain, the same contract
 * carries capabilities, integrations, plan limits, availability and
 * lifecycle changes.
 */

import { z } from "zod";

export const CANDIDATE_CONTRACT_VERSION = "1.0.0";

export const IntelligenceDomainZ = z.enum([
  "pricing",
  "pricing-basis",
  "setup-fee",
  "capability",
  "plan-limitation",
  "integration",
  "availability",
  "lifecycle",
]);
export type IntelligenceDomain = z.infer<typeof IntelligenceDomainZ>;

/**
 * - real-world-change: the vendor changed something we had verified.
 * - correction: our recorded value was wrong or never verified, and the
 *   source shows otherwise. Never described as a vendor change.
 * - new-information: we had no value; the source supplies one.
 * - no-change: the source confirms what we have (re-verification).
 */
export const ChangeKindZ = z.enum(["real-world-change", "correction", "new-information", "no-change"]);
export type ChangeKind = z.infer<typeof ChangeKindZ>;

export const CHANGE_KIND_LABELS: Record<ChangeKind, string> = {
  "real-world-change": "Vendor changed it",
  correction: "Correction to our record",
  "new-information": "New information",
  "no-change": "Re-verified, unchanged",
};

export const SourceEvidenceZ = z.object({
  url: z.string().url(),
  /** ISO date-time the page was read. */
  retrievedAt: z.string(),
  /** Exact text on the page that supports the proposed value. */
  quote: z.string().min(3).max(1_000),
  publisher: z.string().min(1).max(120),
  /** Facts cited from a public page with a link; no copying of the page. */
  usage: z.literal("public-facts-cited"),
});
export type SourceEvidence = z.infer<typeof SourceEvidenceZ>;

export const VerificationZ = z.enum(["quote-matched", "quote-missing", "contradicted", "fetch-blocked", "unchecked"]);
export type Verification = z.infer<typeof VerificationZ>;

/** How consequential an error would be; sets who must approve. */
export const RiskTierZ = z.enum(["nonclinical-fact", "decision-support", "clinical"]);
export type RiskTier = z.infer<typeof RiskTierZ>;

export const ReviewStateZ = z.enum(["candidate", "validated", "rejected", "corrected", "approved", "published", "rolled-back"]);
export type ReviewState = z.infer<typeof ReviewStateZ>;

/** Allowed review transitions. Anything else is refused. */
export const REVIEW_TRANSITIONS: Record<ReviewState, ReviewState[]> = {
  candidate: ["validated", "rejected"],
  validated: ["approved", "rejected", "corrected"],
  corrected: ["approved", "rejected"],
  approved: ["published"],
  published: ["rolled-back"],
  rejected: [],
  "rolled-back": [],
};

export function canTransition(from: ReviewState, to: ReviewState): boolean {
  return REVIEW_TRANSITIONS[from].includes(to);
}

export const DownstreamImpactZ = z.object({
  /** Architect functions (object names) the product covers. */
  functions: z.array(z.string()),
  /** Appearances on optimizer frontiers across the representative practices. */
  frontierAppearances: z.number().int().nonnegative(),
  /** Change in listed monthly cost at 1 and 3 clinicians; null when not computable. */
  monthlyDeltaCents: z.object({ one: z.number().int().nullable(), three: z.number().int().nullable() }),
});
export type DownstreamImpact = z.infer<typeof DownstreamImpactZ>;

export const HistoryEntryZ = z.object({
  at: z.string(),
  by: z.string(),
  action: z.string(),
  note: z.string().optional(),
});

export const CandidateUpdateZ = z.object({
  contractVersion: z.literal(CANDIDATE_CONTRACT_VERSION),
  id: z.string().regex(/^cand_[a-z0-9-]{6,80}$/),
  domain: IntelligenceDomainZ,
  entity: z.object({ kind: z.literal("clinician-product"), slug: z.string().regex(/^[a-z0-9-]+$/) }),
  /** V4 field path, e.g. "pricing.starting_price_cents". */
  attribute: z.string().regex(/^[a-z_]+(\.[a-z_]+)*$/),
  existingValue: z.unknown(),
  proposedValue: z.unknown(),
  /**
   * The editable V4 fields to publish if approved (a live-update overlay),
   * e.g. { pricing: {...} }. Validated against the V4 schema before review.
   */
  overlay: z.record(z.string(), z.unknown()),
  changeKind: ChangeKindZ,
  sources: z.array(SourceEvidenceZ).min(1),
  effectiveDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  verification: VerificationZ.default("unchecked"),
  uncertainty: z.array(z.string()).default([]),
  contradictions: z.array(z.string()).default([]),
  riskTier: RiskTierZ,
  reviewState: ReviewStateZ.default("candidate"),
  downstream: DownstreamImpactZ.optional(),
  producedBy: z.object({
    pipeline: z.string(),
    version: z.string(),
    researcher: z.enum(["ai-agent", "human"]),
  }),
  /** The knowledge gap this candidate answers, if any. */
  gapId: z.string().optional(),
  /** Validation findings (machine), kept with the candidate for the reviewer. */
  checks: z.array(z.object({ check: z.string(), ok: z.boolean(), detail: z.string() })).default([]),
  history: z.array(HistoryEntryZ).default([]),
});

export type CandidateUpdate = z.infer<typeof CandidateUpdateZ>;
export type CandidateUpdateInput = z.input<typeof CandidateUpdateZ>;

/**
 * What a reviewer must provide to approve. AI agreement is never proof: a
 * nonclinical change needs a matched quote, or an explicit human override
 * with a note; a clinical change needs a named board reviewer.
 */
export function approvalRequirement(c: Pick<CandidateUpdate, "riskTier" | "verification">): {
  label: string;
  needsBoardReviewer: boolean;
  needsOverrideNote: boolean;
} {
  if (c.riskTier === "clinical") {
    return { label: "Qualified medical board review with a named reviewer", needsBoardReviewer: true, needsOverrideNote: c.verification !== "quote-matched" };
  }
  if (c.verification === "quote-matched") {
    return { label: "Admin approval (source quote matched on the page)", needsBoardReviewer: false, needsOverrideNote: false };
  }
  return { label: "Admin approval with a written override: the quote was not machine-matched", needsBoardReviewer: false, needsOverrideNote: true };
}
