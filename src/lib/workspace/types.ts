/**
 * Workspace API shapes, shared by server routes and the browser client.
 * No server imports.
 */

import type { PracticeProject } from "@/domains/architect/schemas/practice-project";

export const PRACTICE_MAX_BYTES = 200_000;
export const DECISION_MAX_BYTES = 100_000;
export const SCENARIO_MAX_BYTES = PRACTICE_MAX_BYTES + DECISION_MAX_BYTES + 2_000;
export const REVISIONS_KEPT = 20;

export type ScenarioKind = "architecture" | "economics" | "combined";

export interface PracticeSummary {
  id: string;
  name: string;
  revision: number;
  catalogVersion: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface SavedPractice extends PracticeSummary {
  project: PracticeProject;
}

export interface ScenarioSummary {
  id: string;
  practiceId: string;
  kind: ScenarioKind;
  name: string;
  catalogVersion: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface SavedScenario extends ScenarioSummary {
  project: PracticeProject;
  /** Decision artifact (schema owned by src/domains/decision), or null. */
  decision: unknown | null;
}

export interface WorkspaceReportSummary {
  id: string;
  practiceId: string | null;
  practiceName: string;
  methodologyVersion: string | null;
  catalogVersion: string | null;
  generatedAt: string;
}

export interface PurchasedBlueprintSummary {
  orderId: string;
  status: string;
  createdAt: string;
  paidAt: string | null;
  reportUrl: string | null;
}

export interface MeResponse {
  account: { email: string } | null;
  entitlements: string[];
}

export type PracticeConflict = { serverProject: PracticeProject; serverRevision: number };
