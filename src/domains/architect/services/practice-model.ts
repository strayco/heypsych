/**
 * The derived Living Practice Model: everything every perspective needs,
 * computed once from the saved project and the catalog.
 *
 * One headcount for the whole practice: the clinicians in the financial
 * model (which start from the practice profile). Software is priced for that
 * headcount everywhere, so the office, the numbers, the setups and the plan
 * can never show two different software totals.
 */

import { profileToFingerprint } from "../adapters/profile-to-fingerprint";
import type { PracticeFingerprint } from "../schemas/fingerprint";
import type { PracticeProject } from "../schemas/practice-project";
import type { ProductArchitectureMetadata } from "../schemas/product-metadata";
import { calculateProjectCost, type ProjectCostSummary } from "./project-summary-service";
import {
  computeEconomics,
  type EconomicsAssumptions,
  type EconomicsResult,
  type TechnologyCost,
} from "@/domains/practice-economics";
import { assumptionsFor, clinicianHeadcount, technologyFromSummary } from "@/domains/practice-economics/bridge";

export interface DerivedPracticeModel {
  headcount: number;
  fingerprint: PracticeFingerprint;
  assumptions: EconomicsAssumptions;
  cost: ProjectCostSummary;
  technology: TechnologyCost;
  economics: EconomicsResult;
}

export function derivePracticeModel(
  project: PracticeProject,
  metadataMap: Map<string, ProductArchitectureMetadata>
): DerivedPracticeModel {
  const assumptions = assumptionsFor(project);
  const headcount = clinicianHeadcount(assumptions);
  const fingerprint = profileToFingerprint({ ...project.profile, providerCount: headcount });
  const cost = calculateProjectCost(project, fingerprint, metadataMap);
  const technology = technologyFromSummary(cost);
  return { headcount, fingerprint, assumptions, cost, technology, economics: computeEconomics(assumptions, technology) };
}
