/**
 * The visual adapters on every condition record: diagrams are built from the
 * record alone, labels are words (never data keys), every comparison cell
 * says what it is, and nothing reads "undefined" or "null".
 */
import { beforeAll, describe, expect, it } from "vitest";
import { getAllLocal } from "@/lib/data/local-queries";
import { buildConditionExperience } from "@/domains/conditions/experience/model";
import { getTreatmentsForCondition } from "@/domains/treatments/experience/treatments-for-condition";
import { assessmentSteps, comparisonCandidates, firstChoiceComparison, lifeStages, sentenceCase, signClusters } from "../condition-visuals";
import { loadTreatmentFacts } from "../treatment-facts";
import type { Matrix } from "../schema";

const conditions = getAllLocal().filter((e) => e.type === "condition");
const RAW_KEY = /_|^[a-z]+[A-Z]/;
const BAD_TEXT = /\b(undefined|null|NaN)\b/;

describe("condition visuals, on every record", () => {
  it("draws signs, ages and assessment steps with readable labels", () => {
    expect(conditions.length).toBeGreaterThan(100);
    let withClusters = 0;
    for (const c of conditions) {
      const content = (c.data ?? {}) as Record<string, unknown>;
      const x = buildConditionExperience(c.name, content, (c.metadata ?? {}) as Record<string, unknown>);
      const clusters = signClusters(x);
      if (clusters.length > 1) withClusters++;
      for (const g of clusters) {
        expect(g.label, `${c.slug} cluster label`).not.toMatch(RAW_KEY);
        expect(g.items.length, `${c.slug} ${g.label} has items`).toBeGreaterThan(0);
        for (const item of g.items) expect(item, c.slug).not.toMatch(BAD_TEXT);
      }
      for (const s of lifeStages(content)) {
        expect(s.label, `${c.slug} stage label`).not.toMatch(RAW_KEY);
        expect(s.items.length).toBeGreaterThan(0);
      }
      for (const s of assessmentSteps(content)) {
        expect(s.title, `${c.slug} step title`).not.toMatch(RAW_KEY);
        expect(s.detail ?? "", c.slug).not.toMatch(BAD_TEXT);
      }
    }
    // Most conditions have grouped signs, so most pages get a diagram rather than a picture.
    expect(withClusters).toBeGreaterThan(conditions.length / 2);
  });
});

describe("first-choice comparisons", () => {
  const matrices: { slug: string; m: Matrix }[] = [];
  beforeAll(async () => {
    for (const c of conditions) {
      const list = await getTreatmentsForCondition(c.slug);
      const picks = comparisonCandidates(list);
      if (picks.length < 2) continue;
      const m = firstChoiceComparison(c.name, list, await loadTreatmentFacts(picks.map((t) => t.slug)));
      if (m) matrices.push({ slug: c.slug, m });
    }
  }, 120_000);

  it("exists for the common conditions", () => {
    const slugs = matrices.map((x) => x.slug);
    for (const s of ["major-depressive-disorder", "generalized-anxiety-disorder", "attention-deficit-hyperactivity-disorder"]) expect(slugs, s).toContain(s);
  });

  it("states every cell, and never shows a missing value as blank", () => {
    for (const { slug, m } of matrices) {
      expect(m.rows.length, slug).toBeGreaterThanOrEqual(2);
      expect(m.rows.length, slug).toBeLessThanOrEqual(6);
      for (const r of m.rows) {
        expect(r.cells.length, `${slug} ${r.label}`).toBe(m.columns.length);
        for (const cell of r.cells) {
          expect(["yes", "no", "na", "unknown", "text"]).toContain(cell.kind);
          if (cell.kind === "text") expect(cell.text.trim().length, `${slug} ${r.label}`).toBeGreaterThan(0);
          expect(cell.text ?? "", `${slug} ${r.label}`).not.toMatch(BAD_TEXT);
        }
      }
    }
  });

  it("never marks a therapy as FDA-approved", () => {
    for (const { slug, m } of matrices) {
      for (const r of m.rows) if (r.cells[0].kind === "text" && r.cells[0].text === "Talk therapy") expect(r.cells[1].kind, `${slug} ${r.label}`).toBe("na");
    }
  });

  it("writes side effects in sentence case, acronyms kept", () => {
    expect(sentenceCase("Decreased Appetite and Weight Loss")).toBe("Decreased appetite and weight loss");
    expect(sentenceCase("QT Prolongation Risk")).toBe("QT prolongation risk");
    expect(sentenceCase("Nausea")).toBe("Nausea");
    expect(sentenceCase("dry mouth")).toBe("dry mouth");
  });
});
