/**
 * The Practice Map: the practice's operating architecture as one structure.
 *
 * Two axes, both from the native model:
 * - The journey: what the practice accomplishes, in the order a client meets
 *   it (stages), each made of stations (the world objects, i.e. functions).
 * - The lanes: each chosen product exactly once, with what it carries on
 *   that journey.
 *
 * A product that runs scheduling, intake, records and payments is one lane
 * that carries four stations, never four rows. Gaps, partial support, overlap
 * (two products carrying one station) and latent overlap (a product that
 * could carry a station another product carries) are all derived here, from
 * the project's assignments, decisions and the catalog's capability mapping.
 *
 * Pure. No pricing, no ranking: those stay with the cost engine and the
 * optimizer. Presentation components render this and compute nothing.
 */

import { isCapabilityApplicable, isCapabilityExpected } from "../adapters/profile-to-fingerprint";
import type { CapabilityId } from "../schemas/lifecycle";
import { getCapability } from "../schemas/lifecycle";
import type { PracticeProject } from "../schemas/practice-project";
import type { CapabilityStrength, ProductArchitectureMetadata } from "../schemas/product-metadata";
import type { WorldObjectId } from "./object-registry";
import { deriveWorldState } from "./world-state";

// ============================================================================
// THE JOURNEY
// ============================================================================

export type JourneyStageId = "found" | "welcome" | "care" | "paid" | "run";

export interface JourneyStage {
  id: JourneyStageId;
  /** What the practice accomplishes in this stage, in the clinician's words. */
  name: string;
  objectIds: WorldObjectId[];
}

/**
 * Stage order follows a client: found, welcomed, cared for, billed; the
 * business runs underneath all of it. Every world object appears once.
 */
export const JOURNEY: JourneyStage[] = [
  { id: "found", name: "Being found", objectIds: ["practice_sign"] },
  { id: "welcome", name: "Welcoming a client", objectIds: ["reception_calendar", "intake_tablet", "communication_phone"] },
  {
    id: "care",
    name: "Delivering care",
    objectIds: ["clinical_computer", "ai_scribe", "telehealth_display", "assessment_kit", "prescribing_station", "clinical_cabinet"],
  },
  { id: "paid", name: "Getting paid", objectIds: ["payment_terminal", "billing_ledger"] },
  { id: "run", name: "Running the practice", objectIds: ["accounting_folder", "team_workspace", "insurance_frame"] },
];

/** Each function as an outcome: what happens when it works. */
export const STATION_OUTCOMES: Record<WorldObjectId, string> = {
  practice_sign: "Clients find you",
  reception_calendar: "Clients book a time",
  intake_tablet: "Paperwork is done before the first session",
  communication_phone: "Clients can reach you securely",
  clinical_computer: "Notes and records are kept",
  ai_scribe: "Notes are drafted for you",
  telehealth_display: "Sessions happen by video",
  assessment_kit: "Outcomes are measured",
  prescribing_station: "Prescriptions are sent",
  clinical_cabinet: "Records stay private",
  payment_terminal: "Clients pay",
  billing_ledger: "Insurance pays",
  accounting_folder: "The books are kept",
  team_workspace: "The team is managed",
  insurance_frame: "You are insured",
};

// ============================================================================
// TYPES
// ============================================================================

/** How a station is held, across every product. */
export type StationState =
  /** Carried, every part it carries at full strength, and no part that matters missing. */
  | "supported"
  /** Carried, but a part that matters is missing or a part is only partly supported. */
  | "partial"
  /** Needed and nothing carries it. */
  | "open"
  /** The clinician handles it outside their software. */
  | "elsewhere"
  /** The clinician marked it not needed. */
  | "not-needed"
  /** Arranged outside software altogether (malpractice cover), not yet confirmed. */
  | "external";

/** One product's relationship to one station. */
export type LaneCell =
  /** Carries it at full strength (core or strong). */
  | "full"
  /** Carries it, partly (partial or a paid add-on). */
  | "partial"
  /** Could carry it, but another product carries it in this practice. */
  | "capable";

export interface MapStation {
  objectId: WorldObjectId;
  stageId: JourneyStageId;
  name: string;
  outcome: string;
  state: StationState;
  /** Products carrying it, strongest first. */
  carriers: string[];
  /** More than one product carries it: likely paying twice. */
  overlap: boolean;
  /** Parts that matter for this practice (`isCapabilityExpected`) that no product carries and no decision resolves. */
  missingParts: string[];
  /** The same parts, as capability ids (for wording them in a sentence). */
  missingCapabilityIds: CapabilityId[];
  /** Applicable parts carried only partly. */
  partialParts: string[];
  isExternal: boolean;
}

export interface MapLane {
  slug: string;
  name: string;
  /** Stations it carries. */
  carries: WorldObjectId[];
  /** Foundation: carries three or more stations. */
  role: "foundation" | "specialist";
  cells: Partial<Record<WorldObjectId, LaneCell>>;
  /** Index range (in station order) between its first and last carried station. */
  span: [number, number] | null;
  /** Carried capabilities, by station. */
  capabilitiesByStation: Partial<Record<WorldObjectId, CapabilityId[]>>;
  suggested: boolean;
  needsReview: boolean;
  reviewReason?: string;
}

export interface PracticeMap {
  stages: (JourneyStage & { stations: MapStation[] })[];
  /** Stations in journey order (the column order). */
  stations: MapStation[];
  /** Products, foundation first, then by how much they carry. */
  lanes: MapLane[];
  counts: {
    stations: number;
    supported: number;
    partial: number;
    open: number;
    resolvedOutside: number;
    products: number;
    overlaps: number;
  };
}

const FULL: ReadonlySet<CapabilityStrength> = new Set(["core", "strong"]);
const COVERS: ReadonlySet<CapabilityStrength> = new Set(["core", "strong", "partial", "addon"]);

function strengthOf(metadata: ProductArchitectureMetadata | undefined, capabilityId: CapabilityId): CapabilityStrength | null {
  const c = metadata?.capabilities.find((x) => x.capabilityId === capabilityId);
  if (!c) return null;
  return c.requiresAddon ? "addon" : c.strength;
}

// ============================================================================
// DERIVATION
// ============================================================================

export function derivePracticeMap(
  project: PracticeProject,
  metadataMap: Map<string, ProductArchitectureMetadata>
): PracticeMap {
  const world = deriveWorldState(project);
  const decided = new Set(project.decisions.map((d) => d.capabilityId as string));

  // Products once each, merging every assignment of the same product.
  const products = new Map<string, { name: string; capabilityIds: Set<CapabilityId>; suggested: boolean; needsReview: boolean; reviewReason?: string }>();
  for (const a of project.assignments) {
    const p = products.get(a.productSlug) ?? { name: a.productName, capabilityIds: new Set<CapabilityId>(), suggested: true, needsReview: false };
    for (const c of a.capabilityIds) p.capabilityIds.add(c);
    p.suggested = p.suggested && !!a.suggested;
    if (a.needsReview) {
      p.needsReview = true;
      p.reviewReason ??= a.reviewReason;
    }
    products.set(a.productSlug, p);
  }

  const stations: MapStation[] = [];
  const stages: PracticeMap["stages"] = [];
  const laneCells = new Map<string, Partial<Record<WorldObjectId, LaneCell>>>();
  const laneCaps = new Map<string, Partial<Record<WorldObjectId, CapabilityId[]>>>();
  for (const slug of products.keys()) {
    laneCells.set(slug, {});
    laneCaps.set(slug, {});
  }

  for (const stage of JOURNEY) {
    const stageStations: MapStation[] = [];
    for (const objectId of stage.objectIds) {
      const object = world.byId.get(objectId);
      if (!object) continue; // not applicable to this practice
      const def = object.definition;
      const applicable = def.capabilityIds.filter((c) => isCapabilityApplicable(c, project.profile));

      // Each product's cell on this station.
      const carrierStrength: { slug: string; value: number }[] = [];
      const bestByCapability = new Map<CapabilityId, "full" | "partial">();
      for (const [slug, p] of products) {
        const metadata = metadataMap.get(slug);
        const carried = applicable.filter((c) => p.capabilityIds.has(c));
        if (carried.length > 0) {
          let full = 0;
          for (const c of carried) {
            const s = strengthOf(metadata, c);
            // A capability assigned without catalog evidence of strength is
            // shown as partly supported: never claim more than is mapped.
            const isFull = s !== null && FULL.has(s);
            if (isFull) full++;
            const prior = bestByCapability.get(c);
            if (isFull) bestByCapability.set(c, "full");
            else if (!prior) bestByCapability.set(c, "partial");
          }
          laneCells.get(slug)![objectId] = full > 0 ? "full" : "partial";
          laneCaps.get(slug)![objectId] = carried;
          carrierStrength.push({ slug, value: full * 10 + carried.length });
        } else if (applicable.some((c) => { const s = strengthOf(metadata, c); return s !== null && COVERS.has(s); })) {
          laneCells.get(slug)![objectId] = "capable";
        }
      }

      const carriers = carrierStrength.sort((a, b) => b.value - a.value || a.slug.localeCompare(b.slug)).map((c) => c.slug);
      // A gap is a part that matters for this practice (`isCapabilityExpected`):
      // a part rated only useful (coding help in a private-pay practice) never
      // leaves a function partly covered.
      const expected = new Set(applicable.filter((c) => isCapabilityExpected(c, project.profile)));
      const missingIds = applicable.filter((c) => expected.has(c) && !bestByCapability.has(c) && !decided.has(c));
      const missingParts = missingIds.map((c) => getCapability(c).name);
      // Support is another matter: any part carried without evidence of full strength is partly supported.
      const partialParts = applicable.filter((c) => bestByCapability.get(c) === "partial").map((c) => getCapability(c).name);

      let state: StationState;
      if (def.isExternal) {
        state = object.state === "handled-elsewhere" ? "elsewhere" : object.state === "not-needed" ? "not-needed" : "external";
      } else if (carriers.length > 0) {
        state = missingParts.length === 0 && partialParts.length === 0 ? "supported" : "partial";
      } else if (object.state === "handled-elsewhere") {
        state = "elsewhere";
      } else if (object.state === "not-needed") {
        state = "not-needed";
      } else {
        state = "open";
      }

      const station: MapStation = {
        objectId,
        stageId: stage.id,
        name: def.name,
        outcome: STATION_OUTCOMES[objectId],
        state,
        carriers,
        overlap: carriers.length > 1,
        missingParts: carriers.length > 0 ? missingParts : [],
        missingCapabilityIds: carriers.length > 0 ? missingIds : [],
        partialParts,
        isExternal: !!def.isExternal,
      };
      stageStations.push(station);
      stations.push(station);
    }
    if (stageStations.length) stages.push({ ...stage, stations: stageStations });
  }

  const index = new Map(stations.map((s, i) => [s.objectId, i]));
  const lanes: MapLane[] = [...products.entries()]
    .map(([slug, p]) => {
      const cells = laneCells.get(slug)!;
      const carries = stations.filter((s) => cells[s.objectId] === "full" || cells[s.objectId] === "partial").map((s) => s.objectId);
      const positions = carries.map((id) => index.get(id)!);
      return {
        slug,
        name: p.name,
        carries,
        role: carries.length >= 3 ? ("foundation" as const) : ("specialist" as const),
        cells,
        span: positions.length ? ([Math.min(...positions), Math.max(...positions)] as [number, number]) : null,
        capabilitiesByStation: laneCaps.get(slug)!,
        suggested: p.suggested,
        needsReview: p.needsReview,
        reviewReason: p.reviewReason,
      };
    })
    .sort((a, b) => b.carries.length - a.carries.length || (a.span?.[0] ?? 99) - (b.span?.[0] ?? 99) || a.name.localeCompare(b.name));

  const count = (st: StationState) => stations.filter((s) => s.state === st).length;
  return {
    stages,
    stations,
    lanes,
    counts: {
      stations: stations.length,
      supported: count("supported"),
      partial: count("partial"),
      open: count("open"),
      resolvedOutside: count("elsewhere") + count("not-needed"),
      products: lanes.length,
      overlaps: stations.filter((s) => s.overlap).length,
    },
  };
}

// ============================================================================
// DIFFERENCE BETWEEN TWO VERSIONS OF THE SAME PRACTICE
// ============================================================================

export type StationChange =
  | "same"
  /** Was open, now carried. */
  | "gained"
  /** Was carried, now open. */
  | "lost"
  /** Carried by different products. */
  | "moved"
  /** Same carriers, support became fuller or thinner. */
  | "deeper"
  | "thinner"
  /** The station joins or leaves the practice (a profile change). */
  | "appears"
  | "disappears";

export interface MapDiff {
  lanesAdded: string[];
  lanesRemoved: string[];
  lanesKept: string[];
  stations: Record<string, StationChange>;
  gained: number;
  lost: number;
  moved: number;
}

const CARRIED: ReadonlySet<StationState> = new Set(["supported", "partial"]);
const RANK: Record<StationState, number> = { supported: 2, partial: 1, open: 0, elsewhere: 0, "not-needed": 0, external: 0 };

export function diffPracticeMaps(before: PracticeMap, after: PracticeMap): MapDiff {
  const b = new Map(before.stations.map((s) => [s.objectId, s]));
  const a = new Map(after.stations.map((s) => [s.objectId, s]));
  const beforeLanes = new Set(before.lanes.map((l) => l.slug));
  const afterLanes = new Set(after.lanes.map((l) => l.slug));
  const stations: Record<string, StationChange> = {};
  let gained = 0;
  let lost = 0;
  let moved = 0;
  for (const id of new Set([...b.keys(), ...a.keys()])) {
    const x = b.get(id);
    const y = a.get(id);
    let change: StationChange = "same";
    if (!x) change = "appears";
    else if (!y) change = "disappears";
    else {
      const wasCarried = CARRIED.has(x.state);
      const isCarried = CARRIED.has(y.state);
      if (!wasCarried && isCarried && x.state === "open") change = "gained";
      else if (wasCarried && !isCarried && y.state === "open") change = "lost";
      else if (RANK[y.state] > RANK[x.state]) change = "deeper";
      else if (RANK[y.state] < RANK[x.state]) change = "thinner";
      else if (wasCarried && isCarried && x.carriers.join() !== y.carriers.join()) change = "moved";
    }
    if (change === "gained") gained++;
    if (change === "lost") lost++;
    if (change === "moved") moved++;
    stations[id] = change;
  }
  return {
    lanesAdded: [...afterLanes].filter((s) => !beforeLanes.has(s)),
    lanesRemoved: [...beforeLanes].filter((s) => !afterLanes.has(s)),
    lanesKept: [...afterLanes].filter((s) => beforeLanes.has(s)),
    stations,
    gained,
    lost,
    moved,
  };
}
