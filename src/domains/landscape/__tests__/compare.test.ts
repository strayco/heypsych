/**
 * Comparing, profiling and listing practice software on the real catalog:
 * the status vocabulary never collapses (unknown is never "no", partial is
 * never full, EPCS is never verified), prices are the cost engine's and
 * match the profile at one clinician, a quote threshold reads "By quote",
 * and the catalog's filters only describe what records hold.
 */
import fs from "fs";
import path from "path";
import { describe, expect, it } from "vitest";
import { ClinicianToolV4Z, type ClinicianToolV4 } from "@/lib/schemas/clinician-tool-v4";
import { deriveArchitectMetadata } from "@/domains/architect/adapters/v4-product-adapter";
import { priceSummaryFor } from "@/domains/tools/clinician-experience/model";
import { COMPARE_MAX_CLINICIANS, compareFacts, needDefs, partStatuses, priceCell } from "../compare";
import { cellDetail, compareNeeds, needCell, priceAt, STATUS_LABEL, type NeedDef } from "../compare-core";
import { profileCoverage } from "../profile";
import { catalogRow, catalogRows } from "../catalog";
import { CLINICIAN_JOBS, buildJobView } from "@/domains/tools/clinician-hub/model";

const ROOT = path.join(process.cwd(), "data/tools-v4/products");
const catalog: ClinicianToolV4[] = fs
  .readdirSync(ROOT)
  .flatMap((dir) => fs.readdirSync(path.join(ROOT, dir)).map((f) => path.join(ROOT, dir, f)))
  .filter((f) => f.endsWith(".json"))
  .map((file) => ClinicianToolV4Z.parse(JSON.parse(fs.readFileSync(file, "utf8"))));
const tool = (slug: string) => {
  const t = catalog.find((x) => x.slug === slug);
  if (!t) throw new Error(`${slug} is not in the catalogue`);
  return t;
};

const NEED: NeedDef = {
  id: "scheduling",
  title: "Scheduling",
  domain: "access",
  domainTitle: "Access and intake",
  parts: [
    { id: "scheduling", name: "Scheduling" },
    { id: "waitlist-management", name: "Waitlist management" },
  ],
};

describe("the status vocabulary", () => {
  it("has seven distinct words, and unknown is not a no", () => {
    expect(new Set(Object.values(STATUS_LABEL)).size).toBe(7);
    expect(STATUS_LABEL.unknown).not.toMatch(/^no\b/i);
  });

  it("calls a need included only when every part is", () => {
    expect(needCell(NEED, { scheduling: "included", "waitlist-management": "included" }).status).toBe("included");
    const partial = needCell(NEED, { scheduling: "included" });
    expect(partial.status).toBe("partly");
    expect(cellDetail(partial, NEED)).toContain("Not in our records: waitlist management");
    expect(needCell(NEED, {}).status).toBe("unknown");
    expect(needCell(NEED, { scheduling: "add-on" }).status).toBe("add-on");
    expect(needCell(NEED, { scheduling: "integration" }).status).toBe("integration");
    expect(needCell(NEED, { scheduling: "plans" }).status).toBe("plans");
  });

  it("never marks EPCS as included, and says it is not verified", () => {
    for (const t of catalog) {
      const parts = partStatuses(deriveArchitectMetadata(t));
      if (parts.epcs) expect(parts.epcs, t.slug).toBe("unverified");
    }
    const prescribing = needDefs().find((n) => n.id === "prescribing")!;
    const cell = needCell(prescribing, { "prescribing-erx": "included", epcs: "unverified" });
    expect(cell.status).toBe("partly");
    expect(cellDetail(cell, prescribing).join(" ")).toMatch(/EPCS listed by the vendor, not verified/);
  });
});

describe("a comparison", () => {
  it("leads with the needs where records differ, the visitor's need first, and names work none lists", () => {
    const facts = ["intakeq-practiceq", "simplepractice"].map((s) => compareFacts(tool(s)));
    const c = compareNeeds(needDefs(), facts, "ai-notes");
    expect(c.differs[0]?.need.id).toBe("ai-notes");
    for (const row of c.same) expect(row.cells.every((x) => JSON.stringify(x) === JSON.stringify(row.cells[0]))).toBe(true);
    for (const n of c.noneLists) for (const f of facts) expect(needCell(n, f.parts).status).toBe("unknown");
    expect(c.switching?.from).toBe("IntakeQ / PracticeQ");
  });

  it("prices every product with the engine, matching its profile at one clinician", () => {
    for (const t of catalog) {
      const m = deriveArchitectMetadata(t);
      const cell = priceCell(t, m, 1);
      const profile = priceSummaryFor(t, m);
      expect(cell.text, t.slug).toBe(profile.headline);
      expect(cell.text, t.slug).not.toMatch(/^\$0(\D|$)/);
    }
  });

  it("stops at a vendor's quote headcount (SimplePractice quotes from 6)", () => {
    const f = compareFacts(tool("simplepractice"));
    expect(f.prices.length).toBe(COMPARE_MAX_CLINICIANS);
    expect(priceAt(f, 5).quote).toBe(false);
    expect(priceAt(f, 6)).toEqual({ text: "By quote", unit: null, quote: true, words: false });
  });
});

describe("a profile's coverage", () => {
  it("lists only needs the record mentions as covered, and keeps the rest as not listed", () => {
    for (const t of catalog) {
      const c = profileCoverage(t);
      const all = c.domains.flatMap((d) => d.needs);
      for (const n of c.covered) expect(["included", "partly"]).toContain(n.status);
      for (const n of c.notListed) expect(n.status).toBe("unknown");
      expect(c.covered.length + c.extra.length + c.notListed.length).toBeLessThanOrEqual(all.length);
    }
  });
});

describe("the catalog list", () => {
  it("prices each row as its profile does and never as $0 when unknown", () => {
    for (const t of catalog) {
      const row = catalogRow(t);
      const p = priceSummaryFor(t);
      expect(row.price, t.slug).toBe(p.unit ? `${p.headline} ${p.unit}` : p.headline);
      if (row.priceModels.includes("quote")) expect(row.priceModels).not.toContain("published");
    }
  });

  it("files insurance networks under billing and credentialing, malpractice under compliance", () => {
    const networks = catalog.filter((t) => t.primary_category === "provider-network-virtual-care");
    expect(networks.length).toBeGreaterThan(0);
    for (const t of networks) expect(catalogRow(t).needs).toEqual(expect.arrayContaining(["insurance", "credentialing"]));
    const malpractice = catalog.filter((t) => t.primary_category === "malpractice-insurance");
    for (const t of malpractice) expect(catalogRow(t).needs).toContain("compliance");
  });

  it("orders each kind by the hub's reading order (editorial positioning, then A–Z)", () => {
    const rows = catalogRows(catalog);
    for (const job of CLINICIAN_JOBS) {
      const expected = buildJobView(job, catalog).products.map((p) => p.slug);
      expect(rows.filter((r) => r.job === job.slug).map((r) => r.slug), job.slug).toEqual(expected);
    }
  });
});
