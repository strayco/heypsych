/**
 * The Blueprint introduction promises what a Blueprint holds and previews a
 * real one. Every part it names opens a section the composer really
 * produces, and the preview has what it draws from: a cover's four figures
 * and the first months of cash.
 */
import { describe, expect, it } from "vitest";
import { loadArchitectCatalog } from "@/domains/architect/services/architect-catalog";
import { composeBlueprint } from "@/domains/blueprint/compose";
import { buildSampleProject, SAMPLE_GENERATED_AT, SAMPLE_REPORT_ID } from "@/domains/blueprint/sample";
import { HOLDS } from "../_lib/holds";

async function sample() {
  const { metadataMap, displayMap, version } = await loadArchitectCatalog();
  const project = buildSampleProject(metadataMap, displayMap);
  return composeBlueprint({ project, metadataMap, displayMap, catalogVersion: version, id: SAMPLE_REPORT_ID, generatedAt: SAMPLE_GENERATED_AT, sample: true });
}

describe("the Blueprint introduction", () => {
  it("names seven parts, each one a section of the composed example", async () => {
    const doc = await sample();
    const ids = new Set(doc.sections.map((s) => s.id));
    expect(HOLDS.map((h) => h.title)).toEqual(["Conclusions", "Decisions", "Costs", "Dependencies", "Tasks", "Open questions", "Resources"]);
    for (const h of HOLDS) expect(ids.has(h.section), h.section).toBe(true);
  });

  it("previews a fictional practice, marked as a sample, with the figures and cash its pages show", async () => {
    const doc = await sample();
    expect(doc.sample).toBe(true);
    expect(doc.practiceName).toMatch(/fictional/i);
    expect(doc.headline.length).toBeGreaterThanOrEqual(4);
    const cash = doc.sections.flatMap((s) => s.blocks).find((b) => b.type === "cashflow");
    expect(cash && cash.type === "cashflow" ? cash.months.length : 0).toBeGreaterThanOrEqual(12);
  });
});
