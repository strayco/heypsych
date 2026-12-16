/**
 * The practice, answered: what a clinician sees first, read from the derived
 * practice model, the practice map and the setup plan.
 *
 * Pure. Every figure is the engines' own; this file chooses what to show
 * and in what words, never what it is.
 */

import type { PracticeProject } from "../schemas/practice-project";
import { buildSetupPlan, type SetupTask } from "../services/setup-plan-service";
import type { DerivedPracticeModel } from "../services/practice-model";
import type { WorldObjectId } from "../world/object-registry";
import type { PracticeMap } from "../world/practice-map";
import { deriveWorldState } from "../world/world-state";
import {
  compareWithSalary,
  formatDollars,
  type AssumptionKey,
  type EconomicsFigures,
  type EconomicsIssue,
  type ExcludedItem,
  type SalaryComparison,
} from "@/domains/practice-economics";
import { capabilityPhrase, describePractice, shortWorkName, workName } from "./language";

export interface RosterTool {
  slug: string;
  name: string;
  carries: WorldObjectId[];
  /** What it does here, in one or two words each. */
  work: string[];
  /** Work it carries only in part. */
  partly: string[];
  monthlyCents: number | null;
  /** "$69/mo", "Price not published", "Quote required". */
  priceText: string;
  suggested: boolean;
  existing: boolean;
  needsReview: boolean;
}

export interface RunwayPoint {
  month: number;
  /** Cash position: one-time costs out, then each month's operating cash. */
  cents: number;
}

export interface RunwayMonth {
  month: number;
  /** Operating cash that month (cash in minus costs, before the owner is paid). */
  netCents: number;
  /** Share of the full caseload booked that month. */
  caseloadShare: number;
}

export interface PracticeAnswers {
  identity: { title: string; facets: string[] };
  headcount: number;
  figures: EconomicsFigures | null;
  issues: EconomicsIssue[] | null;
  capacity: {
    /** Delivered sessions a week at a full caseload, across the practice. */
    perWeek: number;
    /** Booked sessions a week (before no-shows). */
    bookedPerWeek: number;
    breakEven: number | null;
    /** Sessions a week to also pay the salary being compared with. */
    salary: number | null;
    /** What each delivered session leaves after the costs that move with it. */
    contributionCents: number | null;
  } | null;
  runway: {
    points: RunwayPoint[];
    months: RunwayMonth[];
    /** A month of the salary being compared with, or null. */
    monthlyTargetCents: number | null;
    oneTimeCents: number;
    rampShortfallCents: number;
    reserveCents: number;
    totalCents: number;
    lowestCents: number;
    firstPositiveMonth: number | null;
    paybackMonth: number | null;
    fullCaseloadMonth: number | null;
    salaryMatchMonth: number | null;
    /** When cumulative practice cash, after setup costs, has caught up with the salary given up. */
    salaryLevelMonth: number | null;
  } | null;
  salary: SalaryComparison | null;
  roster: RosterTool[];
  open: { id: WorldObjectId; name: string }[];
  /** Work partly carried: the parts of it no tool here does. */
  gaps: { id: WorldObjectId; name: string; parts: string[] }[];
  /** Software at each tool's lowest published plan, and at its highest: the real cost lies between. */
  software: { knownMonthlyCents: number; knownMaxMonthlyCents: number; unpriced: number };
  steps: { total: number; next: SetupTask[] };
  certainty: { examples: AssumptionKey[]; excluded: ExcludedItem[]; unpriced: number };
  /**
   * Why the practice's money is not shown, or null when it is. HeyPsych's
   * example caseload and fees describe a therapy schedule; for a prescribing
   * practice they would be invented, so its money waits for the clinician's
   * own visits and fees.
   */
  withheld: string | null;
}

/** A prescribing practice's money waits for its own visits and fees: HeyPsych's examples describe therapy. */
export function withheldFor(profile: PracticeProject["profile"], examples: AssumptionKey[]): string | null {
  const prescribing = (profile.services ?? []).includes("medication-management") || (profile.roles ?? []).some((r) => r === "psychiatrist" || r === "psychiatric-np");
  if (!prescribing || !(examples.includes("clinicians") || examples.includes("payers"))) return null;
  return "HeyPsych’s example caseload and fees describe a therapy schedule, not medication management, so a prescribing practice’s money is shown once you set your own visits a week and fees.";
}

export function answerPractice(project: PracticeProject, model: DerivedPracticeModel, map: PracticeMap): PracticeAnswers {
  const profile = project.profile;
  const figures = model.economics.status === "complete" ? model.economics.figures : null;
  const salary = figures ? compareWithSalary(figures) : null;
  const existing = new Set(project.assignments.filter((a) => a.source === "existing").map((a) => a.productSlug));
  const review = new Set(project.assignments.filter((a) => a.needsReview).map((a) => a.productSlug));

  const roster: RosterTool[] = map.lanes.map((lane) => {
    const line = model.cost.lines.find((l) => l.productSlug === lane.slug);
    const monthlyCents = line?.monthlyCents ?? null;
    return {
      slug: lane.slug,
      name: lane.name,
      carries: lane.carries,
      work: lane.carries.map((id) => shortWorkName(id, profile)),
      partly: lane.carries.filter((id) => lane.cells[id] === "partial").map((id) => shortWorkName(id, profile)),
      monthlyCents,
      priceText: monthlyCents !== null ? `${formatDollars(monthlyCents)}/mo` : line?.requiresQuote ? "Quote required" : "Price not published",
      suggested: lane.suggested,
      existing: existing.has(lane.slug),
      needsReview: lane.needsReview || review.has(lane.slug),
    };
  });

  let runway: PracticeAnswers["runway"] = null;
  if (figures) {
    const s = figures.startup;
    const points: RunwayPoint[] = [{ month: 0, cents: -s.oneTimeCents }, ...figures.monthly.map((m) => ({ month: m.month, cents: m.cumulativeCents - s.oneTimeCents }))];
    runway = {
      points,
      months: figures.monthly.map((m) => ({ month: m.month, netCents: m.netCents, caseloadShare: m.caseloadShare })),
      monthlyTargetCents: salary ? Math.round(salary.targetAnnualCents / 12) : null,
      oneTimeCents: s.oneTimeCents,
      rampShortfallCents: s.rampShortfallCents,
      reserveCents: s.reserveCents,
      totalCents: s.totalCents,
      lowestCents: Math.min(...points.map((p) => p.cents)),
      firstPositiveMonth: s.firstPositiveMonth,
      paybackMonth: s.paybackMonth,
      fullCaseloadMonth: figures.monthly.find((m) => m.caseloadShare >= 0.999)?.month ?? null,
      salaryMatchMonth: salary?.matchMonth ?? null,
      salaryLevelMonth: salary?.levelMonth ?? null,
    };
  }

  const plan = buildSetupPlan(project, deriveWorldState(project));
  const tasks = plan.groups.flatMap((g) => g.tasks);
  const done = new Set(tasks.filter((t) => t.status === "done").map((t) => t.taskId));
  // Within a step, the tool carrying most of the practice comes first.
  const weight = new Map(map.lanes.map((l) => [l.name, l.carries.length]));
  const next = tasks
    .map((t, i) => ({ t, i }))
    .filter(({ t }) => t.status !== "done" && t.dependsOn.every((d) => done.has(d)))
    .sort((a, b) => (a.t.category === b.t.category ? (weight.get(b.t.productName ?? "") ?? 0) - (weight.get(a.t.productName ?? "") ?? 0) : 0) || a.i - b.i)
    .slice(0, 3)
    .map(({ t }) => t);

  return {
    identity: describePractice(profile, model.headcount),
    headcount: model.headcount,
    figures,
    issues: model.economics.status === "invalid" ? model.economics.issues : null,
    capacity: figures
      ? {
          perWeek: figures.volume.deliveredPerWeek,
          bookedPerWeek: model.assumptions.clinicians.reduce((t, g) => t + g.count * g.sessionsPerWeek, 0),
          breakEven: figures.breakEven.sessionsPerWeek,
          salary: figures.breakEven.withOwnerTarget?.sessionsPerWeek ?? null,
          contributionCents: figures.perSession?.contributionCents ?? null,
        }
      : null,
    runway,
    salary,
    roster,
    open: map.stations.filter((s) => s.state === "open" && !s.isExternal).map((s) => ({ id: s.objectId, name: workName(s.objectId, profile) })),
    gaps: map.stations
      .filter((s) => s.state === "partial" && s.missingCapabilityIds.length > 0)
      .map((s) => ({ id: s.objectId, name: workName(s.objectId, profile), parts: s.missingCapabilityIds.map(capabilityPhrase) })),
    software: { knownMonthlyCents: model.cost.knownMonthlyCents, knownMaxMonthlyCents: model.cost.knownMaxMonthlyCents, unpriced: model.cost.unknownCount + model.cost.quoteCount },
    steps: { total: plan.totalTasks, next },
    certainty: {
      examples: model.economics.status === "complete" ? model.economics.examples : [],
      excluded: model.economics.status === "complete" ? model.economics.excluded : [],
      unpriced: model.cost.unknownCount + model.cost.quoteCount,
    },
    withheld: withheldFor(profile, model.economics.status === "complete" ? model.economics.examples : []),
  };
}
