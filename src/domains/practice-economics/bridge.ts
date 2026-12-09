/**
 * Living Practice Model bridge: Architect's chosen tools → the economics
 * engine's technology cost.
 *
 * Staffing and software are connected: per-seat tools cost more as the
 * practice adds clinicians. Technology cost is therefore always derived from
 * the project's assignments at a stated headcount, through the same cost
 * engine Architect uses, rather than typed in or stored.
 */

import { profileToFingerprint } from "@/domains/architect/adapters/profile-to-fingerprint";
import type { ProductArchitectureMetadata } from "@/domains/architect/schemas/product-metadata";
import type { PracticeProject } from "@/domains/architect/schemas/practice-project";
import {
  calculateProjectCost,
  type ProjectCostSummary,
} from "@/domains/architect/services/project-summary-service";
import type { TechnologyCost } from "./engine";
import { exampleAssumptions } from "./examples";
import type { EconomicsAssumptions } from "./schema";
import { clinicianHeadcount } from "./sensitivity";

export function technologyFromSummary(summary: ProjectCostSummary): TechnologyCost {
  return {
    knownMonthlyCents: summary.knownMonthlyCents,
    unpricedCount: summary.unknownCount + summary.quoteCount,
    toolCount: summary.lines.length,
  };
}

/** Software cost for the project's tools, priced for `headcount` clinicians. */
export function technologyCostFor(
  project: PracticeProject,
  metadataMap: Map<string, ProductArchitectureMetadata>,
  headcount: number
): { technology: TechnologyCost; summary: ProjectCostSummary } {
  const fingerprint = profileToFingerprint({ ...project.profile, providerCount: headcount });
  const summary = calculateProjectCost(project, fingerprint, metadataMap);
  return { technology: technologyFromSummary(summary), summary };
}

/** The project's assumptions, or example values shaped by its profile. */
export function assumptionsFor(project: PracticeProject): EconomicsAssumptions {
  return project.economics ?? exampleAssumptions(project.profile);
}

export { clinicianHeadcount };
