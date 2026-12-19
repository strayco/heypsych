/**
 * A change, read across the whole practice: which stages it reaches, the
 * figures it moves, and, in six plain groups, what changes, what stays the
 * same, what costs more or less, what is no longer needed, what it takes
 * and what is not known yet.
 *
 * Built only from `explainChange` (every line already tagged with its kind)
 * and from the two derived practice models the change compares: their
 * practice maps, the economics engine's figures and the assumptions the
 * engine ran on. Nothing here estimates, prices or ranks; it differences
 * the engines' own outputs and says so in words.
 */

import { isCapabilityApplicable } from "../adapters/profile-to-fingerprint";
import { WORLD_OBJECTS, type WorldObjectId } from "../world/object-registry";
import type { ProductArchitectureMetadata } from "../schemas/product-metadata";
import { getCapability, type CapabilityId, type LifecycleStageId } from "../schemas/lifecycle";
import { videoStart } from "./telehealth";
import { JOURNEY, type JourneyStageId, type PracticeMap } from "../world/practice-map";
import { formatDollars, formatPercent, formatSessions, type EconomicsFigures, type Payer } from "@/domains/practice-economics";
import { ATLAS_STAGES } from "@/domains/landscape/atlas";
import type { ChangeKind, PracticeChange, PracticeSnapshot } from "./consequences";
import { capabilityPhrase, capitalize, DELIVERY_WORDS, list, plural, shortWorkName } from "./language";
import type { WhatIfKind } from "./what-ifs";

export type ConsequenceGroupId = "changes" | "same" | "costs" | "gone" | "takes" | "unknown";

export interface ConsequenceGroup {
  id: ConsequenceGroupId;
  title: string;
  lines: string[];
}

export interface StageImpact {
  stageId: JourneyStageId;
  /** Whether the change reaches this stage's work, tools or money. */
  affected: boolean;
  /** A few words on what changes there, most important first. */
  notes: string[];
}

export interface ConsequenceFigure {
  id: "profit" | "collected" | "late-fees" | "expenses" | "open" | "break-even" | "software";
  label: string;
  now: string;
  next: string;
  /** The difference in words ("$45,215 less"), or null when it is not a number. */
  delta: string | null;
  tone: "better" | "worse" | "neutral";
}

export interface ConsequenceView {
  /** The change leaves the model as it is; `groups` still say why. */
  isEmpty: boolean;
  stages: StageImpact[];
  /** What a function in the practice gains, loses or changes hands, for marking it where it is shown. */
  stations: Partial<Record<WorldObjectId, string>>;
  figures: ConsequenceFigure[];
  /** Why the outcomes moved, in the engines' words (profit, break-even, payback). */
  outcomes: string[];
  groups: ConsequenceGroup[];
}

const STAGE_TITLES: Record<JourneyStageId, string> = { found: "Access", welcome: "Intake", care: "Care", paid: "Billing", run: "Operations" };

const stageOf = (id: WorldObjectId): JourneyStageId | null => JOURNEY.find((s) => s.objectIds.includes(id))?.id ?? null;

/**
 * Where in a client's path a kind of work is done, from the capability's
 * lifecycle stage (`schemas/lifecycle.ts`). It can differ from the function
 * whose tool does it: the billing system checks a client's insurance
 * benefits, but the check happens at intake, before the first session
 * (eligibility verification is an access-stage capability).
 */
const LIFECYCLE_STAGE: Record<LifecycleStageId, JourneyStageId> = { grow: "found", access: "welcome", engage: "welcome", care: "care", revenue: "paid", operate: "run" };

const PATH_ORDER = JOURNEY.map((s) => s.id);

/**
 * A function's work, split by the stage of the client's path where each
 * part is done, the function's own stage first. Only a part done earlier in
 * the path than its function moves (a benefits check, before the first
 * session); everything else stays with the function that does it.
 */
function byWhereDone(id: WorldObjectId, capabilities: CapabilityId[]): [JourneyStageId, CapabilityId[]][] {
  const home = stageOf(id);
  if (!home) return [];
  const out = new Map<JourneyStageId, CapabilityId[]>([[home, []]]);
  for (const c of capabilities) {
    const lifecycle = getCapability(c)?.stageId;
    const done = lifecycle ? LIFECYCLE_STAGE[lifecycle] : undefined;
    const at = done && PATH_ORDER.indexOf(done) < PATH_ORDER.indexOf(home) ? done : home;
    out.set(at, [...(out.get(at) ?? []), c]);
  }
  return [...out].filter(([, caps]) => caps.length > 0);
}

const figuresOf = (s: PracticeSnapshot): EconomicsFigures | null => (s.model.economics.status === "complete" ? s.model.economics.figures : null);

const KIND_GROUP: Record<Exclude<ChangeKind, "outcome">, ConsequenceGroupId> = {
  change: "changes",
  same: "same",
  cost: "costs",
  gone: "gone",
  takes: "takes",
  unknown: "unknown",
};

/** What the atlas records a practice must meet for a kind of work, when the work is new to the practice. */
function requirementFor(capability: string): string | null {
  for (const stage of ATLAS_STAGES) {
    for (const area of stage.areas) {
      if ((area.capabilities as string[]).includes(capability) && area.requirements?.length) return area.requirements[0];
    }
  }
  return null;
}

function payerWords(p: Payer, example: boolean): string {
  const rate = `${formatDollars(p.ratePerSessionCents)} a session${example ? " (an example)" : ""}`;
  return p.kind === "insurance" ? `insurers at ${rate}` : `clients directly at ${rate}`;
}

/** The figures a change moves, now and with the change. Money a prescribing practice has not set is never shown. */
function figureRows(before: PracticeSnapshot, after: PracticeSnapshot, withheld: boolean): ConsequenceFigure[] {
  const out: ConsequenceFigure[] = [];
  const fb = figuresOf(before);
  const fa = figuresOf(after);
  // Shown in whole dollars, so each difference is the difference of the two figures shown.
  const dollarsOf = (cents: number) => Math.round(cents / 100) * 100;
  const money = (id: ConsequenceFigure["id"], label: string, bRaw: number, aRaw: number, higherIsBetter: boolean, min = 100, always = false) => {
    const b = dollarsOf(bRaw);
    const a = dollarsOf(aRaw);
    const d = a - b;
    if (Math.abs(d) < min && !always) return;
    out.push({
      id,
      label,
      now: formatDollars(b),
      next: formatDollars(a),
      delta: d === 0 ? "No change" : `${formatDollars(Math.abs(d))} ${d > 0 ? "more" : "less"}`,
      tone: d === 0 ? "neutral" : (d > 0) === higherIsBetter ? "better" : "worse",
    });
  };
  if (fb && fa && !withheld) {
    // When profit moves, the rows that make it are all shown (collected, late fees, expenses), moved or not,
    // so the table adds up: collected plus late fees, less operating expenses, is the operating profit.
    const profitMoves = Math.abs(dollarsOf(fa.annual.operatingProfitCents) - dollarsOf(fb.annual.operatingProfitCents)) >= 100;
    money("profit", "Operating profit, a year at a full caseload", fb.annual.operatingProfitCents, fa.annual.operatingProfitCents, true);
    money("collected", "Collected, a year at a full caseload", fb.annual.collectedCents, fa.annual.collectedCents, true, 100, profitMoves);
    if (fb.annual.lateFeeCents > 0 || fa.annual.lateFeeCents > 0) money("late-fees", "Late-cancellation fees, a year", fb.annual.lateFeeCents, fa.annual.lateFeeCents, true, 100, profitMoves);
    money("expenses", "Operating expenses, a year", fb.annual.totalExpensesCents, fa.annual.totalExpensesCents, false, 100, profitMoves);
    const opening = after.project.profile.stage === "new" || after.project.profile.stage === undefined;
    if (fb.startup.totalCents > 0 || fa.startup.totalCents > 0) {
      money("open", opening ? "Cash to open" : "Cash to carry the change", fb.startup.totalCents, fa.startup.totalCents, false, 10_000);
    }
    const beB = fb.breakEven.sessionsPerWeek;
    const beA = fa.breakEven.sessionsPerWeek;
    if (beB !== beA && (beB === null || beA === null || Math.abs(beA - beB) >= 0.05)) {
      out.push({
        id: "break-even",
        label: "Covers its costs at",
        now: beB === null ? "Never" : `${formatSessions(beB)} sessions a week`,
        next: beA === null ? "Never" : `${formatSessions(beA)} sessions a week`,
        delta: null,
        tone: beA === null ? "worse" : beB === null ? "better" : beA < beB ? "better" : "worse",
      });
    }
  }
  const sb = before.model.cost;
  const sa = after.model.cost;
  const range = (c: typeof sb) => (c.knownMaxMonthlyCents > c.knownMonthlyCents ? `${formatDollars(c.knownMonthlyCents)} to ${formatDollars(c.knownMaxMonthlyCents)}` : formatDollars(c.knownMonthlyCents));
  const unpriced = (c: typeof sb) => c.unknownCount + c.quoteCount;
  if (sb.knownMonthlyCents !== sa.knownMonthlyCents || sb.knownMaxMonthlyCents !== sa.knownMaxMonthlyCents || unpriced(sb) !== unpriced(sa)) {
    const more = unpriced(sa) > unpriced(sb);
    out.push({
      id: "software",
      label: "Software, a month",
      now: `${range(sb)}${unpriced(sb) ? ` + ${plural(unpriced(sb), "unpriced tool")}` : ""}`,
      next: `${range(sa)}${unpriced(sa) ? ` + ${plural(unpriced(sa), "unpriced tool")}` : ""}`,
      delta: null,
      // A price that is not published is not known to be cheaper; ranges that overlap do not order.
      tone: more ? "neutral" : sa.knownMonthlyCents < sb.knownMonthlyCents && sa.knownMaxMonthlyCents <= sb.knownMaxMonthlyCents ? "better" : sa.knownMonthlyCents > sb.knownMonthlyCents && sa.knownMaxMonthlyCents >= sb.knownMaxMonthlyCents ? "worse" : "neutral",
    });
  }
  return out;
}

export function consequenceView(
  before: PracticeSnapshot,
  after: PracticeSnapshot,
  change: PracticeChange,
  kind: WhatIfKind | "option" | "other",
  opts: { withheld?: boolean; metadataMap?: Map<string, ProductArchitectureMetadata> } = {}
): ConsequenceView {
  const pb = before.project.profile;
  const pa = after.project.profile;
  const groups: Record<ConsequenceGroupId, string[]> = { changes: [], same: [], costs: [], gone: [], takes: [], unknown: [] };
  const outcomes: string[] = [];
  for (const line of change.lines) {
    if (line.kind === "outcome") outcomes.push(line.text);
    else groups[KIND_GROUP[line.kind]].push(line.text);
  }

  // ---- Stages and functions the change reaches ------------------------------
  const notes = new Map<JourneyStageId, string[]>();
  const stations: Partial<Record<WorldObjectId, string>> = {};
  /** `text` is a few words for the stage; `full`, when given, is what the function itself shows. */
  const note = (stage: JourneyStageId | null, text: string, station?: WorldObjectId, full?: string) => {
    if (!stage) return;
    const list = notes.get(stage) ?? [];
    if (!list.includes(text)) list.push(text);
    notes.set(stage, list);
    if (station && !stations[station]) stations[station] = full ?? text;
  };
  const some = (caps: string[]) => (caps.length <= 2 ? list(caps) : `${caps[0]} and ${caps.length - 1} more`);
  const w = change.work;
  // Work a function gains or loses is noted where in the client's path it is done (`byWhereDone`); the
  // function itself is marked once, with all of it.
  for (const id of w.added) {
    const caps = WORLD_OBJECTS[id].capabilityIds.filter((c) => isCapabilityApplicable(c, pa));
    const full = `New to the practice: ${list(caps.map(capabilityPhrase))}`;
    for (const [at, part] of byWhereDone(id, caps)) note(at, at === stageOf(id) ? `Adds ${shortWorkName(id, pa)}` : `Adds ${some(part.map(capabilityPhrase))}`, at === stageOf(id) ? id : undefined, full);
    if (!caps.length) note(stageOf(id), `Adds ${shortWorkName(id, pa)}`, id, full);
    stations[id] ??= full;
  }
  for (const id of w.removed) note(stageOf(id), `No ${shortWorkName(id, pb)} needed`, id, "No longer needed");
  for (const d of w.deepened) {
    if (d.capabilities.length < 2) continue;
    const full = `Now includes ${list(d.capabilities.map(capabilityPhrase))}`;
    for (const [at, part] of byWhereDone(d.id, d.capabilities)) note(at, `Adds ${some(part.map(capabilityPhrase))}`, at === stageOf(d.id) ? d.id : undefined, full);
    stations[d.id] ??= full;
  }
  for (const t of w.thinned) {
    if (t.capabilities.length < 2 || w.removed.includes(t.id)) continue;
    const full = `No longer needs ${list(t.capabilities.map(capabilityPhrase), "or")}`;
    for (const [at, part] of byWhereDone(t.id, t.capabilities)) note(at, `Drops ${some(part.map(capabilityPhrase))}`, at === stageOf(t.id) ? t.id : undefined, full);
    stations[t.id] ??= full;
  }
  for (const id of w.nowOpen) note(stageOf(id), `${capitalize(shortWorkName(id, pa))} not covered`, id, "Not covered by these tools");
  for (const id of w.nowCovered) note(stageOf(id), `${capitalize(shortWorkName(id, pa))} now covered`, id, "Now covered");

  const laneOf = (map: PracticeMap, slug: string) => map.lanes.find((l) => l.slug === slug);
  const nameOf = (slug: string) => laneOf(after.map, slug)?.name ?? laneOf(before.map, slug)?.name ?? slug;
  for (const r of change.tools.replaced) {
    const carries = new Set([...(laneOf(before.map, r.from)?.carries ?? []), ...(laneOf(after.map, r.to)?.carries ?? [])]);
    for (const id of carries) note(stageOf(id), `${nameOf(r.to)} replaces ${nameOf(r.from)}`, id);
  }
  const replacing = new Set(change.tools.replaced.flatMap((r) => [r.from, r.to]));
  const carriersOf = (map: PracticeMap, id: WorldObjectId) => map.stations.find((s) => s.objectId === id)?.carriers ?? [];
  for (const slug of change.tools.added.filter((s) => !replacing.has(s))) {
    for (const id of laneOf(after.map, slug)?.carries ?? []) {
      // Taking a function over from a tool that stays (a platform keeps its other work) is a replacement there.
      const from = carriersOf(before.map, id).filter((c) => c !== slug && !carriersOf(after.map, id).includes(c));
      note(stageOf(id), from.length ? `${nameOf(slug)} replaces ${list(from.map(nameOf))} for ${shortWorkName(id, pa)}` : `Adds ${nameOf(slug)}`, id);
    }
  }
  for (const slug of change.tools.removed.filter((s) => !replacing.has(s))) {
    for (const id of laneOf(before.map, slug)?.carries ?? []) note(stageOf(id), `Drops ${nameOf(slug)}`, id);
  }

  // ---- The money the engines ran on, where it changed ---------------------------
  const ab = before.model.assumptions;
  const aa = after.model.assumptions;
  const exampleAfter = after.model.economics.status === "complete" ? new Set(after.model.economics.examples) : new Set<string>();
  const fb = figuresOf(before);
  const fa = figuresOf(after);
  const withheld = !!opts.withheld;

  // How clients pay: the mix, the rates and when the money arrives.
  const payersKey = (list: Payer[]) => list.map((p) => `${p.kind}:${p.share}:${p.ratePerSessionCents}:${p.paymentLagMonths}`).sort().join("|");
  if (payersKey(ab.payers) !== payersKey(aa.payers)) {
    const example = exampleAfter.has("payers");
    const parts = aa.payers
      .filter((p) => p.share > 0)
      .map((p) => `${formatPercent(p.share)} by ${payerWords(p, example && p.kind === "insurance" && !ab.payers.some((x) => x.kind === "insurance"))}`);
    if (!withheld && parts.length) groups.changes.push(`Sessions are paid ${list(parts)}.`);
    const lag = (list: Payer[]) => Math.max(0, ...list.filter((p) => p.share > 0).map((p) => p.paymentLagMonths));
    const lagA = lag(aa.payers);
    const lagB = lag(ab.payers);
    if (lagA !== lagB) {
      groups.changes.push(lagA > lagB ? `Money arrives later: insurers pay ${plural(lagA, "month")} after the session, where clients paid at it.` : `Money arrives sooner: ${lagA === 0 ? "clients pay at the session" : `${plural(lagA, "month")} after the session`}.`);
      note("paid", lagA > lagB ? `Paid ${plural(lagA, "month")} after the session` : "Paid sooner");
    }
    const insurerIn = aa.payers.find((p) => p.kind === "insurance" && p.share > 0);
    const insurerBefore = ab.payers.some((p) => p.kind === "insurance" && p.share > 0);
    if (insurerIn && !insurerBefore) note("paid", `${formatPercent(insurerIn.share)} paid by insurers`);
    if (!insurerIn && insurerBefore) note("paid", "No insurers");
  }

  // Capacity: sessions held at a full caseload.
  if (fb && fa && !withheld) {
    const capB = fb.volume.deliveredPerWeek;
    const capA = fa.volume.deliveredPerWeek;
    if (Math.abs(capA - capB) >= 0.5) note("care", `${formatSessions(capA)} sessions a week, from ${formatSessions(capB)}`);
    else if (kind === "payment" || kind === "delivery") groups.same.push(`The same caseload: ${formatSessions(capA)} sessions held a week when it is full.`);
  }

  // Operating costs, line by line (software has its own line above). Each
  // cost's direction decides how the group is titled.
  const costMoves: number[] = [];
  const softwareMove = after.model.cost.knownMonthlyCents - before.model.cost.knownMonthlyCents;
  if (softwareMove !== 0) costMoves.push(softwareMove);
  if (fb && fa && Math.abs(fa.startup.totalCents - fb.startup.totalCents) >= 10_000) costMoves.push(fa.startup.totalCents - fb.startup.totalCents);
  if (fb && fa && !withheld) {
    const linesOf = (f: EconomicsFigures) => new Map(f.annual.expenses.filter((e) => e.id !== "technology").map((e) => [e.id, e]));
    const eb = linesOf(fb);
    const ea = linesOf(fa);
    for (const id of new Set([...eb.keys(), ...ea.keys()])) {
      const b = eb.get(id);
      const a = ea.get(id);
      const bc = b?.annualCents ?? 0;
      const ac = a?.annualCents ?? 0;
      if (Math.abs(ac - bc) < 100) continue;
      const label = (a ?? b)!.label;
      const basis = a?.note ? ` (${a.note})` : "";
      if (ac === 0 || !a) {
        groups.gone.push(`${label}: ${formatDollars(bc)} a year.`);
        if (id === "rent") note("run", "No office rent");
      } else if (bc === 0 || !b) {
        groups.costs.push(`${label}: ${formatDollars(ac)} a year${basis}.`);
        costMoves.push(ac);
      } else {
        groups.costs.push(`${label}: ${formatDollars(ac)} a year instead of ${formatDollars(bc)}${basis}.`);
        costMoves.push(ac - bc);
      }
    }
  }

  // Work the change brings that the atlas records a requirement for (credentialing before billing an insurer).
  for (const capability of ["credentialing-payer-enrollment"] as const) {
    if (!isCapabilityApplicable(capability, pb) && isCapabilityApplicable(capability, pa)) {
      const requirement = requirementFor("claims-submission");
      groups.takes.push(`${capitalize(capabilityPhrase(capability))} with each plan you join${requirement ? `: ${requirement.charAt(0).toLowerCase()}${requirement.slice(1)}` : "."}`);
      note("paid", "Credentialing with each plan");
    }
  }

  // The change itself reaches its own stage even when nothing else moves.
  // Starting video is an operational change even when the software already
  // has it: the subscription finding (nothing new to pay is a finding) and
  // the work of offering it are both stated.
  const video = kind === "delivery" && opts.metadataMap ? videoStart(before, after, opts.metadataMap) : null;
  if (kind === "delivery" && pa.delivery && pa.delivery !== pb.delivery) {
    note("care", DELIVERY_WORDS[pa.delivery]);
    groups.changes.unshift(`How you see clients: ${DELIVERY_WORDS[pa.delivery].toLowerCase()}${pb.delivery ? `, instead of ${DELIVERY_WORDS[pb.delivery].toLowerCase()}` : ""}.`);
    if (video) {
      note("care", "Video sessions start", "telehealth_display", "Starts being used: you would see clients by video");
      groups.costs.unshift(video.subscription);
      groups.takes.push(...video.work);
    } else {
      const station = after.map.stations.find((s) => s.objectId === "telehealth_display");
      const stationBefore = before.map.stations.find((s) => s.objectId === "telehealth_display");
      if (station && stationBefore && station.carriers.length && station.carriers.join() === stationBefore.carriers.join() && pa.delivery !== "in-person") {
        groups.same.push(`Video sessions: ${list(station.carriers.map(nameOf))} already ${station.carriers.length === 1 ? "does" : "do"} them.`);
      }
    }
  }
  if (kind === "delivery" && pa.delivery !== pb.delivery) {
    groups.unknown.push("Not modeled: whether seeing clients this way changes how many clients you reach or how fast the caseload fills. The caseload here stays as it is.");
  }
  if (kind === "payment" && pa.payment !== pb.payment) note("paid", pa.payment === "cash" ? "Private pay only" : pa.payment === "insurance" ? "Insurance only" : "Private pay and insurance");
  if (kind === "team" && after.model.headcount !== before.model.headcount) note("run", `${plural(after.model.headcount, "clinician")}, from ${before.model.headcount}`);

  // ---- What stays the same --------------------------------------------------------
  const stages: StageImpact[] = JOURNEY.filter((s) => after.map.stages.some((x) => x.id === s.id) || before.map.stages.some((x) => x.id === s.id)).map((s) => ({
    stageId: s.id,
    affected: (notes.get(s.id)?.length ?? 0) > 0,
    notes: (notes.get(s.id) ?? []).slice(0, 3),
  }));
  const untouched = stages.filter((s) => !s.affected).map((s) => STAGE_TITLES[s.stageId]);
  if (untouched.length && untouched.length < stages.length) groups.same.unshift(`${list(untouched)} ${untouched.length === 1 ? "stays" : "stay"} as ${untouched.length === 1 ? "it is" : "they are"}.`);
  if (change.isEmpty) groups.same.unshift(video ? "The money in the model stays as it is: the same caseload, fees and software." : "Nothing in this model of the practice changes.");

  const titles: Record<ConsequenceGroupId, string> = {
    changes: "What changes",
    same: "What stays the same",
    costs: costMoves.some((d) => d > 0) && costMoves.some((d) => d < 0) ? "What costs more, and less" : costMoves.some((d) => d < 0) ? "What costs less" : "What costs more",
    gone: "What is no longer needed",
    takes: "What it takes",
    unknown: "What is not known yet",
  };
  return {
    isEmpty: change.isEmpty && !video,
    stages,
    stations,
    figures: figureRows(before, after, withheld),
    outcomes: withheld ? [] : outcomes,
    groups: (Object.keys(groups) as ConsequenceGroupId[]).map((id) => ({ id, title: titles[id], lines: dedupe(groups[id]) })),
  };
}

function dedupe(lines: string[]): string[] {
  return [...new Set(lines)];
}

/** For a stage in a sentence ("Payment and Operations"). */
export function stageTitle(id: JourneyStageId): string {
  return STAGE_TITLES[id];
}

/** The stages a change reaches, in journey order. */
export function affectedStages(view: ConsequenceView): JourneyStageId[] {
  return view.stages.filter((s) => s.affected).map((s) => s.stageId);
}

