/**
 * What a change does to the practice: the native explanation of a
 * transition between two versions of one practice.
 *
 * Read in causal order, the way the engines compute it: the practice's shape
 * decides the work it needs (relevance engine), the work decides the tools
 * (optimizer), shape and tools decide the money (cost and economics
 * engines), and all of it decides what is uncertain and what has to happen
 * next (setup plan). Every statement is built from the two derived models;
 * nothing is estimated here and nothing is invented to fill a sentence.
 */

import { isCapabilityApplicable } from "../adapters/profile-to-fingerprint";
import type { CapabilityId } from "../schemas/lifecycle";
import type { PracticeProject } from "../schemas/practice-project";
import type { ProductArchitectureMetadata } from "../schemas/product-metadata";
import { buildSetupPlan } from "../services/setup-plan-service";
import { derivePracticeModel, type DerivedPracticeModel } from "../services/practice-model";
import { WORLD_OBJECTS, type WorldObjectId } from "../world/object-registry";
import { derivePracticeMap, type PracticeMap } from "../world/practice-map";
import { deriveWorldState } from "../world/world-state";
import { compareWithSalary, firstYearOperatingCash, formatDollars, formatPercent, formatSessions, type AssumptionKey, type EconomicsFigures } from "@/domains/practice-economics";
import { capabilityPhrase, capitalize, list, plural, shortWorkName, workName, workTitle, workVerb } from "./language";
import type { WhatIfKind } from "./what-ifs";

export interface PracticeSnapshot {
  project: PracticeProject;
  model: DerivedPracticeModel;
  map: PracticeMap;
}

export function snapshotOf(project: PracticeProject, metadataMap: Map<string, ProductArchitectureMetadata>): PracticeSnapshot {
  return { project, model: derivePracticeModel(project, metadataMap), map: derivePracticeMap(project, metadataMap) };
}

export type ChangeTopic = "work" | "tools" | "money" | "unknowns" | "steps";

/**
 * What a line says about the practice, for reading a change as a whole:
 * what changes, what stays, what costs more or less, what is no longer
 * needed, what it takes, what is not known, and the outcomes (profit,
 * break-even, payback) the figures show.
 */
export type ChangeKind = "change" | "same" | "cost" | "gone" | "takes" | "unknown" | "outcome";

export interface ChangeLine {
  topic: ChangeTopic;
  kind: ChangeKind;
  text: string;
}

export interface ChangeFragment {
  text: string;
  /** Whether the change is better or worse for the practice; neutral when it is neither. */
  tone: "better" | "worse" | "neutral";
}

export interface PracticeChange {
  lines: ChangeLine[];
  /** One or two short consequences for a list: the figures that matter most for this kind of change. */
  headline: ChangeFragment[];
  work: {
    added: WorldObjectId[];
    removed: WorldObjectId[];
    deepened: { id: WorldObjectId; capabilities: CapabilityId[] }[];
    thinned: { id: WorldObjectId; capabilities: CapabilityId[] }[];
    nowOpen: WorldObjectId[];
    nowCovered: WorldObjectId[];
  };
  tools: { added: string[]; removed: string[]; replaced: { from: string; to: string }[]; kept: string[] };
  isEmpty: boolean;
}

type Kind = WhatIfKind | "assumption" | "other";

const figuresOf = (s: PracticeSnapshot): EconomicsFigures | null =>
  s.model.economics.status === "complete" ? s.model.economics.figures : null;

const neededCapabilities = (id: WorldObjectId, project: PracticeProject) =>
  WORLD_OBJECTS[id].capabilityIds.filter((c) => isCapabilityApplicable(c, project.profile));

const money = (cents: number) => formatDollars(Math.abs(cents));
const isOrAre = (n: number) => (n === 1 ? "is" : "are");

const EXAMPLE_WORDS: Partial<Record<AssumptionKey, string>> = {
  clinicians: "the caseload",
  payers: "the fees and payer mix",
  attendance: "the no-show rate",
  billing: "billing and card fees",
  rent: "rent",
  staff: "staff costs",
  malpractice: "malpractice insurance",
  marketing: "marketing",
  other: "other costs",
  startup: "startup costs",
  reserve: "the reserve",
  ramp: "how fast the caseload fills",
};

export function explainChange(before: PracticeSnapshot, after: PracticeSnapshot, kind: Kind = "other"): PracticeChange {
  const lines: ChangeLine[] = [];
  const pa = after.project.profile;

  // ---- Work: what the practice needs done ---------------------------------
  const stationsBefore = new Map(before.map.stations.map((s) => [s.objectId, s]));
  const stationsAfter = new Map(after.map.stations.map((s) => [s.objectId, s]));
  const added = after.map.stations.filter((s) => !stationsBefore.has(s.objectId) && !s.isExternal).map((s) => s.objectId);
  const removed = before.map.stations.filter((s) => !stationsAfter.has(s.objectId) && !s.isExternal).map((s) => s.objectId);
  const deepened: PracticeChange["work"]["deepened"] = [];
  const thinned: PracticeChange["work"]["thinned"] = [];
  for (const s of after.map.stations) {
    if (s.isExternal || !stationsBefore.has(s.objectId)) continue;
    const b = new Set(neededCapabilities(s.objectId, before.project));
    const a = neededCapabilities(s.objectId, after.project);
    const more = a.filter((c) => !b.has(c));
    const fewer = [...b].filter((c) => !a.includes(c));
    if (more.length) deepened.push({ id: s.objectId, capabilities: more });
    if (fewer.length) thinned.push({ id: s.objectId, capabilities: fewer });
  }
  const covered = (state: string | undefined) => state === "supported" || state === "partial";
  const nowOpen = after.map.stations
    .filter((s) => s.state === "open" && stationsBefore.get(s.objectId)?.state !== "open")
    .map((s) => s.objectId);
  const nowCovered = after.map.stations
    .filter((s) => covered(s.state) && stationsBefore.get(s.objectId)?.state === "open")
    .map((s) => s.objectId);

  for (const id of added) {
    const caps = neededCapabilities(id, after.project);
    lines.push({
      topic: "work",
      kind: "change",
      text: caps.length <= 1 ? `Adds ${caps[0] ? capabilityPhrase(caps[0]) : workName(id, pa)}.` : `Adds ${workName(id, pa)}: ${list(caps.map(capabilityPhrase))}.`,
    });
  }
  if (removed.length) lines.push({ topic: "work", kind: "gone", text: `No longer needs ${list(removed.map((id) => workName(id, before.project.profile)))}.` });
  // A single nicety coming or going (reviews, payment plans) is not a change
  // in what the practice does; a function gaining or losing a body of work is.
  for (const d of deepened) {
    if (d.capabilities.length < 2) continue;
    lines.push({ topic: "work", kind: "change", text: `${workTitle(d.id)} now includes ${list(d.capabilities.map(capabilityPhrase))}.` });
  }
  for (const t of thinned) {
    if (removed.includes(t.id) || t.capabilities.length < 2) continue;
    lines.push({ topic: "work", kind: "gone", text: `${workTitle(t.id)} no longer needs ${list(t.capabilities.map(capabilityPhrase), "or")}.` });
  }

  // ---- Tools: what does the work -----------------------------------------
  const lanesBefore = new Map(before.map.lanes.map((l) => [l.slug, l]));
  const lanesAfter = new Map(after.map.lanes.map((l) => [l.slug, l]));
  const toolsAdded = after.map.lanes.filter((l) => !lanesBefore.has(l.slug));
  const toolsRemoved = before.map.lanes.filter((l) => !lanesAfter.has(l.slug));
  const kept = after.map.lanes.filter((l) => lanesBefore.has(l.slug)).map((l) => l.slug);
  // A tool coming in replaces the one going out whose work it takes over most.
  const replaced: { from: string; to: string }[] = [];
  const free = new Set(toolsAdded.map((l) => l.slug));
  for (const out of [...toolsRemoved].sort((a, b) => b.carries.length - a.carries.length)) {
    let best: { slug: string; overlap: number } | null = null;
    for (const inc of toolsAdded) {
      if (!free.has(inc.slug)) continue;
      const overlap = inc.carries.filter((c) => out.carries.includes(c)).length;
      if (overlap > 0 && (!best || overlap > best.overlap)) best = { slug: inc.slug, overlap };
    }
    if (best) {
      replaced.push({ from: out.slug, to: best.slug });
      free.delete(best.slug);
    }
  }
  const replacedFrom = new Set(replaced.map((r) => r.from));
  const nameAfter = (slug: string) => lanesAfter.get(slug)?.name ?? slug;
  const nameBefore = (slug: string) => lanesBefore.get(slug)?.name ?? slug;
  for (const r of replaced) lines.push({ topic: "tools", kind: "change", text: `${nameAfter(r.to)} replaces ${nameBefore(r.from)}.` });
  for (const l of toolsAdded.filter((x) => free.has(x.slug))) {
    // Work it takes over from a tool that stays (a platform keeps the rest of its work) is a replacement there, said as one.
    const takenFrom = new Map<string, WorldObjectId[]>();
    const fresh: WorldObjectId[] = [];
    for (const id of l.carries) {
      const was = before.map.stations.find((s) => s.objectId === id)?.carriers ?? [];
      const now = after.map.stations.find((s) => s.objectId === id)?.carriers ?? [];
      const gone = was.filter((c) => !now.includes(c) && lanesAfter.has(c));
      if (gone.length === 0) fresh.push(id);
      for (const g of gone) takenFrom.set(g, [...(takenFrom.get(g) ?? []), id]);
    }
    for (const [g, ids] of takenFrom) lines.push({ topic: "tools", kind: "change", text: `${l.name} replaces ${nameBefore(g)} for ${list(ids.map((c) => shortWorkName(c, pa)))}.` });
    if (fresh.length) lines.push({ topic: "tools", kind: "change", text: `Adds ${l.name} for ${list(fresh.map((c) => shortWorkName(c, pa)))}.` });
  }
  const dropped = toolsRemoved.filter((l) => !replacedFrom.has(l.slug));
  const existingGone = before.project.assignments.filter((a) => a.source === "existing" && toolsRemoved.some((l) => l.slug === a.productSlug)).map((a) => a.productName);
  if (dropped.length) lines.push({ topic: "tools", kind: "change", text: `Drops ${list(dropped.map((l) => l.name))}.` });
  const toolsChanged = toolsAdded.length > 0 || toolsRemoved.length > 0;
  if (toolsChanged && kept.length) lines.push({ topic: "tools", kind: "same", text: `Keeps ${list(kept.map(nameAfter))}.` });
  else if (!toolsChanged && kept.length && kind !== "tools" && kind !== "assumption") lines.push({ topic: "tools", kind: "same", text: "Keeps the same tools." });
  for (const id of nowOpen) {
    if (removed.includes(id)) continue;
    lines.push({ topic: "tools", kind: "takes", text: `${capitalize(workName(id, pa))} ${workVerb(id)} not covered by these tools; what covering it costs is not included.` });
  }
  if (nowCovered.length) lines.push({ topic: "tools", kind: "change", text: `${capitalize(list(nowCovered.map((id) => workName(id, pa))))} ${nowCovered.length === 1 ? workVerb(nowCovered[0]) : "are"} now covered.` });
  // Work the change brings in that no tool in the new version carries.
  const carriedAfter = new Set(after.project.assignments.flatMap((a) => a.capabilityIds));
  const broughtIn = [
    ...added.filter((id) => !nowOpen.includes(id)).flatMap((id) => neededCapabilities(id, after.project)),
    ...deepened.flatMap((d) => d.capabilities),
  ];
  const uncovered = [...new Set(broughtIn)].filter((c) => !carriedAfter.has(c));
  if (uncovered.length && after.project.assignments.length) {
    lines.push({ topic: "tools", kind: "takes", text: `These tools do not cover ${list(uncovered.map(capabilityPhrase), "or")}; what covering ${uncovered.length === 1 ? "it" : "them"} costs (a service, or your time) is not included.` });
  }

  if (existingGone.length) {
    lines.push({ topic: "unknowns", kind: "takes", text: `Moving off ${list([...new Set(existingGone)])} has costs this does not include: exporting records, setting up again and the time it takes.` });
  }

  // ---- Money: from the economics and cost engines -------------------------
  const fb = figuresOf(before);
  const fa = figuresOf(after);
  const headline: ChangeFragment[] = [];
  const softwareDelta = after.model.cost.knownMonthlyCents - before.model.cost.knownMonthlyCents;
  if (fb && fa) {
    const profitDelta = fa.annual.operatingProfitCents - fb.annual.operatingProfitCents;
    // A tool change moves profit by exactly its software cost; the software
    // line already says so.
    const onlySoftware = kind === "tools" && Math.abs(profitDelta + softwareDelta * 12) < 100;
    if (Math.abs(profitDelta) >= 100 && !onlySoftware) {
      lines.push({ topic: "money", kind: "outcome", text: `Earns ${money(profitDelta)} ${profitDelta > 0 ? "more" : "less"} a year at a full caseload${profitCause(before, after, kind)}.` });
    }
    const beB = fb.breakEven.sessionsPerWeek;
    const beA = fa.breakEven.sessionsPerWeek;
    const beyond = (be: number) => (be > fa.volume.deliveredPerWeek ? `, more than a full caseload (${formatSessions(fa.volume.deliveredPerWeek)})` : "");
    if (beB !== null && beA !== null && Math.abs(beA - beB) >= 0.05) {
      lines.push({ topic: "money", kind: "outcome", text: `Breaks even at ${formatSessions(beA)} sessions a week instead of ${formatSessions(beB)}${beyond(beA)}.` });
    } else if (beB !== null && beA === null) {
      lines.push({ topic: "money", kind: "outcome", text: "Never breaks even at these numbers." });
    } else if (beB === null && beA !== null) {
      lines.push({ topic: "money", kind: "outcome", text: `Now breaks even, at ${formatSessions(beA)} sessions a week${beyond(beA)}.` });
    }
    const capB = fb.volume.deliveredPerWeek;
    const capA = fa.volume.deliveredPerWeek;
    if (Math.abs(capA - capB) >= 0.5) {
      lines.push({ topic: "money", kind: "change", text: `A full caseload is ${formatSessions(capA)} sessions a week instead of ${formatSessions(capB)}.` });
    }
    const startDelta = fa.startup.totalCents - fb.startup.totalCents;
    const opening = pa.stage === "new" || pa.stage === undefined;
    // Only a material difference: $100 and 2% of what opening takes ($500 for a tool change).
    const material = Math.max(kind === "tools" ? 50_000 : 10_000, Math.round(0.02 * Math.max(fa.startup.totalCents, fb.startup.totalCents)));
    if (Math.abs(startDelta) >= material && (fa.startup.totalCents > 0 || fb.startup.totalCents > 0)) {
      lines.push({
        topic: "money",
        kind: "cost",
        text: opening
          ? `Needs ${formatDollars(fa.startup.totalCents)} to open instead of ${formatDollars(fb.startup.totalCents)}${startupCause(before, after)}.`
          : `Needs ${formatDollars(fa.startup.totalCents)} in cash to carry the change instead of ${formatDollars(fb.startup.totalCents)}${startupCause(before, after)}.`,
      });
    }
    // Leaving a job: when the practice draws level with it, counting setup costs once.
    const salaryB = compareWithSalary(fb);
    const salaryA = compareWithSalary(fa);
    if (salaryA && salaryB && salaryA.levelMonth !== salaryB.levelMonth) {
      lines.push({
        topic: "money",
        kind: "outcome",
        text:
          salaryA.levelMonth === null
            ? "No longer draws level with your job within two years."
            : salaryB.levelMonth === null
              ? `Now draws level with your job by month ${salaryA.levelMonth}.`
              : `Draws level with your job by month ${salaryA.levelMonth} instead of ${salaryB.levelMonth}.`,
      });
    }
    // How fast the caseload fills changes the first year, not a full one.
    const firstYearDelta = firstYearOperatingCash(fa) - firstYearOperatingCash(fb);
    if (kind === "pace" && Math.abs(firstYearDelta) >= 100) {
      lines.push({
        topic: "money",
        kind: "outcome",
        text: `Brings in ${money(firstYearDelta)} ${firstYearDelta > 0 ? "more" : "less"} operating cash in the first 12 months${Math.abs(profitDelta) < 100 ? "; a year at a full caseload is the same" : ""}.`,
      });
    }
    const pbB = fb.startup.paybackMonth;
    const pbA = fa.startup.paybackMonth;
    if (pbB !== pbA && fa.startup.oneTimeCents > 0) {
      lines.push({
        topic: "money",
        kind: "outcome",
        text: pbA === null ? "Setup costs are not repaid within two years." : pbB === null ? `Setup costs repaid by month ${pbA}.` : `Setup costs repaid by month ${pbA} instead of ${pbB}.`,
      });
    }
    headline.push(...headlineFor(kind, { profitDelta, startDelta, beA, beB, softwareDelta, before, after, added, haveFigures: true, firstYearDelta, pbA, pbB, levelA: salaryA?.levelMonth, levelB: salaryB?.levelMonth }));
  }
  const unpricedNow = after.model.cost.unknownCount + after.model.cost.quoteCount;
  if (softwareDelta !== 0) {
    lines.push({
      topic: "money",
      kind: "cost",
      text: `Software ${formatDollars(before.model.cost.knownMonthlyCents)} → ${formatDollars(after.model.cost.knownMonthlyCents)} a month${softwareCause(before, after)}${unpricedNow ? `, plus ${plural(unpricedNow, "tool")} without a published price` : ""}.`,
    });
  }
  if (!fb || !fa) headline.push(...headlineFor(kind, { profitDelta: 0, startDelta: 0, beA: null, beB: null, softwareDelta, before, after, added, haveFigures: false }));

  // ---- Unknowns -----------------------------------------------------------
  if (fa && after.model.economics.status === "complete") {
    const exB = new Set(before.model.economics.status === "complete" ? before.model.economics.examples : []);
    const newExamples = after.model.economics.examples.filter((k) => !exB.has(k));
    const insuranceIn = after.model.assumptions.payers.find((p) => p.kind === "insurance");
    const insuranceBefore = before.model.assumptions.payers.some((p) => p.kind === "insurance");
    if (insuranceIn && !insuranceBefore) {
      if (after.model.economics.examples.includes("payers")) {
        lines.push({ topic: "unknowns", kind: "unknown", text: `The insurance rate (${formatDollars(insuranceIn.ratePerSessionCents)} a session) is an example until you set yours; real rates differ by plan and by session length.` });
      }
      lines.push({ topic: "unknowns", kind: "unknown", text: "Not modeled: how fast an insurance caseload fills, and the wait to be credentialed with each plan before its payments start. The caseload here fills as it did before." });
    } else if (newExamples.length) {
      const words = newExamples.map((k) => EXAMPLE_WORDS[k]).filter((w): w is string => !!w);
      if (words.length) lines.push({ topic: "unknowns", kind: "unknown", text: `${capitalize(list(words))} ${isOrAre(words.length)} ${words.length === 1 ? "an example" : "examples"} until you set ${words.length === 1 ? "it" : "them"}.` });
    }
  }
  const unpricedB = before.model.cost.unknownCount + before.model.cost.quoteCount;
  const unpricedA = after.model.cost.unknownCount + after.model.cost.quoteCount;
  if (unpricedA > unpricedB) {
    const n = unpricedA - unpricedB;
    lines.push({ topic: "unknowns", kind: "unknown", text: `${plural(n, "more tool")} ${n === 1 ? "has" : "have"} no published price, so software is a floor.` });
  } else if (unpricedA < unpricedB) {
    lines.push({ topic: "unknowns", kind: "change", text: unpricedA === 0 ? "Every tool now has a published price." : `${plural(unpricedB - unpricedA, "tool")} fewer without a published price.` });
  }

  // ---- What has to happen -------------------------------------------------
  const tasksOf = (s: PracticeSnapshot) => buildSetupPlan(s.project, deriveWorldState(s.project)).groups.flatMap((g) => g.tasks);
  const taskIdsBefore = new Set(tasksOf(before).map((t) => t.taskId));
  const newTasks = tasksOf(after).filter((t) => !taskIdsBefore.has(t.taskId));
  const signUps = newTasks.filter((t) => t.category === "procure" && t.productName).map((t) => t.productName!);
  const agreements = newTasks.filter((t) => t.taskId.startsWith("baa:") && t.productName).map((t) => t.productName!);
  if (signUps.length) {
    const lead = after.project.profile.stage === "new" || after.project.profile.stage === undefined ? "Before you open" : "To make the change";
    lines.push({
      topic: "steps",
      kind: "takes",
      text: `${lead}: sign up with ${list(signUps)}${agreements.length ? `, and sign a HIPAA business associate agreement with ${list(agreements)}, which will handle client information` : ""}.`,
    });
  }
  const decisions = newTasks.filter((t) => t.category === "decide").map((t) => t.taskId.replace(/^decide:/, "") as WorldObjectId);
  if (decisions.length) lines.push({ topic: "steps", kind: "takes", text: `Still to decide: how you will handle ${list(decisions.map((id) => workName(id, pa)))}.` });

  return {
    lines,
    headline: headline.slice(0, 2),
    work: { added, removed, deepened, thinned, nowOpen, nowCovered },
    tools: { added: toolsAdded.map((l) => l.slug), removed: toolsRemoved.map((l) => l.slug), replaced, kept },
    isEmpty: lines.filter((l) => l.text !== "Keeps the same tools.").length === 0,
  };
}

// ============================================================================
// CAUSES: why a figure moved, from the assumptions that moved it
// ============================================================================

function profitCause(before: PracticeSnapshot, after: PracticeSnapshot, kind: Kind): string {
  const a = after.model.assumptions;
  const b = before.model.assumptions;
  if (kind === "team") {
    const split = a.clinicians.find((g) => g.pay.kind === "percent-of-collections");
    if (split && split.pay.kind === "percent-of-collections" && after.model.headcount > before.model.headcount) {
      return `, after paying the new clinician ${formatPercent(split.pay.rate)} of what they collect`;
    }
  }
  if (kind === "payment") {
    const insA = a.payers.find((p) => p.kind === "insurance");
    const insB = b.payers.find((p) => p.kind === "insurance");
    const examples = after.model.economics.status === "complete" && after.model.economics.examples.includes("payers");
    if (insA && !insB) return ` at ${examples ? "the example" : "your"} insurance rate of ${formatDollars(insA.ratePerSessionCents)} a session`;
  }
  if (kind === "delivery") {
    if (a.fixedMonthly.rent === 0 && (b.fixedMonthly.rent ?? 0) > 0) return ", with no office rent";
    if ((a.fixedMonthly.rent ?? 0) > 0 && b.fixedMonthly.rent === 0) return `, with ${formatDollars(a.fixedMonthly.rent ?? 0)} a month in office rent`;
  }
  return "";
}

function startupCause(before: PracticeSnapshot, after: PracticeSnapshot): string {
  const lag = (s: PracticeSnapshot) => Math.max(0, ...s.model.assumptions.payers.map((p) => p.paymentLagMonths));
  const la = lag(after);
  if (la > lag(before)) return `, because insurance pays ${plural(la, "month")} after the session`;
  const items = (s: PracticeSnapshot) => new Set(s.model.assumptions.startupCosts.map((i) => i.id));
  const ia = items(after);
  const ib = items(before);
  if (ia.has("equipment") && ib.has("furnishing")) return ", equipping a home office instead of furnishing one";
  if (ia.has("furnishing") && ib.has("equipment")) return ", furnishing an office";
  return "";
}

function softwareCause(before: PracticeSnapshot, after: PracticeSnapshot): string {
  if (after.model.headcount === before.model.headcount) return "";
  const perClinician = after.model.cost.lines.some((l) => /provider|clinician|seat|user/.test(l.basis));
  return perClinician ? `, with per-clinician prices for ${plural(after.model.headcount, "clinician")}` : "";
}

// ============================================================================
// HEADLINE: the one or two consequences a list shows
// ============================================================================

function headlineFor(
  kind: Kind,
  d: {
    profitDelta: number;
    startDelta: number;
    beA: number | null;
    beB: number | null;
    softwareDelta: number;
    before: PracticeSnapshot;
    after: PracticeSnapshot;
    added: WorldObjectId[];
    haveFigures?: boolean;
    /** Operating cash over the first 12 months, after minus before. */
    firstYearDelta?: number;
    pbA?: number | null;
    pbB?: number | null;
    /** The month the practice draws level with a salary, after and before; undefined without a salary. */
    levelA?: number | null;
    levelB?: number | null;
  }
): ChangeFragment[] {
  const level = (): ChangeFragment | null =>
    d.levelA !== undefined && d.levelB !== undefined && d.levelA !== d.levelB
      ? { text: d.levelA === null ? "not level with your job in two years" : `level with your job by month ${d.levelA}`, tone: d.levelB === null || (d.levelA !== null && d.levelA < d.levelB) ? "better" : "worse" }
      : null;
  const startup = (): ChangeFragment | null =>
    Math.abs(d.startDelta) >= 10_000 ? { text: `${money(d.startDelta)} ${d.startDelta > 0 ? "more" : "less"} to open`, tone: d.startDelta > 0 ? "worse" : "better" } : null;
  const breakEven = (): ChangeFragment | null =>
    d.beA !== null && d.beB !== null && Math.abs(d.beA - d.beB) >= 0.05 ? { text: `breaks even at ${formatSessions(d.beA)} a week`, tone: d.beA > d.beB ? "worse" : "better" } : null;
  const unpricedUp = d.after.model.cost.unknownCount + d.after.model.cost.quoteCount > d.before.model.cost.unknownCount + d.before.model.cost.quoteCount;
  const software = (): ChangeFragment | null =>
    unpricedUp
      ? { text: "a price not published", tone: "neutral" }
      : d.softwareDelta !== 0
        ? { text: d.softwareDelta > 0 ? `${money(d.softwareDelta)} more a month in software` : `${money(d.softwareDelta)} less a month in software`, tone: d.softwareDelta > 0 ? "worse" : "better" }
        : null;
  const vendors = (): ChangeFragment | null => {
    const b = d.before.map.lanes.length;
    const a = d.after.map.lanes.length;
    return a !== b ? { text: `${plural(a, "tool")} instead of ${b}`, tone: a < b ? "better" : "neutral" } : null;
  };
  const work = (): ChangeFragment | null =>
    d.added.length ? { text: `adds ${list(d.added.map((id) => shortWorkName(id, d.after.project.profile)))}`, tone: "neutral" } : null;
  const firstYear = (): ChangeFragment | null =>
    d.firstYearDelta !== undefined && Math.abs(d.firstYearDelta) >= 100
      ? { text: `${money(d.firstYearDelta)} ${d.firstYearDelta > 0 ? "more" : "less"} in the first 12 months`, tone: d.firstYearDelta > 0 ? "better" : "worse" }
      : null;
  const payback = (): ChangeFragment | null =>
    d.pbA !== undefined && d.pbB !== undefined && d.pbA !== d.pbB
      ? { text: d.pbA === null ? "setup not repaid in two years" : `setup repaid by month ${d.pbA}`, tone: d.pbB === null || (d.pbA !== null && d.pbA < d.pbB) ? "better" : "worse" }
      : null;
  const covered = (): ChangeFragment | null => {
    const open = (s: PracticeSnapshot) => s.map.counts.open;
    const delta = open(d.before) - open(d.after);
    return delta > 0 ? { text: `covers ${plural(delta, "more function")}`, tone: "better" } : null;
  };
  // Every change leads with the same unit (a year's operating profit, in
  // words, so it reads without colour), then the one consequence that is
  // not money and matters most for that kind of change.
  const year = (): ChangeFragment | null =>
    d.beA === null && d.beB === null && d.profitDelta === 0 && !d.haveFigures
      ? null
      : unpricedUp
        ? { text: "a year: not known (a price is not published)", tone: "neutral" }
        : Math.abs(d.profitDelta) >= 100
        ? { text: `${money(d.profitDelta)} ${d.profitDelta > 0 ? "more" : "less"} a year`, tone: d.profitDelta > 0 ? "better" : "worse" }
        : { text: "no change a year", tone: "neutral" };
  const secondary: Record<Kind, (() => ChangeFragment | null)[]> = {
    payment: [breakEven, work, startup],
    team: [work, breakEven, software],
    delivery: [startup, breakEven, work],
    service: [work, software],
    tools: [vendors, covered, software],
    pace: [level, payback, startup, breakEven],
    assumption: [breakEven],
    other: [breakEven, software],
  };
  const second = secondary[kind].map((f) => f()).find((f): f is ChangeFragment => !!f);
  // A slower or faster start changes the first year, not a full one.
  const first = (kind === "pace" ? firstYear() : null) ?? year() ?? software() ?? work();
  const order: Record<Kind, (() => ChangeFragment | null)[]> = {
    payment: [() => first, () => second ?? null],
    team: [() => first, () => second ?? null],
    delivery: [() => first, () => second ?? null],
    service: [() => first, () => second ?? null],
    tools: [() => first, () => second ?? null],
    pace: [() => first, () => second ?? null],
    assumption: [() => first, () => second ?? null],
    other: [() => first, () => second ?? null],
  };
  return order[kind].map((f) => f()).filter((f): f is ChangeFragment => !!f);
}
