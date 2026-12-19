/**
 * The workspace in words: the order the practice's five domains sit around
 * the model, what a previewed change comes to (one figure, the domains it
 * reaches, what it takes and what is not known), what the practice is now
 * and the first thing still to decide in it.
 *
 * Selection and wording only. Every figure is the economics or cost
 * engine's own; every change is the consequence view's; this file decides
 * which of them to show first and how to say it.
 */

import type { JourneyStageId, MapStation, PracticeMap } from "../world/practice-map";
import type { PracticeProfile } from "../schemas/practice-project";
import { firstYearOperatingCash, formatDollars, formatPercent, formatSessions, monthlyOperatingProfitCents, type EconomicsFigures } from "@/domains/practice-economics";
import type { PracticeSnapshot } from "./consequences";
import { stageTitle, type ConsequenceView } from "./consequence-view";
import { capabilityPhrase, capitalize, list, shortWorkName } from "./language";
import type { WhatIfKind } from "./what-ifs";

/**
 * The five domains clockwise around the model from the top left: Access,
 * Intake, Billing, Operations, Care. Placing them is the design's decision;
 * the practice map still holds them in the order a client meets them.
 */
export const RING: JourneyStageId[] = ["found", "welcome", "paid", "run", "care"];

/** A domain's work in a few words, from the functions this practice has there ("Booking, intake and messages"). */
export function domainWork(stage: PracticeMap["stages"][number], profile: PracticeProfile): string {
  const words = [...new Set(stage.stations.filter((s) => !s.isExternal || s.objectId === "insurance_frame").map((s) => shortWorkName(s.objectId, profile)))];
  return capitalize(list(words));
}

const figuresOf = (s: PracticeSnapshot): EconomicsFigures | null => (s.model.economics.status === "complete" ? s.model.economics.figures : null);
const unpriced = (s: PracticeSnapshot) => s.model.cost.unknownCount + s.model.cost.quoteCount;

// ============================================================================
// A PREVIEWED CHANGE
// ============================================================================

export interface PreviewFigure {
  label: string;
  /** What the figure is before ("before your own pay and tax"). */
  basis: string;
  now: string;
  /** "Not known" when the change brings a price that is not published. */
  next: string;
  /** What moves, signed: "Profit −$3,768 a month"; null when the difference is not a number. */
  delta: string | null;
  tone: "better" | "worse" | "neutral";
}

export interface PreviewRow {
  stageId: JourneyStageId;
  /** The change there, in a few words. */
  text: string;
  /** Anything else it changes there. */
  more: string[];
}

export interface PreviewSummary {
  title: string;
  /** The assumption the comparison holds, in one sentence ("Keep the same 23 sessions a week."). */
  assumption: string | null;
  figure: PreviewFigure | null;
  /** For a practice not yet open: what opening takes, when the change moves it materially. */
  opening: string | null;
  /** The domains the change reaches, clockwise from Access. */
  rows: PreviewRow[];
  /** A finding stated even when no money moves (video already in the plan HeyPsych prices). */
  finding: string | null;
  /** What it takes, a few words each ("equipment", "booking"). */
  work: string[];
  /** The first thing the model does not know about this change. */
  uncertain: string | null;
  /** What the amber marks on the model mean, for this change. */
  legend: string;
}

const TITLES: Record<string, string> = {
  "payment:both": "Accept insurance",
  "payment:insurance": "Insurance only",
  "payment:cash": "Private pay only",
  "delivery:hybrid": "Offer telehealth",
  "delivery:telehealth": "See clients only online",
  "delivery:in-person": "See clients only in person",
  "team:+1": "Add a clinician",
  "team:-1": "One clinician fewer",
};

const LEGENDS: Record<string, string> = {
  "payment:both": "Changes with insurance",
  "payment:insurance": "Changes with insurance only",
  "payment:cash": "Changes with private pay only",
  "delivery:hybrid": "Changes with telehealth",
  "delivery:telehealth": "Changes with online-only care",
  "delivery:in-person": "Changes with in-person care only",
  "team:+1": "Changes with another clinician",
  "team:-1": "Changes with one clinician fewer",
  "pace:slower": "Changes if the caseload fills more slowly",
  "pace:fewer": "Changes with fewer sessions",
};

/** The decision's name: a change's own words where it has them ("Accept insurance"), the version's name otherwise. */
export function previewTitle(id: string, name: string): string {
  return TITLES[id] ?? name.replace(/, same caseload$/, "");
}

function assumptionFor(id: string, kind: WhatIfKind | "option", before: PracticeSnapshot, after: PracticeSnapshot): string | null {
  const fb = figuresOf(before);
  const fa = figuresOf(after);
  if (kind === "team") {
    const ab = before.model.assumptions.clinicians;
    const added = after.model.assumptions.clinicians.find((g) => g.pay.kind !== "owner" && g.count > (ab.find((x) => x.id === g.id)?.count ?? 0));
    if (added && after.model.headcount > before.model.headcount) {
      const pay =
        added.pay.kind === "percent-of-collections"
          ? `, paid ${formatPercent(added.pay.rate)} of what they collect`
          : added.pay.kind === "per-session"
            ? `, paid ${formatDollars(added.pay.cents)} a session`
            : added.pay.kind === "salary"
              ? `, on a ${formatDollars(added.pay.annualCents)} salary`
              : "";
      // "Associate clinicians" → "associate": the noun the profession uses, short enough for one line on a phone.
      const who = added.label.toLowerCase().replace(/s$/, "").replace(/^associate clinician$/, "associate");
      return `One more ${who} at ${formatSessions(added.sessionsPerWeek)} sessions a week${pay}.`;
    }
    return `${after.model.headcount} ${after.model.headcount === 1 ? "clinician" : "clinicians"} instead of ${before.model.headcount}.`;
  }
  if (kind === "pace" && id === "pace:slower") {
    const rb = before.model.assumptions.rampMonths;
    const ra = after.model.assumptions.rampMonths;
    return ra !== rb ? `The caseload takes ${ra} months to fill instead of ${rb}.` : null;
  }
  if (kind === "tools" || kind === "option") return "The same caseload and fees; only the tools change.";
  if (!fb || !fa) return null;
  const now = fb.volume.deliveredPerWeek;
  const next = fa.volume.deliveredPerWeek;
  if (Math.abs(next - now) < 0.05) return `Keep the same ${formatSessions(next)} sessions a week.`;
  return `${formatSessions(next)} sessions a week instead of ${formatSessions(now)}.`;
}

function figureFor(id: string, before: PracticeSnapshot, after: PracticeSnapshot): PreviewFigure | null {
  const fb = figuresOf(before);
  const fa = figuresOf(after);
  if (!fb || !fa) return null;
  const tone = (d: number): PreviewFigure["tone"] => (d > 0 ? "better" : d < 0 ? "worse" : "neutral");
  // How fast a caseload fills changes the first year, not a year at a full caseload.
  if (id === "pace:slower") {
    const now = Math.round(firstYearOperatingCash(fb) / 100) * 100;
    const next = Math.round(firstYearOperatingCash(fa) / 100) * 100;
    const d = next - now;
    return {
      label: "Operating cash, first 12 months",
      basis: "while the caseload fills, before your own pay and tax",
      now: formatDollars(now),
      next: formatDollars(next),
      delta: d === 0 ? "Operating cash unchanged" : `Operating cash ${d > 0 ? "+" : "−"}${formatDollars(Math.abs(d))} in the first year`,
      tone: tone(d),
    };
  }
  const now = monthlyOperatingProfitCents(fb);
  const next = monthlyOperatingProfitCents(fa);
  const d = next - now;
  // A price that is not published is unknown, never free: the figure with it is not known.
  const unknown = unpriced(after) > unpriced(before);
  return {
    label: "Monthly operating profit",
    basis: "before your own pay and tax",
    now: formatDollars(now),
    next: unknown ? "Not known" : formatDollars(next),
    // Always says what moves: the figure is profit, so "Profit −$3,768 a month", never "$3,768 less".
    delta: unknown ? "A price is not published" : d === 0 ? "Profit unchanged" : `Profit ${d > 0 ? "+" : "−"}${formatDollars(Math.abs(d))} a month`,
    tone: unknown ? "neutral" : tone(d),
  };
}

/**
 * What a change takes, a few words each, from the consequence view's lines:
 * "Equipment: a camera…" → "equipment"; a step ("Before you open: sign up
 * with GoodTherapy, and …") → "sign up with GoodTherapy". A line with no
 * label of its own stays in the full calculation only.
 */
function workWords(lines: string[]): string[] {
  const lower = (x: string) => (/^[A-Z]{2}/.test(x) ? x : x.charAt(0).toLowerCase() + x.slice(1));
  return lines
    .map((l) => {
      const m = l.match(/^([A-Z][^:;,.]{2,48}):\s*(.*)$/);
      if (!m) return null;
      // A step names when, not what: what is the first clause after it.
      if (/^(Before you open|To make the change|Still to decide)$/.test(m[1])) return m[2].split(/,|;| and sign /)[0].replace(/\.$/, "").trim() || null;
      return lower(m[1]);
    })
    .filter((x): x is string => !!x);
}

/** The first sentence of a line: the rest stays in the full calculation. */
const firstSentence = (line: string) => line.match(/^.+?[.;](?=\s|$)/)?.[0].replace(/;$/, ".") ?? line;

export function previewSummary(p: {
  id: string;
  kind: WhatIfKind | "option";
  /** The version's name ("Take insurance too, same caseload", a product's name). */
  name: string;
  before: PracticeSnapshot;
  after: PracticeSnapshot;
  view: ConsequenceView;
  /** A prescribing practice's money waits for its own visits and fees. */
  withheld: boolean;
}): PreviewSummary {
  const { id, kind, before, after, view } = p;
  const title = previewTitle(id, p.name);
  const rows: PreviewRow[] = RING.map((stageId) => view.stages.find((s) => s.stageId === stageId))
    .filter((s): s is NonNullable<typeof s> => !!s && s.affected && s.notes.length > 0)
    .map((s) => ({ stageId: s.stageId, text: s.notes[0], more: s.notes.slice(1) }));
  const group = (gid: string) => view.groups.find((g) => g.id === gid)?.lines ?? [];

  // Opening a practice: what it takes to open, when the change moves it by more than $500.
  const fb = figuresOf(before);
  const fa = figuresOf(after);
  const opening = after.project.profile.stage === "new" || after.project.profile.stage === undefined;
  const openDelta = fb && fa ? fa.startup.totalCents - fb.startup.totalCents : 0;
  const openingLine = opening && fb && fa && !p.withheld && Math.abs(openDelta) >= 50_000 ? `Opening takes ${formatDollars(fa.startup.totalCents)} instead of ${formatDollars(fb.startup.totalCents)}.` : null;

  // Video: nothing new to pay is a finding, stated (`videoStart`, through the consequence view).
  const finding = kind === "delivery" ? (group("costs").find((l) => /subscription|add-on|video/i.test(l)) ?? null) : null;
  const unknownLines = group("unknown");

  return {
    title,
    assumption: assumptionFor(id, kind, before, after),
    figure: p.withheld ? null : figureFor(id, before, after),
    opening: openingLine,
    rows,
    finding,
    work: workWords(group("takes")),
    uncertain: unknownLines[0] ? firstSentence(unknownLines[0]) : null,
    legend: LEGENDS[id] ?? `Changes with ${kind === "option" || kind === "tools" ? title : title.charAt(0).toLowerCase() + title.slice(1)}`,
  };
}

// ============================================================================
// THE PRACTICE NOW
// ============================================================================

export interface Unresolved {
  stageId: JourneyStageId;
  objectId: MapStation["objectId"];
  /** "Intake: no tool here does screening." */
  text: string;
}

/** Functions still to decide in a domain: open, or missing a part that matters for this practice (the map's rule). */
export function unresolvedIn(stage: PracticeMap["stages"][number]): MapStation[] {
  return stage.stations.filter((s) => s.state === "open" || (s.state === "partial" && s.missingCapabilityIds.length > 0));
}

/**
 * Everything still to decide, in the order a client meets it: the one list
 * the overview, each domain's count and the Blueprint all read, so they can
 * never disagree.
 */
export function unresolvedItems(map: PracticeMap): Unresolved[] {
  return map.stages.flatMap((stage) =>
    unresolvedIn(stage).map((s) => {
      // The function is named only when it is not the domain itself ("Intake" in Intake).
      const lead = s.name === stageTitle(stage.id) ? "" : `${s.name}: `;
      const text = s.state === "open" ? `${lead}no tool chosen yet.` : `${lead}no tool here does ${list(s.missingCapabilityIds.map(capabilityPhrase))}.`;
      return { stageId: stage.id, objectId: s.objectId, text: capitalize(text) };
    })
  );
}

/** The first function still to decide, in the order a client meets them. */
export function firstUnresolved(map: PracticeMap): Unresolved | null {
  return unresolvedItems(map)[0] ?? null;
}

/** Where a domain stands, in a few words. */
export function domainStatus(stage: PracticeMap["stages"][number]): string {
  const open = unresolvedIn(stage);
  if (!open.length) return "Covered";
  return open.length === 1 ? "1 thing to decide" : `${open.length} things to decide`;
}

/** The domain's name, for a sentence. */
export const domainTitle = stageTitle;
