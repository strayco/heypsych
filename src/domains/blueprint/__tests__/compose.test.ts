/**
 * Launch Blueprint composer, against the real published catalog.
 */
import { describe, expect, it } from "vitest";
import { loadArchitectCatalog } from "@/domains/architect/services/architect-catalog";
import { createProject, type PracticeProject } from "@/domains/architect/schemas/practice-project";
import { computeEconomics } from "@/domains/practice-economics";
import { technologyCostFor } from "@/domains/practice-economics/bridge";
import { composeBlueprint } from "../compose";
import { buildSampleProject, SAMPLE_GENERATED_AT, SAMPLE_REPORT_ID } from "../sample";
import { BlueprintInputZ } from "../input";
import type { Block, BlueprintDocument } from "../types";

async function catalog() {
  return loadArchitectCatalog();
}

function text(doc: BlueprintDocument): string {
  const parts: string[] = [];
  const visit = (b: Block) => {
    parts.push(JSON.stringify(b));
  };
  for (const s of doc.sections) {
    parts.push(s.title, s.intro ?? "");
    s.blocks.forEach(visit);
  }
  return parts.join("\n");
}

describe("composeBlueprint", () => {
  it("builds the full sample Blueprint from the live catalog, deterministically", async () => {
    const { metadataMap, displayMap } = await catalog();
    const project = buildSampleProject(metadataMap, displayMap);
    expect(project.assignments.length).toBeGreaterThanOrEqual(2);
    const params = { project, metadataMap, displayMap, catalogVersion: "test", id: SAMPLE_REPORT_ID, generatedAt: SAMPLE_GENERATED_AT, sample: true };
    const a = composeBlueprint(params);
    const b = composeBlueprint(params);
    expect(a).toEqual(b);
    expect(a.sections.map((s) => s.id)).toEqual([
      "summary",
      "practice",
      "architecture",
      "setups",
      "alternatives",
      "technology",
      "economics",
      "break-even",
      "startup",
      "sensitivity",
      "scenarios",
      "procurement",
      "implementation",
      "learning",
      "sources",
      "assumptions",
    ]);
    expect(a.headline).toHaveLength(4);
    expect(a.versions.economicsModel).toBe("1.0.0");
  });

  it("headline numbers are the engine's numbers, not recomputed", async () => {
    const { metadataMap, displayMap } = await catalog();
    const project = buildSampleProject(metadataMap, displayMap);
    const doc = composeBlueprint({ project, metadataMap, displayMap, catalogVersion: "t", id: "x", generatedAt: SAMPLE_GENERATED_AT });
    const { technology } = technologyCostFor(project, metadataMap, 3);
    const result = computeEconomics(project.economics!, technology);
    if (result.status !== "complete") throw new Error("model invalid");
    const profit = `$${Math.round(result.figures.annual.operatingProfitCents / 100).toLocaleString("en-US")}`;
    expect(doc.headline[0].value).toBe(profit);
  });

  it("never claims compliance: BAA and EPCS appear only as checks", async () => {
    const { metadataMap, displayMap } = await catalog();
    const doc = composeBlueprint({ project: buildSampleProject(metadataMap, displayMap), metadataMap, displayMap, catalogVersion: "t", id: "x", generatedAt: SAMPLE_GENERATED_AT });
    const all = text(doc);
    expect(all).not.toMatch(/HIPAA[- ]compliant|is compliant|EPCS certified|guarantee/i);
    expect(all).toMatch(/BAA/);
  });

  it("works for a fresh project with no tools and example assumptions, and says so", async () => {
    const { metadataMap, displayMap } = await catalog();
    const base = createProject({ id: "p", now: SAMPLE_GENERATED_AT });
    const project: PracticeProject = {
      ...base,
      onboardingComplete: true,
      profile: { roles: ["psychiatrist"], stage: "new", size: "solo", states: ["NY"], delivery: "telehealth", payment: "cash", services: ["medication-management"], prescribing: "controlled" },
    };
    const doc = composeBlueprint({ project, metadataMap, displayMap, catalogVersion: "t", id: "p", generatedAt: SAMPLE_GENERATED_AT });
    const all = text(doc);
    expect(all).toContain("still example values");
    expect(all).toContain("No tools chosen in Practice Architect yet");
    expect(doc.sections.find((s) => s.id === "alternatives")).toBeUndefined();
  });

  it("reports an invalid model instead of numbers", async () => {
    const { metadataMap, displayMap } = await catalog();
    const project = buildSampleProject(metadataMap, displayMap);
    const broken = { ...project, economics: { ...project.economics!, payers: project.economics!.payers.map((p) => ({ ...p, share: 0.3 })) } };
    const doc = composeBlueprint({ project: broken, metadataMap, displayMap, catalogVersion: "t", id: "x", generatedAt: SAMPLE_GENERATED_AT });
    expect(doc.headline).toHaveLength(0);
    expect(text(doc)).toContain("could not run");
    expect(doc.sections.find((s) => s.id === "economics")).toBeUndefined();
  });

  it("lays the functions out stage by stage, marks tools already in use, and links only to recorded requirements and HeyPsych pages", async () => {
    const { metadataMap, displayMap } = await catalog();
    const sample = buildSampleProject(metadataMap, displayMap);
    const project = { ...sample, assignments: sample.assignments.map((a, i) => (i === 0 ? { ...a, source: "existing" as const, suggested: false } : a)) };
    const doc = composeBlueprint({ project, metadataMap, displayMap, catalogVersion: "t", id: "x", generatedAt: SAMPLE_GENERATED_AT });
    const architecture = doc.sections.find((s) => s.id === "architecture")!;
    const table = architecture.blocks.find((b) => b.type === "table");
    if (!table || table.type !== "table") throw new Error("no architecture table");
    const stages = table.rows.map((r) => (typeof r[0] === "string" ? r[0] : r[0].text)).filter(Boolean);
    expect(stages[0]).toBe("Access");
    expect(stages).toEqual([...new Set(stages)]);
    expect(JSON.stringify(table.rows)).toContain("You use it now");
    const learning = doc.sections.find((s) => s.id === "learning")!;
    const sources = learning.blocks.find((b) => b.type === "sources");
    if (!sources || sources.type !== "sources") throw new Error("no links");
    for (const item of sources.items) expect(item.url).toMatch(/^\/(tools\/for-clinicians\/[a-z-]+|practice)$/);
    // Requirements are the atlas's own sentences.
    const list = learning.blocks.find((b) => b.type === "list");
    if (list && list.type === "list") for (const item of list.items) expect(item.text).toMatch(/business associate agreement|credentialed|EPCS/);
  });

  it("the sample snapshot is a valid purchase input", async () => {
    const { metadataMap, displayMap } = await catalog();
    expect(BlueprintInputZ.safeParse({ project: buildSampleProject(metadataMap, displayMap) }).success).toBe(true);
  });
});
