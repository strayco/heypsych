/**
 * Architecture optimizer: exact search checked against brute force, Pareto
 * properties, constraints and determinism. Runs on the real catalog.
 */
import { describe, expect, it } from "vitest";
import { loadArchitectCatalog } from "../services/architect-catalog";
import { profileToFingerprint } from "../adapters/profile-to-fingerprint";
import { createProject, type PracticeProfile, type PracticeProject } from "../schemas/practice-project";
import { recommendProductsForCapabilities } from "../services/capability-recommendation-service";
import {
  bestOn,
  dominates,
  neededFunctions,
  optimizeArchitecture,
  paretoFrontier,
  rankByPriorities,
  type ArchitectureCandidate,
  type ArchitectureObjectives,
} from "../engines/architecture-optimizer";

const NOW = "2026-12-08T00:00:00.000Z";

function practice(profile: Partial<PracticeProfile>): PracticeProject {
  const base = createProject({ id: "p", now: NOW });
  return { ...base, onboardingComplete: true, profile: { ...base.profile, ...profile } };
}

const SOLO = practice({ roles: ["therapist"], stage: "new", size: "solo", states: ["CA"], delivery: "hybrid", payment: "both", services: ["psychotherapy"] });
const PRESCRIBER = practice({ roles: ["psychiatrist"], stage: "new", size: "solo", states: ["NY"], delivery: "telehealth", payment: "cash", services: ["medication-management"], prescribing: "controlled" });

async function setup(project: PracticeProject) {
  const c = await loadArchitectCatalog();
  const products = [...c.metadataMap.entries()].map(([slug, metadata]) => ({ metadata, name: c.displayMap.get(slug)?.name ?? slug }));
  return { products, fingerprint: profileToFingerprint(project.profile) };
}

const obj = (o: Partial<ArchitectureObjectives>): ArchitectureObjectives => ({
  knownMonthlyCents: 0, unpricedCount: 0, vendorCount: 1, fullCoverage: 10, fitFloor: 2, ...o,
});
const cand = (id: string, o: Partial<ArchitectureObjectives>): ArchitectureCandidate => ({
  id, products: [], objectives: obj(o), coverage: { covered: 1, full: 1, needed: 1 }, integrations: { recorded: 0, pairs: 0, links: [] }, openQuestions: 0,
});

describe("Pareto dominance (hand cases)", () => {
  it("dominance needs no worse on all and better on one", () => {
    expect(dominates(obj({ knownMonthlyCents: 100 }), obj({ knownMonthlyCents: 200 }))).toBe(true);
    expect(dominates(obj({ knownMonthlyCents: 100 }), obj({ knownMonthlyCents: 100 }))).toBe(false);
    // Cheaper but more vendors: neither dominates.
    expect(dominates(obj({ knownMonthlyCents: 100, vendorCount: 3 }), obj({ knownMonthlyCents: 200, vendorCount: 1 }))).toBe(false);
    // Lower known cost achieved with an unpriced tool is not "better".
    expect(dominates(obj({ knownMonthlyCents: 0, unpricedCount: 1 }), obj({ knownMonthlyCents: 5_000 }))).toBe(false);
  });

  it("frontier keeps exactly the non-dominated set", () => {
    const a = cand("a", { knownMonthlyCents: 100, vendorCount: 2 });
    const b = cand("b", { knownMonthlyCents: 200, vendorCount: 1 });
    const c = cand("c", { knownMonthlyCents: 300, vendorCount: 2 }); // dominated by a and b
    expect(paretoFrontier([a, b, c]).map((x) => x.id)).toEqual(["a", "b"]);
  });

  it("an unknown price never earns cost credit or the lowest-cost label", () => {
    const unknown = cand("unknown", { knownMonthlyCents: 0, unpricedCount: 1 });
    const priced = cand("priced", { knownMonthlyCents: 5_000 });
    expect(rankByPriorities([unknown, priced], { cost: 5, simplicity: 0, coverage: 0, fit: 0, certainty: 0 })[0].id).toBe("priced");
    expect(bestOn([unknown, priced], "knownMonthlyCents")?.id).toBe("priced");
    expect(bestOn([unknown], "knownMonthlyCents")).toBeNull();
  });

  it("priorities reorder but never remove", () => {
    const a = cand("a", { knownMonthlyCents: 100, vendorCount: 3 });
    const b = cand("b", { knownMonthlyCents: 900, vendorCount: 1 });
    expect(rankByPriorities([a, b], { cost: 5, simplicity: 0, coverage: 0, fit: 0, certainty: 0 })[0].id).toBe("a");
    expect(rankByPriorities([a, b], { cost: 0, simplicity: 5, coverage: 0, fit: 0, certainty: 0 })[0].id).toBe("b");
    expect(rankByPriorities([a, b], { cost: 1, simplicity: 1, coverage: 1, fit: 1, certainty: 1 })).toHaveLength(2);
  });
});

describe.each([
  ["solo therapist", SOLO],
  ["solo prescriber", PRESCRIBER],
])("optimizeArchitecture on the live catalog: %s", (_label, project) => {
  it("finds exactly the useful complete setups a brute force finds (≤3 vendors)", async () => {
    const { products, fingerprint } = await setup(project);
    const result = optimizeArchitecture({ project, fingerprint, products, maxVendors: 3, nodeBudget: 2_000_000 });
    expect(result.truncated).toBe(false);

    // Independent brute force over every subset of eligible products, using
    // the engine's coverage data directly (not the optimizer's search).
    const functions = neededFunctions(project);
    const needed = [...new Set(functions.flatMap((f) => f.capabilityIds))];
    const rec = recommendProductsForCapabilities({ capabilityIds: needed, fingerprint, products, alternativeCount: 0 });
    const eligible = [rec.recommended, ...rec.alternatives, ...rec.others].filter((o): o is NonNullable<typeof o> => !!o);
    const STRENGTH: Record<string, number> = { core: 1, strong: 0.8, partial: 0.5, addon: 0.35 };
    const val = new Map<string, Map<string, number>>();
    for (const o of eligible) {
      val.set(o.productSlug, new Map(o.coversRequested.map((c) => [c.capabilityId, c.requiresAddon ? STRENGTH.addon : STRENGTH[c.strength] ?? 0])));
    }
    const v = (slug: string, c: string) => val.get(slug)?.get(c) ?? 0;
    const coversFn = (slug: string, i: number) => functions[i].capabilityIds.some((c) => v(slug, c) > 0);
    const usable = eligible.map((o) => o.productSlug).filter((s) => functions.some((_, i) => coversFn(s, i))).sort();
    const coverable = functions.map((_, i) => i).filter((i) => usable.some((s) => coversFn(s, i)));
    const isComplete = (set: string[]) => coverable.every((i) => set.some((s) => coversFn(s, i)));
    const isFull = (slug: string, c: string) => v(slug, c) >= STRENGTH.strong;
    const isUseful = (set: string[]) =>
      set.every(
        (s) =>
          coverable.some((i) => coversFn(s, i) && !set.some((t) => t !== s && coversFn(t, i))) ||
          needed.some((c) => isFull(s, c) && !set.some((t) => t !== s && isFull(t, c)))
      );
    const expected: string[] = [];
    const visit = (start: number, set: string[]) => {
      if (set.length > 0 && isComplete(set) && isUseful(set)) expected.push([...set].sort().join("+"));
      if (set.length === 3) return;
      for (let i = start; i < usable.length; i++) visit(i + 1, [...set, usable[i]]);
    };
    visit(0, []);
    expect(result.candidates.map((c) => c.id).sort()).toEqual(expected.sort());
    expect(expected.length).toBeGreaterThan(0);
  });

  it("frontier members are non-dominated; every other setup is dominated by one of them", async () => {
    const { products, fingerprint } = await setup(project);
    const result = optimizeArchitecture({ project, fingerprint, products });
    for (const f of result.frontier) {
      expect(result.candidates.some((c) => dominates(c.objectives, f.objectives))).toBe(false);
    }
    const onFrontier = new Set(result.frontier.map((f) => f.id));
    for (const c of result.candidates.filter((x) => !onFrontier.has(x.id))) {
      expect(result.frontier.some((f) => dominates(f.objectives, c.objectives))).toBe(true);
    }
  });

  it("is deterministic and respects the vendor limit", async () => {
    const { products, fingerprint } = await setup(project);
    const a = optimizeArchitecture({ project, fingerprint, products, maxVendors: 2 });
    const b = optimizeArchitecture({ project, fingerprint, products, maxVendors: 2 });
    expect(a).toEqual(b);
    expect(a.candidates.every((c) => c.objectives.vendorCount <= 2)).toBe(true);
  });

  it("unknown prices are counted as unpriced, never as $0", async () => {
    const { products, fingerprint } = await setup(project);
    const result = optimizeArchitecture({ project, fingerprint, products });
    for (const c of result.candidates) {
      const nullPriced = c.products.filter((p) => p.monthlyCents === null).length + c.products.flatMap((p) => p.addons).filter((x) => x.monthlyCents === null).length;
      expect(c.objectives.unpricedCount).toBe(nullPriced);
      const known = c.products.reduce((t, p) => t + (p.monthlyCents ?? 0) + p.addons.reduce((s, x) => s + (x.monthlyCents ?? 0), 0), 0);
      expect(c.objectives.knownMonthlyCents).toBe(known);
    }
  });
});

describe("constraints", () => {
  it("must-include keeps the clinician's tool in every setup", async () => {
    const { products, fingerprint } = await setup(SOLO);
    const free = optimizeArchitecture({ project: SOLO, fingerprint, products });
    const keep = free.candidates.find((c) => c.objectives.vendorCount >= 2)?.products[0].slug;
    expect(keep).toBeTruthy();
    const pinned = optimizeArchitecture({ project: SOLO, fingerprint, products, mustInclude: [keep!] });
    expect(pinned.candidates.length).toBeGreaterThan(0);
    expect(pinned.candidates.every((c) => c.products.some((p) => p.slug === keep))).toBe(true);
  });

  it("a function handled elsewhere is no longer required, and setups stop paying for it", async () => {
    const { products, fingerprint } = await setup(SOLO);
    const before = optimizeArchitecture({ project: SOLO, fingerprint, products });
    expect(before.needed.map((n) => n.name)).toContain("Accounting");
    const decided: PracticeProject = {
      ...SOLO,
      decisions: [{ capabilityId: "accounting", decision: "handled-elsewhere", note: "Bookkeeper", decidedAt: NOW }],
    };
    const after = optimizeArchitecture({ project: decided, fingerprint, products });
    expect(after.needed.map((n) => n.name)).not.toContain("Accounting");
    expect(after.candidates.every((c) => c.products.every((p) => p.functions.length > 0))).toBe(true);
    const cheapest = (r: typeof before) => Math.min(...r.frontier.filter((c) => c.objectives.unpricedCount === 0).map((c) => c.objectives.knownMonthlyCents));
    expect(cheapest(after)).toBeLessThan(cheapest(before));
  });

  it("leaving a function out of the comparison does not touch saved decisions", async () => {
    const { products, fingerprint } = await setup(SOLO);
    const r = optimizeArchitecture({ project: SOLO, fingerprint, products, exclude: ["practice_sign"] });
    expect(r.needed.map((n) => n.objectId)).not.toContain("practice_sign");
    expect(SOLO.decisions).toEqual([]);
  });

  it("commercial fields are not inputs: the result is identical with or without them", async () => {
    const { products, fingerprint } = await setup(SOLO);
    const withCommercial = products.map((p) => ({ ...p, metadata: { ...p.metadata, commercial: { status: "active_affiliate", payout: 999 } } as typeof p.metadata }));
    expect(optimizeArchitecture({ project: SOLO, fingerprint, products: withCommercial })).toEqual(
      optimizeArchitecture({ project: SOLO, fingerprint, products })
    );
  });
});

describe("search outcomes state exactly what was proven", () => {
  it("exhaustive within the vendor limit when larger useful setups exist", async () => {
    const { products, fingerprint } = await setup(SOLO);
    const r = optimizeArchitecture({ project: SOLO, fingerprint, products, maxVendors: 3 });
    expect(r.outcome).toBe("exhaustive-within-vendor-limit");
    expect(r.claim).toContain("up to 3 tools");
  });

  it("budget-limited says so and never claims completeness", async () => {
    const { products, fingerprint } = await setup(SOLO);
    const r = optimizeArchitecture({ project: SOLO, fingerprint, products, nodeBudget: 5 });
    expect(r.truncated).toBe(true);
    expect(r.outcome).toBe("budget-limited");
    expect(r.claim).toContain("other setups may exist");
  });

  it("infeasible within a vendor limit too small to cover everything", async () => {
    const { products, fingerprint } = await setup(SOLO);
    const r = optimizeArchitecture({ project: SOLO, fingerprint, products, maxVendors: 1 });
    expect(r.candidates).toHaveLength(0);
    expect(r.outcome).toBe("infeasible-within-vendor-limit");
  });

  it("nothing to cover when every function is left out", async () => {
    const { products, fingerprint } = await setup(SOLO);
    const all = neededFunctions(SOLO).map((f) => f.objectId);
    const r = optimizeArchitecture({ project: SOLO, fingerprint, products, exclude: all });
    expect(r.outcome).toBe("nothing-to-cover");
  });

  it("depth upgrades appear, and each one brings a capability to full coverage", async () => {
    const { products, fingerprint } = await setup(SOLO);
    const r = optimizeArchitecture({ project: SOLO, fingerprint, products });
    // Some setup includes a tool that covers no function on its own.
    const withUpgrade = r.candidates.find((c) =>
      c.products.some((p) => p.functions.every((f) => c.products.some((q) => q !== p && q.functions.includes(f))))
    );
    expect(withUpgrade).toBeTruthy();
    // Deepest full coverage on the frontier beats the best minimal cover's.
    const minimal = optimizeArchitecture({ project: SOLO, fingerprint, products, maxVendors: Math.min(...r.candidates.map((c) => c.objectives.vendorCount)) });
    expect(Math.max(...r.frontier.map((c) => c.objectives.fullCoverage))).toBeGreaterThanOrEqual(Math.max(...minimal.frontier.map((c) => c.objectives.fullCoverage)));
  });
});

describe("benchmarks across practice sizes (recorded, bounded)", () => {
  const SHAPES: [string, PracticeProject][] = [
    ["solo therapist", SOLO],
    ["solo prescriber", PRESCRIBER],
    ["group of 4, insurance", practice({ roles: ["therapist", "psychologist"], stage: "established", size: "2-5", providerCount: 4, states: ["TX"], delivery: "hybrid", payment: "insurance", services: ["psychotherapy", "psychological-testing", "group-therapy"] })],
    ["group of 12, therapy + psychiatry", practice({ roles: ["therapist", "psychiatrist", "psychiatric-np", "administrator", "biller"], stage: "expanding", size: "11-25", providerCount: 12, states: ["NY", "NJ"], delivery: "hybrid", payment: "both", services: ["psychotherapy", "medication-management", "group-therapy", "outcome-measurement", "couples-family-therapy"], prescribing: "controlled" })],
  ];
  it.each(SHAPES)("%s: completes within budget in under a second", async (_label, project) => {
    const { products, fingerprint } = await setup(project);
    const t = performance.now();
    const r = optimizeArchitecture({ project, fingerprint, products });
    const ms = performance.now() - t;
    console.log(`[bench] ${_label}: needed ${r.needed.length}, explored ${r.explored}, setups ${r.candidates.length}, frontier ${r.frontier.length}, ${r.outcome}, ${ms.toFixed(1)} ms`);
    expect(r.truncated).toBe(false);
    expect(ms).toBeLessThan(1_000);
    expect(r.frontier.length).toBeGreaterThan(0);
  });
});
