/**
 * What /practice's panel says for each workflow, on the real catalog: what a
 * practice may already have is said in words (never a count), platforms are
 * named only where few list the work (otherwise every workflow would repeat
 * the same platforms), a product that does the work in part is named beside
 * the claim it qualifies, prices are the engine's in words and an unknown is
 * never $0, categories are real catalog kinds, and security is a property of
 * every tool rather than a product list.
 */
import { describe, expect, it } from "vitest";
import { loadArchitectCatalog } from "@/domains/architect/services/architect-catalog";
import { ClinicianToolService } from "@/lib/tools/clinician-tool-service";
import { getJob } from "@/domains/tools/clinician-hub/model";
import { buildLandscape } from "../landscape";
import { buildAtlas } from "../atlas";
import { buildAtlasPage, priceWords, reachOf } from "../atlas-view";

async function build() {
  const [{ metadataMap, displayMap }, tools] = await Promise.all([loadArchitectCatalog(), ClinicianToolService.loadClinicianTools()]);
  const landscape = buildLandscape(metadataMap, displayMap, tools.map((t) => ({ slug: t.slug, name: t.name, category: t.primary_category })));
  const atlas = buildAtlas(landscape);
  return { landscape, atlas, needs: buildAtlasPage(atlas).domains.flatMap((d) => d.needs) };
}

describe("reach and what a practice may already have", () => {
  it("turns the share of platforms into a word", () => {
    expect(reachOf(0, 16)).toBe("none");
    expect(reachOf(1, 16)).toBe("few");
    expect(reachOf(4, 16)).toBe("some");
    expect(reachOf(8, 16)).toBe("most");
    expect(reachOf(13, 16)).toBe("almost-all");
    expect(reachOf(3, 0)).toBe("none");
  });

  it("says it in words: no counts, and only what the catalog's records support", async () => {
    const { needs } = await build();
    for (const n of needs) {
      expect(n.already.title, n.id).not.toMatch(/\d/);
      expect(n.already.text, n.id).not.toMatch(/\d/);
      // Unknown is never no: the catalog's records, not the world, are what is described.
      if (!n.baseline && n.reach !== "none") expect(n.already.text, n.id).toMatch(/HeyPsych’s catalog/);
    }
  });

  it("names platforms only where few list the work, and never repeats them as a crowd", async () => {
    const { needs } = await build();
    for (const n of needs) {
      if (n.reach === "most" || n.reach === "almost-all" || n.baseline) expect(n.platformsNamed, n.id).toEqual([]);
      if (n.reach === "some" || n.reach === "few") expect(n.platformsNamed.map((p) => p.slug), n.id).toEqual(n.platforms.map((p) => p.slug));
    }
    // Most workflows that practice platforms do name none of them.
    expect(needs.filter((n) => n.platforms.length > 0 && n.platformsNamed.length === 0).length).toBeGreaterThan(needs.filter((n) => n.platformsNamed.length > 0).length);
  });

  it("names the products that do it only in part beside the platform claim or the specialists, once", async () => {
    const { needs } = await build();
    for (const n of needs) {
      if (n.baseline) continue;
      const split = [...n.platformsPartly, ...n.othersPartly].map((p) => p.slug).sort();
      expect(split, n.id).toEqual(n.partly.map((p) => p.slug).sort());
      // The generic warning is gone: the products are named instead.
      expect(n.checks.join(" "), n.id).not.toMatch(/only in part or as a paid add-on/);
    }
  });
});

describe("prices, categories and actions", () => {
  it("prices every product from the engine in words, never $0", async () => {
    const { needs, landscape } = await build();
    for (const n of needs) {
      for (const p of [...n.platforms, ...n.specialists, ...n.partly, ...n.routes.flatMap((r) => r.products)]) {
        expect(p.price, `${n.id} ${p.slug}`).toMatch(/^(\$[\d,.]+ a month|Free|By quote|Not published)$/);
        expect(p.price, `${n.id} ${p.slug}`).not.toMatch(/^\$0(?![.,\d])/);
      }
    }
    const quoted = Object.values(landscape.products).find((p) => p.priceNote === "quote");
    if (quoted) expect(priceWords(quoted)).toBe("By quote");
    expect(priceWords(undefined)).toBe("Not published");
  });

  it("names at most three catalog kinds, each a real category page", async () => {
    const { needs } = await build();
    for (const n of needs) {
      expect(n.categories.length, n.id).toBeLessThanOrEqual(3);
      for (const c of n.categories) {
        expect(getJob(c.slug), `${n.id} ${c.slug}`).toBeTruthy();
        expect(c.href).toBe(`/tools/for-clinicians/${c.slug}`);
      }
    }
    // Records and notes lives with practice platforms and AI note-taking, not with billing.
    expect(needs.find((n) => n.id === "records")?.categories.map((c) => c.slug)).toEqual(["ehr-practice-management", "ai-scribe-documentation"]);
  });

  it("treats security as a property of every tool: no product list, comparison or category", async () => {
    const { needs } = await build();
    const security = needs.find((n) => n.id === "compliance")!;
    expect(security.baseline).toBe(true);
    expect(security.compareHref).toBeNull();
    expect(security.categories).toEqual([]);
    expect(security.platformsNamed).toEqual([]);
    expect(security.checks.join(" ")).toMatch(/business associate agreement/);
    expect(needs.filter((n) => n.baseline).map((n) => n.id)).toEqual(["compliance"]);
  });

  it("keeps See how it fits my practice on Practice Architect's choose-a-tool contract", async () => {
    const { needs } = await build();
    for (const n of needs) if (n.planHref) expect(n.planHref, n.id).toMatch(/^\/architect\?plan=choose-tool&job=[a-z_]+/);
  });
});
