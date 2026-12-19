/**
 * Integration: an approved software data update reaches current
 * calculations, and a purchased report keeps its original snapshot.
 *
 * Path exercised (no shortcuts): a published live overlay (the same row
 * shape Admin publishes) → ClinicianToolService validation and application →
 * ArchitectProductService rebuild → loadArchitectCatalog → cost engine →
 * economics engine → Blueprint composer. The "purchased" document is the
 * JSON a report row stores; it is never recomputed.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

const live = vi.hoisted(() => ({ rows: [] as unknown[], version: "v1" }));
vi.mock("@/lib/live/state", () => ({
  getLiveTools: async () => ({ rows: live.rows, version: live.version, source: "database" }),
  getLiveConfig: async () => ({ flags: {}, copy: {}, experiments: {}, version: live.version }),
  TAG_TOOLS: "hp-live-tools",
  TAG_CONFIG: "hp-live-config",
}));

import { ClinicianToolService } from "@/lib/tools/clinician-tool-service";
import { loadArchitectCatalog } from "@/domains/architect/services/architect-catalog";
import { computeEconomics } from "@/domains/practice-economics";
import { clinicianHeadcount, technologyCostFor } from "@/domains/practice-economics/bridge";
import { composeBlueprint } from "../compose";
import { buildSampleProject, SAMPLE_GENERATED_AT } from "../sample";

beforeEach(() => {
  live.rows = [];
  live.version = "v1";
  ClinicianToolService.clearCache();
});

describe("published price update vs purchased report", () => {
  it("current calculations consume the update; the stored report does not change", async () => {
    // 1. Purchase-time catalog and report.
    const before = await loadArchitectCatalog();
    expect(before.version).toBe("v1");
    const project = buildSampleProject(before.metadataMap, before.displayMap);
    const headcount = clinicianHeadcount(project.economics!);
    const purchased = composeBlueprint({
      project,
      metadataMap: before.metadataMap,
      displayMap: before.displayMap,
      catalogVersion: before.version,
      id: "order-1",
      generatedAt: SAMPLE_GENERATED_AT,
    });
    const stored = JSON.parse(JSON.stringify(purchased)); // what hp_reports holds
    const techBefore = technologyCostFor(project, before.metadataMap, headcount);

    // 2. An approved price change for the practice's main tool is published.
    const main = project.assignments[0].productSlug;
    const base = await ClinicianToolService.getBaseTool(main);
    expect(base?.pricing?.starting_price_cents).toBeGreaterThan(0);
    const raised = base!.pricing!.starting_price_cents! + 1_000;
    // Every paid plan rises by $10: a setup is priced on the plan that can do its work, not always the cheapest.
    const tiers = base!.pricing!.tiers?.map((t) => (t.price_cents ? { ...t, price_cents: t.price_cents + 1_000 } : t));
    live.rows = [{ kind: "tool", key: main, value: { pricing: { ...base!.pricing, starting_price_cents: raised, tiers } }, id: 1 }];
    live.version = "v2";

    // 3. Current calculations consume it.
    const after = await loadArchitectCatalog();
    expect(after.version).toBe("v2");
    expect(ClinicianToolService.getLiveStatus().errors).toEqual([]);
    const techAfter = technologyCostFor(project, after.metadataMap, headcount);
    const lineBefore = techBefore.summary.lines.find((l) => l.productSlug === main)!;
    const lineAfter = techAfter.summary.lines.find((l) => l.productSlug === main)!;
    expect(lineAfter.monthlyCents! - lineBefore.monthlyCents!).toBe(1_000 * headcount); // per-clinician price × headcount

    const econBefore = computeEconomics(project.economics!, techBefore.technology);
    const econAfter = computeEconomics(project.economics!, techAfter.technology);
    if (econBefore.status !== "complete" || econAfter.status !== "complete") throw new Error("model invalid");
    expect(econBefore.figures.annual.operatingProfitCents - econAfter.figures.annual.operatingProfitCents).toBe(1_000 * headcount * 12);

    const current = composeBlueprint({
      project,
      metadataMap: after.metadataMap,
      displayMap: after.displayMap,
      catalogVersion: after.version,
      id: "order-2",
      generatedAt: SAMPLE_GENERATED_AT,
    });
    expect(current.versions.catalog).toBe("v2");
    expect(current.headline[0].value).not.toBe(purchased.headline[0].value);

    // 4. The purchased report is its original snapshot.
    expect(stored).toEqual(purchased);
    expect(stored.versions.catalog).toBe("v1");
    const softwareCell = JSON.stringify(stored.sections.find((s: { id: string }) => s.id === "technology"));
    expect(softwareCell).toContain(`$${Math.round(lineBefore.monthlyCents! / 100)}`);
  });

  it("an invalid overlay is rejected and current calculations keep the reviewed price", async () => {
    const before = await loadArchitectCatalog();
    const project = buildSampleProject(before.metadataMap, before.displayMap);
    const main = project.assignments[0].productSlug;
    const reviewed = before.metadataMap.get(main)!.pricing;
    live.rows = [{ kind: "tool", key: main, value: { pricing: { model: "not-a-model" } }, id: 2 }];
    live.version = "v3";
    const after = await loadArchitectCatalog();
    expect(ClinicianToolService.getLiveStatus().errors.length).toBe(1);
    expect(after.metadataMap.get(main)!.pricing).toEqual(reviewed);
  });
});
