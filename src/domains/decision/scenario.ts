/**
 * Saved scenario payload: what a scenario remembers beyond its practice.
 *
 * A snapshot of the numbers at save time (software lines, operating profit,
 * break-even, catalog version), plus the architecture decision when the
 * scenario was saved from Setups. Comparing the snapshot with the same
 * practice under today's catalog says exactly what changed since it was
 * saved, through the same cost explanation the rest of Architect uses.
 */

import { z } from "zod";
import type { DerivedPracticeModel } from "@/domains/architect/services/practice-model";
import { explainCostChange, type CostChangeExplanation } from "@/domains/architect/services/cost-explanation";
import type { ProjectCostSummary } from "@/domains/architect/services/project-summary-service";
import { StoredArchitectureDecisionZ, toStoredDecision, type ArchitectureDecision } from "./architecture-decision";

export const SCENARIO_PAYLOAD_VERSION = "1";

const SnapshotLineZ = z.object({
  productSlug: z.string(),
  productName: z.string(),
  monthlyCents: z.number().nullable(),
  requiresQuote: z.boolean(),
  basis: z.string(),
});

export const ScenarioSnapshotZ = z.object({
  catalogVersion: z.string(),
  headcount: z.number(),
  knownMonthlyCents: z.number(),
  lines: z.array(SnapshotLineZ).max(40),
  operatingProfitCents: z.number().nullable(),
  breakEvenSessionsPerWeek: z.number().nullable(),
});
export type ScenarioSnapshot = z.infer<typeof ScenarioSnapshotZ>;

export const ScenarioPayloadZ = z.object({
  kind: z.literal("heypsych-scenario"),
  version: z.string(),
  snapshot: ScenarioSnapshotZ,
  decision: StoredArchitectureDecisionZ.optional(),
});
export type ScenarioPayload = Omit<z.infer<typeof ScenarioPayloadZ>, "decision"> & { decision?: ArchitectureDecision };

export function snapshotOf(model: DerivedPracticeModel, catalogVersion: string): ScenarioSnapshot {
  const f = model.economics.status === "complete" ? model.economics.figures : null;
  return {
    catalogVersion,
    headcount: model.headcount,
    knownMonthlyCents: model.cost.knownMonthlyCents,
    lines: model.cost.lines.map((l) => ({ productSlug: l.productSlug, productName: l.productName, monthlyCents: l.monthlyCents, requiresQuote: l.requiresQuote, basis: l.basis })),
    operatingProfitCents: f?.annual.operatingProfitCents ?? null,
    breakEvenSessionsPerWeek: f?.breakEven.sessionsPerWeek ?? null,
  };
}

export function scenarioPayload(model: DerivedPracticeModel, catalogVersion: string, decision?: ArchitectureDecision): ScenarioPayload {
  return {
    kind: "heypsych-scenario",
    version: SCENARIO_PAYLOAD_VERSION,
    snapshot: snapshotOf(model, catalogVersion),
    ...(decision ? { decision: toStoredDecision(decision) } : {}),
  };
}

export function parseScenarioPayload(value: unknown): ScenarioPayload | null {
  const r = ScenarioPayloadZ.safeParse(value);
  return r.success ? (r.data as ScenarioPayload) : null;
}

function summaryFrom(snapshot: ScenarioSnapshot): ProjectCostSummary {
  // A saved snapshot records the price used, not the range of plans.
  const lines = snapshot.lines.map((l) => ({ ...l, isEstimate: false, maxMonthlyCents: l.monthlyCents }));
  return {
    lines,
    knownMonthlyCents: snapshot.knownMonthlyCents,
    knownMaxMonthlyCents: snapshot.knownMonthlyCents,
    unknownCount: lines.filter((l) => l.monthlyCents === null && !l.requiresQuote).length,
    quoteCount: lines.filter((l) => l.requiresQuote).length,
    isIncomplete: lines.some((l) => l.monthlyCents === null || l.requiresQuote),
    hasEstimatedLines: false,
    assumptions: [],
  };
}

export interface ScenarioChange {
  /** False when nothing the scenario depends on has changed. */
  changed: boolean;
  catalogChanged: boolean;
  software: CostChangeExplanation;
  profitDeltaCents: number | null;
  /** One sentence for the scenario list. */
  summary: string;
}

/** What changed for this scenario's practice between its save and today's catalog. */
export function changesSince(snapshot: ScenarioSnapshot, now: DerivedPracticeModel, catalogVersion: string): ScenarioChange {
  const software = explainCostChange(summaryFrom(snapshot), now.cost);
  const f = now.economics.status === "complete" ? now.economics.figures : null;
  const profitDeltaCents =
    f && snapshot.operatingProfitCents !== null ? f.annual.operatingProfitCents - snapshot.operatingProfitCents : null;
  const changed = software.lines.length > 0 || (profitDeltaCents !== null && profitDeltaCents !== 0);
  const money = (c: number) => `$${Math.round(Math.abs(c) / 100).toLocaleString("en-US")}`;
  let summary = "No change since you saved it.";
  if (changed) {
    const parts: string[] = [];
    for (const l of software.lines.slice(0, 3)) {
      if (l.kind === "repriced") {
        parts.push(
          l.beforeCents === null && l.afterCents !== null
            ? `${l.productName} now has a published price (${money(l.afterCents)}/mo)`
            : l.afterCents === null
              ? `${l.productName} no longer has a published price`
              : `${l.productName} ${l.afterCents > (l.beforeCents ?? 0) ? "rose" : "fell"} to ${money(l.afterCents)}/mo`
        );
      }
    }
    if (profitDeltaCents) parts.push(`operating profit ${profitDeltaCents > 0 ? "+" : "−"}${money(profitDeltaCents)}/yr`);
    summary = `Since you saved it: ${parts.join("; ")}.`;
  }
  return { changed, catalogChanged: snapshot.catalogVersion !== catalogVersion, software, profitDeltaCents, summary };
}
