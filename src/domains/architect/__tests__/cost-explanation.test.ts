import { describe, expect, it } from "vitest";
import { explainCostChange, basisText } from "../services/cost-explanation";
import type { ProjectCostLine, ProjectCostSummary } from "../services/project-summary-service";

const line = (slug: string, monthlyCents: number | null, basis: string, extra: Partial<ProjectCostLine> = {}): ProjectCostLine => ({
  productSlug: slug,
  productName: slug.toUpperCase(),
  monthlyCents,
  requiresQuote: false,
  isEstimate: false,
  basis,
  ...extra,
});
const summary = (lines: ProjectCostLine[]): ProjectCostSummary => ({
  lines,
  knownMonthlyCents: lines.reduce((t, l) => t + (l.requiresQuote || l.monthlyCents === null ? 0 : l.monthlyCents), 0),
  unknownCount: lines.filter((l) => l.monthlyCents === null && !l.requiresQuote).length,
  quoteCount: lines.filter((l) => l.requiresQuote).length,
  isIncomplete: lines.some((l) => l.monthlyCents === null || l.requiresQuote),
  hasEstimatedLines: false,
  assumptions: [],
});

describe("explainCostChange", () => {
  it("adding a clinician: names the per-clinician tools, their deltas, and the flat tool that did not move", () => {
    const before = summary([line("ehr", 6_900 * 3, "per-provider-month"), line("scribe", 1_999 * 3, "per-provider-month"), line("claims", 3_000, "flat-monthly")]);
    const after = summary([line("ehr", 6_900 * 4, "per-provider-month"), line("scribe", 1_999 * 4, "per-provider-month"), line("claims", 3_000, "flat-monthly")]);
    const e = explainCostChange(before, after, { headcountBefore: 3, headcountAfter: 4, priceCheckedOn: (s) => (s === "ehr" ? "2026-10-23" : undefined) });
    expect(e.deltaKnownCents).toBe(6_900 + 1_999);
    expect(e.lines.map((l) => [l.productSlug, l.deltaCents, l.basisText])).toEqual([
      ["ehr", 6_900, "per clinician"],
      ["scribe", 1_999, "per clinician"],
    ]);
    expect(e.lines[0].priceCheckedOn).toBe("2026-10-23");
    expect(e.unchanged).toEqual(["CLAIMS"]);
    expect(e.summary).toBe(
      "Software rises by $89 a month because 2 tools are priced per clinician and the model now has 4 clinicians instead of 3. CLAIMS is not priced by headcount and did not change."
    );
  });

  it("switching tools: added and removed with their prices; unknown prices are never treated as $0", () => {
    const before = summary([line("a", 4_900, "per-provider-month")]);
    const after = summary([line("b", null, "custom-quote", { requiresQuote: true }), line("c", 1_000, "flat-monthly")]);
    const e = explainCostChange(before, after);
    expect(e.lines.find((l) => l.productSlug === "a")).toMatchObject({ kind: "removed", deltaCents: -4_900 });
    expect(e.lines.find((l) => l.productSlug === "b")).toMatchObject({ kind: "added", deltaCents: null, basisText: "by quote" });
    expect(e.summary).toBe("Software falls by $39 a month. The change adds B, C and drops A. B has no published price, so its cost is not in the total.");
    expect(e.deltaKnownCents).toBe(1_000 - 4_900);
  });

  it("no change says so", () => {
    const s = summary([line("a", 100, "flat-monthly")]);
    expect(explainCostChange(s, s).summary).toBe("No change to software.");
  });

  it("basis words", () => {
    expect(basisText("percentage-collections")).toBe("a share of collections");
    expect(basisText("something-new")).toBe("something new");
  });
});
