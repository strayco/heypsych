/**
 * Intelligence contract and knowledge gaps (native, no database).
 */
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { approvalRequirement, canTransition, CandidateUpdateZ, REVIEW_TRANSITIONS } from "../asset";
import { detectKnowledgeGaps, integrationMatters, REPRESENTATIVE_PRACTICES, type GapProduct } from "../gaps";
import { gapIdFor, isGapId } from "../ids";
import { loadGapProducts } from "@/lib/foundry/catalog";

const NOW = Date.parse("2026-12-09T00:00:00Z");

describe("candidate contract", () => {
  it("only allows the documented review transitions", () => {
    expect(canTransition("candidate", "validated")).toBe(true);
    expect(canTransition("candidate", "approved")).toBe(false); // must be validated first
    expect(canTransition("validated", "published")).toBe(false); // approve before publish
    expect(canTransition("published", "rolled-back")).toBe(true);
    expect(REVIEW_TRANSITIONS.rejected).toEqual([]);
  });

  it("AI agreement is never proof: unmatched quotes need a human override, clinical needs a board reviewer", () => {
    expect(approvalRequirement({ riskTier: "nonclinical-fact", verification: "quote-matched" })).toMatchObject({ needsOverrideNote: false, needsBoardReviewer: false });
    expect(approvalRequirement({ riskTier: "nonclinical-fact", verification: "fetch-blocked" })).toMatchObject({ needsOverrideNote: true });
    expect(approvalRequirement({ riskTier: "clinical", verification: "quote-matched" })).toMatchObject({ needsBoardReviewer: true });
  });

  it("the committed research candidates parse against the contract", () => {
    const file = path.join(process.cwd(), "data/intelligence/research/2026-12-09-pricing-candidates.validated.json");
    const rows = JSON.parse(fs.readFileSync(file, "utf8")) as { candidate: unknown }[];
    expect(rows.length).toBe(8);
    for (const r of rows) expect(CandidateUpdateZ.safeParse(r.candidate).success).toBe(true);
  });
});

describe("gap ids", () => {
  it("are stable and validated", () => {
    expect(isGapId("pricing-unknown:mentalyc")).toBe(true);
    expect(isGapId(gapIdFor.integration("theranest", "berries"))).toBe(true);
    expect(gapIdFor.integration("theranest", "berries")).toBe("integration-unknown:berries+theranest");
    expect(isGapId("pricing-unknown:../../etc")).toBe(false);
    expect(isGapId("drop table")).toBe(false);
  });
});

describe("detectKnowledgeGaps on the live catalog", () => {
  it("finds pricing gaps the catalog actually has, ranked with explainable factors", async () => {
    const { products } = await loadGapProducts();
    const run = detectKnowledgeGaps({ products, now: NOW });
    expect(run.gaps.length).toBeGreaterThan(10);
    for (const g of run.gaps) {
      expect(isGapId(g.id)).toBe(true);
      const sum = Math.round(g.factors.reduce((t, f) => t + f.contribution, 0));
      expect(g.priority).toBe(sum);
    }
    // Ranked
    for (let i = 1; i < run.gaps.length; i++) expect(run.gaps[i - 1].priority).toBeGreaterThanOrEqual(run.gaps[i].priority);
    // A price the record holds under a key the schema does not read is unknown to the product.
    expect(run.gaps.map((g) => g.id)).toContain("pricing-unknown:zoom-for-healthcare");
    expect(run.timings).toHaveLength(REPRESENTATIVE_PRACTICES.length);
    expect(run.timings.every((t) => !t.truncated)).toBe(true);
  });

  it("is deterministic and needs no customer data", async () => {
    const { products } = await loadGapProducts();
    const strip = (r: ReturnType<typeof detectKnowledgeGaps>) => ({ ...r, timings: r.timings.map((t) => ({ ...t, ms: 0 })) });
    expect(strip(detectKnowledgeGaps({ products, now: NOW }))).toEqual(strip(detectKnowledgeGaps({ products, now: NOW })));
    expect(REPRESENTATIVE_PRACTICES.every((p) => p.project.name === "My Practice" && p.project.assignments.length === 0)).toBe(true);
  });

  it("anonymous encounter counts raise a gap's priority", async () => {
    const { products } = await loadGapProducts();
    const base = detectKnowledgeGaps({ products, now: NOW });
    const target = base.gaps[base.gaps.length - 1].id;
    const boosted = detectKnowledgeGaps({ products, now: NOW, encounters: { [target]: 500 } });
    expect(boosted.gaps.find((g) => g.id === target)!.priority).toBeGreaterThan(base.gaps.find((g) => g.id === target)!.priority);
  });

  it("only flags integrations where data must move between the record system and the tool", () => {
    const p = (slug: string, category: string): GapProduct => ({ slug, name: slug, category, metadata: { productSlug: slug, capabilityMapStatus: "unreviewed", capabilities: [], integrations: [] } });
    expect(integrationMatters(p("ehr", "ehr-practice-management"), p("scribe", "ai-scribe-documentation"))).toBe(true);
    expect(integrationMatters(p("dir", "marketing-patient-acquisition"), p("books", "billing-rcm-insurance"))).toBe(false);
  });
});
