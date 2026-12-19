/**
 * One list of what is still to decide: the Blueprint counts and names
 * exactly what Practice Architect's overview and domains do, and malpractice
 * cover (a policy with an insurer, never software) is never an open
 * function whose cost is left out while the economics counts it. No figures
 * are fixed here; both sides are worked out from the catalog.
 */
import { describe, expect, it } from "vitest";
import { loadArchitectCatalog } from "@/domains/architect/services/architect-catalog";
import { createProject, type PracticeProject } from "@/domains/architect/schemas/practice-project";
import { composeMove } from "@/domains/architect/services/architecture-moves";
import { entry, entryProfile, snapshotOf, unresolvedItems } from "@/domains/architect/plan";
import { buildSetupPlan } from "@/domains/architect/services/setup-plan-service";
import { deriveWorldState } from "@/domains/architect/world/world-state";
import { composeBlueprint } from "../compose";
import type { Block, BlueprintDocument } from "../types";

const NOW = "2026-12-15T00:00:00.000Z";

type Table = Extract<Block, { type: "table" }>;
const cellText = (c: unknown) => (typeof c === "string" ? c : ((c as { text?: string } | null)?.text ?? ""));

async function practice() {
  const c = await loadArchitectCatalog();
  const ctx = { metadataMap: c.metadataMap, displayMap: c.displayMap };
  const e = entry("start");
  const base: PracticeProject = { ...createProject({ id: "p", now: NOW }), onboardingComplete: true, profile: entryProfile(e, "therapist"), plan: { intention: e.intention, startedAt: NOW } };
  return { c, project: composeMove(base, ctx, NOW)!.project };
}

function findings(doc: BlueprintDocument): string[] {
  const list = doc.sections.find((s) => s.id === "summary")!.blocks.find((b) => b.type === "list") as Extract<Block, { type: "list" }>;
  return list.items.map((i) => i.text);
}

function functionsTable(doc: BlueprintDocument): Table {
  return doc.sections.find((s) => s.id === "architecture")!.blocks.find((b) => b.type === "table") as Table;
}

describe("the Blueprint's open items are Practice Architect's", () => {
  it("counts what is still to decide exactly as the overview lists it", async () => {
    const { c, project } = await practice();
    const accounting = snapshotOf(project, c.metadataMap).map.stations.find((s) => s.objectId === "accounting_folder")!.carriers;
    const without: PracticeProject = { ...project, assignments: project.assignments.filter((a) => !accounting.includes(a.productSlug)) };
    for (const p of [project, without]) {
      const items = unresolvedItems(snapshotOf(p, c.metadataMap).map);
      const doc = composeBlueprint({ project: p, metadataMap: c.metadataMap, displayMap: c.displayMap, catalogVersion: "test", id: "p", generatedAt: NOW, sample: false });
      const stated = findings(doc).find((t) => /still to decide/.test(t));
      if (items.length === 0) expect(stated).toBeUndefined();
      else expect(stated).toMatch(new RegExp(`^${items.length} thing`));
      // Every function the table calls open is on the Architect's list.
      const openRows = functionsTable(doc).rows.filter((r) => /^Open/.test(cellText(r[3]))).map((r) => cellText(r[1]));
      const openStations = snapshotOf(p, c.metadataMap).map.stations.filter((s) => s.state === "open").map((s) => s.name);
      expect(openRows.sort()).toEqual(openStations.sort());
    }
    expect(unresolvedItems(snapshotOf(without, c.metadataMap).map).length).toBeGreaterThan(0);
  });

  it("arranges malpractice cover with an insurer, costed as the economics counts it, never left open", async () => {
    const { c, project } = await practice();
    const doc = composeBlueprint({ project, metadataMap: c.metadataMap, displayMap: c.displayMap, catalogVersion: "test", id: "p", generatedAt: NOW, sample: false });
    const row = functionsTable(doc).rows.find((r) => cellText(r[1]) === "Malpractice cover");
    expect(row).toBeDefined();
    expect(cellText(row![3])).toBe("Arranged with an insurer");
    // Its cost is the economics' malpractice line (an example here), or unknown: never "excluded".
    expect(cellText(row![4])).toMatch(/^(Not known|\$[\d,]+\/mo(, example)?)$/);
    const architecture = JSON.stringify(doc.sections.find((s) => s.id === "architecture")!.blocks.filter((b) => b.type === "callout"));
    expect(architecture).not.toMatch(/Malpractice/);
    // The setup plan's open decisions are the functions Practice Architect calls open; the policy is paperwork.
    const plan = buildSetupPlan(project, deriveWorldState(project));
    const decide = plan.groups.find((g) => g.id === "decide")?.tasks.map((t) => t.taskId) ?? [];
    const open = snapshotOf(project, c.metadataMap).map.stations.filter((s) => s.state === "open").map((s) => `decide:${s.objectId}`);
    expect(decide.sort()).toEqual(open.sort());
    expect(plan.groups.flatMap((g) => g.tasks).map((t) => t.taskId)).toContain("cover:insurance_frame");
  });
});
