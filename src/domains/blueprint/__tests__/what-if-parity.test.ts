/**
 * One calculation feeds Practice Architect's preview and the Blueprint's
 * "What if": for the same practice, each scenario the Blueprint shows has
 * exactly the rows the Architect's preview and calculation show (no
 * figures are fixed here; both sides are worked out from the catalog).
 */
import { describe, expect, it } from "vitest";
import { loadArchitectCatalog } from "@/domains/architect/services/architect-catalog";
import { createProject, type PracticeProject } from "@/domains/architect/schemas/practice-project";
import { composeMove } from "@/domains/architect/services/architecture-moves";
import { consequenceView, entry, entryProfile, explainChange, planWhatIfs, previewSummary, shortWhatIf, snapshotOf } from "@/domains/architect/plan";
import { composeBlueprint } from "../compose";

const NOW = "2026-12-15T00:00:00.000Z";

describe("the Blueprint's What if is the Architect's preview", () => {
  it("shows, for adding a clinician and taking insurance, the rows the Architect shows", async () => {
    const c = await loadArchitectCatalog();
    const ctx = { metadataMap: c.metadataMap, displayMap: c.displayMap };
    const e = entry("start");
    const base: PracticeProject = { ...createProject({ id: "p", now: NOW }), onboardingComplete: true, profile: entryProfile(e, "therapist"), plan: { intention: e.intention, startedAt: NOW } };
    const project = composeMove(base, ctx, NOW)!.project;
    const doc = composeBlueprint({ project, metadataMap: c.metadataMap, displayMap: c.displayMap, catalogVersion: "test", id: "p", generatedAt: NOW, sample: false });
    const section = doc.sections.find((s) => s.id === "scenarios")!;
    const tables = section.blocks.filter((b) => b.type === "table") as Extract<(typeof section.blocks)[number], { type: "table" }>[];

    const before = snapshotOf(project, c.metadataMap);
    const plans = planWhatIfs({ project, ctx, decision: null, opts: { compose: true, now: project.updatedAt } });
    for (const id of ["team:+1", "payment:both"]) {
      const w = plans.find((p) => p.id === id)!.build();
      const after = snapshotOf(w.project, c.metadataMap);
      const view = consequenceView(before, after, explainChange(before, after, w.kind), w.kind, { metadataMap: c.metadataMap });
      const summary = previewSummary({ id, kind: w.kind, name: shortWhatIf(id, w.phrase), before, after, view, withheld: false });
      const table = tables.find((t) => t.caption === summary.title);
      expect(table, `a table for ${summary.title}`).toBeDefined();
      const expected = [[summary.figure!.label, summary.figure!.now, summary.figure!.next, summary.figure!.delta], ...view.figures.map((f) => [f.label, f.now, f.next, f.delta ?? "—"])];
      expect(table!.rows).toEqual(expected);
    }
  });
});
