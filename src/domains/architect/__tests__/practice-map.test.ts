/**
 * Practice Map and architecture moves (Practice Architect V2), on the real
 * catalog: one lane per product however much it carries, honest station
 * states, the diff between two versions of a practice, and moves that are
 * exactly what the optimizer and the engines say.
 */
import { describe, expect, it } from "vitest";
import { loadArchitectCatalog } from "../services/architect-catalog";
import { createProject, type PracticeProfile, type PracticeProject } from "../schemas/practice-project";
import { derivePracticeMap, diffPracticeMaps, JOURNEY, STATION_OUTCOMES } from "../world/practice-map";
import { ALL_WORLD_OBJECT_IDS } from "../world/object-registry";
import {
  composeMove,
  consequencesOf,
  fillOpenMove,
  practiceVersions,
  replacementMoves,
  versionMove,
  withProductSet,
} from "../services/architecture-moves";
import { derivePracticeModel } from "../services/practice-model";
import { buildArchitectureDecision } from "@/domains/decision/architecture-decision";
import { EQUAL_PRIORITIES } from "../engines/architecture-optimizer";
import { exampleAssumptions, followProfile } from "@/domains/practice-economics/examples";
import { confirmAssumption } from "@/domains/practice-economics";

const NOW = "2026-12-09T00:00:00.000Z";

function practice(profile: Partial<PracticeProfile>): PracticeProject {
  const base = createProject({ id: "p", now: NOW });
  return { ...base, onboardingComplete: true, profile: { ...base.profile, ...profile } };
}
const SOLO = practice({ roles: ["therapist"], stage: "new", size: "solo", providerCount: 1, delivery: "hybrid", payment: "both", services: ["psychotherapy"] });

async function ctx() {
  const c = await loadArchitectCatalog();
  return { metadataMap: c.metadataMap, displayMap: c.displayMap };
}

describe("journey", () => {
  it("places every world object in exactly one stage, with an outcome", () => {
    const placed = JOURNEY.flatMap((s) => s.objectIds);
    expect(new Set(placed).size).toBe(placed.length);
    expect([...placed].sort()).toEqual([...ALL_WORLD_OBJECT_IDS].sort());
    for (const id of ALL_WORLD_OBJECT_IDS) expect(STATION_OUTCOMES[id]).toBeTruthy();
  });
});

describe("derivePracticeMap", () => {
  it("an empty practice: every software station open, no lanes", async () => {
    const { metadataMap } = await ctx();
    const map = derivePracticeMap(SOLO, metadataMap);
    expect(map.lanes).toHaveLength(0);
    for (const s of map.stations) expect(s.isExternal ? "external" : "open").toBe(s.state);
    // A solo practice has no team station.
    expect(map.stations.some((s) => s.objectId === "team_workspace")).toBe(false);
  });

  it("a composed practice draws each product once, however much it carries", async () => {
    const c = await ctx();
    const move = composeMove(SOLO, c, NOW)!;
    expect(move).not.toBeNull();
    const map = derivePracticeMap(move.project, c.metadataMap);
    const slugs = map.lanes.map((l) => l.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    expect(slugs.sort()).toEqual([...new Set(move.project.assignments.map((a) => a.productSlug))].sort());
    // The widest product comes first and is the foundation when it carries 3+.
    const [first, ...rest] = map.lanes;
    for (const l of rest) expect(first.carries.length).toBeGreaterThanOrEqual(l.carries.length);
    expect(first.role).toBe(first.carries.length >= 3 ? "foundation" : "specialist");
    // Every carried station lists its carriers, and a lane's cells agree with them.
    for (const s of map.stations) {
      for (const slug of s.carriers) expect(["full", "partial"]).toContain(map.lanes.find((l) => l.slug === slug)!.cells[s.objectId]);
      expect(s.overlap).toBe(s.carriers.length > 1);
    }
    // Composed suggestions are marked as such.
    expect(map.lanes.every((l) => l.suggested)).toBe(true);
  });

  it("decisions resolve a station without a product", async () => {
    const { metadataMap } = await ctx();
    const p: PracticeProject = { ...SOLO, decisions: [{ capabilityId: "accounting", decision: "handled-elsewhere", decidedAt: NOW }] };
    expect(derivePracticeMap(p, metadataMap).stations.find((s) => s.objectId === "accounting_folder")!.state).toBe("elsewhere");
  });

  it("never claims more than the catalog maps: a capability without a mapped strength is partial", async () => {
    const { metadataMap } = await ctx();
    const p: PracticeProject = {
      ...SOLO,
      assignments: [{ productSlug: "not-in-catalog", productName: "Unknown Tool", capabilityIds: ["accounting"], source: "selected", assignedAt: NOW, needsReview: false }],
    };
    const map = derivePracticeMap(p, metadataMap);
    expect(map.lanes[0].cells.accounting_folder).toBe("partial");
    expect(map.stations.find((s) => s.objectId === "accounting_folder")!.state).toBe("partial");
  });
});

describe("diffPracticeMaps", () => {
  it("removing the foundation opens what only it carried", async () => {
    const c = await ctx();
    const composed = composeMove(SOLO, c, NOW)!.project;
    const before = derivePracticeMap(composed, c.metadataMap);
    const foundation = before.lanes[0];
    const remove = replacementMoves(composed, c, foundation.slug, NOW).find((m) => m.kind === "remove")!;
    const after = derivePracticeMap(remove.project, c.metadataMap);
    const d = diffPracticeMaps(before, after);
    expect(d.lanesRemoved).toContain(foundation.slug);
    const onlyIt = before.stations.filter((s) => s.carriers.length === 1 && s.carriers[0] === foundation.slug);
    for (const s of onlyIt) {
      const now = after.stations.find((x) => x.objectId === s.objectId)!;
      if (now.carriers.length === 0) expect(d.stations[s.objectId]).toBe("lost");
    }
    expect(d.lost).toBeGreaterThan(0);
  });

  it("a profile change shows stations appearing", async () => {
    const { metadataMap } = await ctx();
    const before = derivePracticeMap(SOLO, metadataMap);
    const after = derivePracticeMap({ ...SOLO, profile: { ...SOLO.profile, size: "2-5", providerCount: 2 } }, metadataMap);
    expect(diffPracticeMaps(before, after).stations.team_workspace).toBe("appears");
  });
});

describe("architecture moves", () => {
  it("replacements keep every other product and never include the replaced one", async () => {
    const c = await ctx();
    const composed = composeMove(SOLO, c, NOW)!.project;
    const slugs = [...new Set(composed.assignments.map((a) => a.productSlug))];
    const target = slugs[0];
    const moves = replacementMoves(composed, c, target, NOW);
    expect(moves.at(-1)!.kind).toBe("remove");
    for (const m of moves.filter((x) => x.kind === "replace")) {
      const after = new Set(m.project.assignments.map((a) => a.productSlug));
      expect(after.has(target)).toBe(false);
      expect(m.adds.length).toBeGreaterThan(0);
      expect(m.removes).toContain(target);
    }
  });

  it("versions are the decision's own setups, labelled by the optimizer, without repeats", async () => {
    const c = await ctx();
    const composed = composeMove(SOLO, c, NOW)!.project;
    const decision = buildArchitectureDecision({ project: composed, ...c, catalogVersion: "test", now: NOW, priorities: EQUAL_PRIORITIES });
    const versions = practiceVersions(decision);
    expect(versions.length).toBeGreaterThan(0);
    expect(new Set(versions.map((v) => v.alternativeId)).size).toBe(versions.length);
    for (const v of versions) {
      const alt = decision.alternatives.find((a) => a.id === v.alternativeId)!;
      if (v.label !== "Best balance") expect(alt.labels).toContain(v.label);
      const move = versionMove(composed, c, decision, v.alternativeId, v.label, NOW)!;
      // The move is the same product set the decision evaluated.
      expect([...new Set(move.project.assignments.map((a) => a.productSlug))].sort()).toEqual(alt.products.map((p) => p.slug).sort());
      // Software cost of the move equals the decision's figure for that setup.
      expect(derivePracticeModel(move.project, c.metadataMap).cost.knownMonthlyCents).toBe(alt.objectives.knownMonthlyCents);
    }
  });

  it("filling what is open keeps the current products", async () => {
    const c = await ctx();
    const composed = composeMove(SOLO, c, NOW)!.project;
    const grown = { ...composed, profile: { ...composed.profile, size: "2-5" as const, providerCount: 2 } };
    const move = fillOpenMove(grown, c, NOW);
    if (move) {
      const before = new Set(composed.assignments.map((a) => a.productSlug));
      const after = new Set(move.project.assignments.map((a) => a.productSlug));
      for (const s of before) expect(after.has(s)).toBe(true);
    }
  });

  it("consequences are the engines' own figures", async () => {
    const c = await ctx();
    const a = composeMove(SOLO, c, NOW)!.project;
    const slugs = [...new Set(a.assignments.map((x) => x.productSlug))];
    const b = withProductSet(a, c, slugs.slice(1), NOW);
    const ma = derivePracticeModel(a, c.metadataMap);
    const mb = derivePracticeModel(b, c.metadataMap);
    const k = consequencesOf(ma, mb);
    expect(k.softwareDeltaCents).toBe(mb.cost.knownMonthlyCents - ma.cost.knownMonthlyCents);
    if (ma.economics.status === "complete" && mb.economics.status === "complete") {
      expect(k.profitBefore).toBe(ma.economics.figures.annual.operatingProfitCents);
      expect(k.profitAfter).toBe(mb.economics.figures.annual.operatingProfitCents);
    }
  });
});

describe("followProfile", () => {
  it("example values follow the profile; confirmed values stay", () => {
    const solo = exampleAssumptions(SOLO.profile);
    const mine = confirmAssumption({ ...solo, noShowRate: 0.2 }, "attendance");
    const next = followProfile(mine, { ...SOLO.profile, payment: "cash", size: "2-5", providerCount: 3 });
    expect(next.noShowRate).toBe(0.2);
    expect(next.payers).toEqual(exampleAssumptions({ ...SOLO.profile, payment: "cash", size: "2-5", providerCount: 3 }).payers);
    expect(next.clinicians.reduce((t, g) => t + g.count, 0)).toBe(3);
  });

  it("confirmed clinicians are resized to the headcount, owners kept", () => {
    const base = confirmAssumption({ ...exampleAssumptions(SOLO.profile), clinicians: [{ id: "owner", label: "You", count: 1, sessionsPerWeek: 30, weeksPerYear: 48, pay: { kind: "owner" } }] }, "clinicians");
    const up = followProfile(base, { ...SOLO.profile, providerCount: 4, size: "2-5" });
    expect(up.clinicians.reduce((t, g) => t + g.count, 0)).toBe(4);
    expect(up.clinicians[0]).toEqual(base.clinicians[0]);
    const down = followProfile(up, { ...SOLO.profile, providerCount: 1, size: "solo" });
    expect(down.clinicians).toEqual(base.clinicians);
  });
});

describe("paid add-ons in the practice's software cost", () => {
  it("counts an add-on the practice relies on, and an unpriced add-on makes the line unknown", async () => {
    const { metadataMap } = await ctx();
    const { calculateProjectCost } = await import("../services/project-summary-service");
    const { profileToFingerprint } = await import("../adapters/profile-to-fingerprint");
    const fp = profileToFingerprint(SOLO.profile);
    const base = metadataMap.get("theranest")!;
    // Add-on accounting only: the fixture's plans carry no limits (TheraNest's own put telehealth on Premier).
    const pricing = { ...base.pricing!, tiers: base.pricing!.tiers.map(({ limits: _limits, ...t }) => t) };
    const meta = (price?: number) =>
      new Map([["x", { ...base, productSlug: "x", pricing, capabilities: [...base.capabilities.filter((c) => c.capabilityId !== "telehealth"), { capabilityId: "telehealth" as const, strength: "addon" as const, includedInBase: false, requiresAddon: true, addonPriceCents: price, provenance: "unknown" as const }] }]]);
    const project = (caps: ("telehealth" | "scheduling")[]): PracticeProject => ({
      ...SOLO,
      assignments: [{ productSlug: "x", productName: "X", capabilityIds: caps, source: "selected", assignedAt: NOW, needsReview: false }],
    });
    const plain = calculateProjectCost(project(["scheduling"]), fp, meta(1000)).knownMonthlyCents;
    expect(calculateProjectCost(project(["scheduling", "telehealth"]), fp, meta(1000)).knownMonthlyCents).toBe(plain + 1000);
    const unknown = calculateProjectCost(project(["scheduling", "telehealth"]), fp, meta(undefined));
    expect(unknown.lines[0].monthlyCents).toBeNull();
    expect(unknown.isIncomplete).toBe(true);
  });
});
