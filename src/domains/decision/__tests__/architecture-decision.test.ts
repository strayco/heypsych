import { describe, expect, it } from "vitest";
import { loadArchitectCatalog } from "@/domains/architect/services/architect-catalog";
import { buildSampleProject } from "@/domains/blueprint/sample";
import { EQUAL_PRIORITIES } from "@/domains/architect/engines/architecture-optimizer";
import { buildArchitectureDecision, StoredArchitectureDecisionZ, toStoredDecision } from "../architecture-decision";

const NOW = "2026-12-08T00:00:00.000Z";

async function base() {
  const c = await loadArchitectCatalog();
  const project = buildSampleProject(c.metadataMap, c.displayMap);
  return { c, project, input: { project, metadataMap: c.metadataMap, displayMap: c.displayMap, catalogVersion: c.version, now: NOW, priorities: EQUAL_PRIORITIES } };
}

describe("architecture decision artifact", () => {
  it("is deterministic and records every version needed to explain it", async () => {
    const { input } = await base();
    const a = buildArchitectureDecision(input);
    expect(buildArchitectureDecision(input)).toEqual(a);
    expect(a.versions).toMatchObject({ evaluator: expect.stringMatching(/^architecture-optimizer@/), catalog: input.catalogVersion, economicsModel: "1.0.0" });
    expect(a.search.claim.length).toBeGreaterThan(10);
    expect(a.alternatives[0].rank).toBe(1);
    expect(a.selected?.id).toBe(a.alternatives[0].id);
  });

  it("marks the current setup and writes trade-offs from the numbers", async () => {
    const { input } = await base();
    const d = buildArchitectureDecision(input);
    // The sample practice uses the optimizer's top fully priced setup.
    expect(d.alternatives.some((x) => x.isCurrent)).toBe(true);
    const other = d.alternatives.find((x) => !x.isCurrent && x.objectives.vendorCount !== d.current!.objectives.vendorCount)!;
    expect(other.tradeoffs.some((t) => /vendor/.test(t))).toBe(true);
    for (const alt of d.alternatives) {
      for (const t of alt.tradeoffs) expect(t).not.toMatch(/\b1 (vendors|tools|capabilities)\b/); // singular handled
    }
  });

  it("selecting an alternative explains its software change product by product", async () => {
    const { input } = await base();
    const first = buildArchitectureDecision(input);
    const target = first.alternatives.find((x) => !x.isCurrent)!;
    const d = buildArchitectureDecision({ ...input, selectedId: target.id });
    expect(d.selected?.id).toBe(target.id);
    expect(d.selected?.costChange.lines.length).toBeGreaterThan(0);
    expect(d.selected?.functions.length).toBe(d.functions.needed.length);
  });

  it("the fewer-changes preference moves setups that keep current tools up", async () => {
    const { input } = await base();
    const plain = buildArchitectureDecision(input);
    const stable = buildArchitectureDecision({ ...input, stability: 20 });
    const avg = (d: typeof plain) => d.alternatives.slice(0, 5).reduce((t, a) => t + a.changesFromCurrent, 0) / 5;
    expect(avg(stable)).toBeLessThanOrEqual(avg(plain));
    expect(stable.alternatives).toHaveLength(plain.alternatives.length); // reorders, never removes
  });

  it("stored form is capped, keeps the selection and validates on read", async () => {
    const { input } = await base();
    const d = buildArchitectureDecision(input);
    const stored = toStoredDecision(d, 3);
    expect(stored.alternatives.length).toBeLessThanOrEqual(5);
    expect(stored.alternatives.some((a) => a.id === d.selected?.id)).toBe(true);
    const json = JSON.parse(JSON.stringify(stored));
    expect(StoredArchitectureDecisionZ.safeParse(json).success).toBe(true);
    expect(JSON.stringify(stored).length).toBeLessThan(100_000);
  });
});
