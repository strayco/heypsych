/**
 * The atlas on the real catalog: every capability belongs to one need, each
 * domain leads with two or three needs that something in the catalog does,
 * products are ordered by a stated criterion (never a commercial field),
 * prices are the engine's and an unknown one is never $0, every link into
 * /practice opens a need, and Practice Architect's choose-a-tool contract
 * is kept.
 */
import { describe, expect, it } from "vitest";
import { loadArchitectCatalog } from "@/domains/architect/services/architect-catalog";
import { ClinicianToolService } from "@/lib/tools/clinician-tool-service";
import { getCapability } from "@/domains/architect/schemas/lifecycle";
import { SYNONYMS } from "@/lib/search/synonyms";
import { LANDSCAPE_DOMAINS, buildLandscape } from "../landscape";
import { ATLAS_STAGES, allAreas, areaForHash, buildAtlas, chooseToolHref } from "../atlas";
import { buildAtlasPage, rangeText } from "../atlas-view";

async function build() {
  const [{ metadataMap, displayMap }, tools] = await Promise.all([loadArchitectCatalog(), ClinicianToolService.loadClinicianTools()]);
  const landscape = buildLandscape(metadataMap, displayMap, tools.map((t) => ({ slug: t.slug, name: t.name, category: t.primary_category })));
  const atlas = buildAtlas(landscape);
  return { landscape, atlas, page: buildAtlasPage(atlas) };
}

describe("the atlas of needs", () => {
  it("every capability of the landscape belongs to exactly one need, and exists in the registry", () => {
    const placed = ATLAS_STAGES.flatMap((s) => s.areas.flatMap((a) => a.capabilities));
    expect(new Set(placed).size).toBe(placed.length);
    const landscape = LANDSCAPE_DOMAINS.flatMap((d) => d.capabilities);
    expect([...placed].sort()).toEqual([...landscape].sort());
    for (const id of placed) expect(getCapability(id), id).toBeTruthy();
  });

  it("each domain leads with two or three needs, each one line, and every lead need has products in the catalog", async () => {
    const { atlas } = await build();
    for (const stage of atlas.stages) {
      const lead = stage.areas.filter((a) => a.lead);
      expect(lead.length, stage.id).toBeGreaterThanOrEqual(2);
      expect(lead.length, stage.id).toBeLessThanOrEqual(3);
      for (const a of lead) expect(a.platforms.length + a.specialists.length, a.id).toBeGreaterThan(0);
    }
    for (const a of allAreas(atlas)) {
      expect(a.summary.length, a.id).toBeLessThanOrEqual(72);
      expect(a.summary).toMatch(/\.$/);
      expect(a.summary).not.toMatch(/…|\.\.\./);
      expect(a.accomplishes.length, a.id).toBeGreaterThan(30);
    }
  });

  it("orders products by how much of the need each record covers, then A–Z", async () => {
    const { atlas, landscape } = await build();
    for (const a of allAreas(atlas)) {
      for (const list of [a.platforms, a.specialists]) {
        for (let i = 1; i < list.length; i++) {
          const [prev, next] = [list[i - 1], list[i]];
          const byFit = (a.partsDone[prev] ?? 0) - (a.partsDone[next] ?? 0);
          expect(byFit, `${a.id}: ${prev} before ${next}`).toBeGreaterThanOrEqual(0);
          if (byFit === 0) expect(landscape.products[prev].name.localeCompare(landscape.products[next].name), `${a.id}: ${prev} before ${next}`).toBeLessThanOrEqual(0);
        }
      }
      // A product is in one approach per need.
      const listed = [...a.platforms, ...a.specialists, ...a.partly];
      expect(new Set(listed).size, a.id).toBe(listed.length);
    }
  });
});

describe("what /practice shows for a need", () => {
  it("states published ranges from the engine and never prices an unknown as $0", async () => {
    const { page } = await build();
    for (const need of page.domains.flatMap((d) => d.needs)) {
      for (const text of [need.platformsPrice, need.specialistsPrice]) {
        if (text === null) continue;
        expect(text, need.id).not.toMatch(/\$0(?![.,\d])/);
      }
    }
  });

  it("a range counts quoted and unpublished prices instead of hiding them", async () => {
    const { landscape } = await build();
    const quoted = Object.values(landscape.products).filter((p) => p.priceNote === "quote").map((p) => p.slug);
    const priced = Object.values(landscape.products).filter((p) => p.monthlyCents !== null && p.monthlyCents > 0).map((p) => p.slug);
    expect(quoted.length).toBeGreaterThan(0);
    expect(rangeText([priced[0], quoted[0]], landscape.products)).toMatch(/1 by quote$/);
    expect(rangeText([quoted[0]], landscape.products)).toBe("By quote");
  });

  it("compares two to four products, and keeps Practice Architect's choose-a-tool links", async () => {
    const { page } = await build();
    const needs = page.domains.flatMap((d) => d.needs);
    for (const n of needs) {
      if (n.compareHref) {
        expect(n.compare.length, n.id).toBeGreaterThanOrEqual(2);
        expect(n.compare.length, n.id).toBeLessThanOrEqual(4);
        expect(n.compareHref).toBe(`/tools/compare?tools=${n.compare.map((p) => p.slug).join(",")}&need=${n.id}`);
      }
    }
    expect(needs.find((n) => n.id === "prescribing")?.planHref).toBe("/architect?plan=choose-tool&job=prescribing_station&services=meds");
    expect(needs.find((n) => n.id === "insurance")?.planHref).toBe("/architect?plan=choose-tool&job=billing_ledger&payment=both");
    expect(needs.find((n) => n.id === "records")?.planHref).toBe("/architect?plan=choose-tool&job=clinical_computer");
    expect(chooseToolHref({ id: "coordination" })).toBeNull();
  });

  it("names every need's domain and puts its lead needs first", async () => {
    const { page } = await build();
    for (const d of page.domains) {
      const firstMore = d.needs.findIndex((n) => !n.lead);
      if (firstMore >= 0) expect(d.needs.slice(firstMore).every((n) => !n.lead), d.id).toBe(true);
      for (const n of d.needs) expect(n.domain).toBe(d.id);
    }
    expect(page.defaultNeed).toBe("records");
  });
});

describe("links into /practice", () => {
  it("every need id and capability id opens its need", async () => {
    const { page } = await build();
    for (const s of ATLAS_STAGES) {
      for (const a of s.areas) {
        expect(page.hashes[a.id]).toBe(a.id);
        expect(areaForHash(`#${a.id}`)).toBe(a.id);
        for (const c of a.capabilities) expect(page.hashes[c], c).toBe(a.id);
      }
    }
  });

  it("the search catalog's /practice links all land on a need", async () => {
    const { page } = await build();
    const anchors = Object.values(SYNONYMS)
      .flat()
      .filter((h) => h.startsWith("/practice#"))
      .map((h) => h.slice("/practice#".length));
    expect(anchors.length).toBeGreaterThan(0);
    for (const a of anchors) expect(page.hashes[a], a).toBeTruthy();
    // The search catalog links every landscape capability.
    for (const c of LANDSCAPE_DOMAINS.flatMap((d) => d.capabilities)) expect(page.hashes[c], c).toBeTruthy();
  });

  it("the area ids other pages link to are kept", async () => {
    const { page } = await build();
    // PlanStudio, CoverageMap and the catalog's job pages link these.
    for (const id of ["being-found", "scheduling", "records", "ai-notes", "insurance", "credentialing", "telehealth", "measurement", "compliance", "licensure"]) {
      expect(page.hashes[id], id).toBe(id);
    }
  });
});
