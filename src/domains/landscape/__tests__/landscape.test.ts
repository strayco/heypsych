/**
 * The landscape on the real catalog: every product Architect offers is
 * placed by the work it does, platforms are counted by footprint, an
 * unknown price is never shown as zero, and the relevance engine decides
 * what applies to a practice.
 */
import { describe, expect, it } from "vitest";
import { loadArchitectCatalog } from "@/domains/architect/services/architect-catalog";
import { getCapability } from "@/domains/architect/schemas/lifecycle";
import { LANDSCAPE_DOMAINS, buildLandscape, relevanceFor } from "../landscape";

async function landscape() {
  const { metadataMap, displayMap } = await loadArchitectCatalog();
  return { metadataMap, l: buildLandscape(metadataMap, displayMap) };
}

describe("the landscape of the work", () => {
  it("every capability belongs to exactly one domain and exists in the registry", () => {
    const all = LANDSCAPE_DOMAINS.flatMap((d) => d.capabilities);
    expect(new Set(all).size).toBe(all.length);
    for (const id of all) expect(getCapability(id), id).toBeTruthy();
  });

  it("places every product Architect offers, and a product appears in an area only for work its metadata claims", async () => {
    const { metadataMap, l } = await landscape();
    expect(l.counts.products).toBe(metadataMap.size);
    for (const d of l.domains) {
      for (const a of d.areas) {
        for (const slug of [...a.specialists, ...a.platforms, ...a.partly]) {
          const claims = metadataMap.get(slug)?.capabilities.some((c) => c.capabilityId === a.capabilityId);
          expect(claims, `${slug} in ${a.capabilityId}`).toBe(true);
        }
        // A product sits in one list per area.
        const listed = [...a.specialists, ...a.platforms, ...a.partly];
        expect(new Set(listed).size).toBe(listed.length);
      }
    }
  });

  it("a platform does the work fully in at least three of the four client-facing domains", async () => {
    const { l } = await landscape();
    expect(l.platforms.length).toBeGreaterThan(0);
    for (const slug of l.platforms) {
      const p = l.products[slug];
      expect(p.isPlatform).toBe(true);
      expect(p.domains.filter((d) => ["start", "touch", "care", "paid"].includes(d)).length, slug).toBeGreaterThanOrEqual(3);
    }
  });

  it("an unknown or quoted price is null, never zero", async () => {
    const { l } = await landscape();
    for (const p of Object.values(l.products)) {
      if (p.priceNote !== "published") expect(p.monthlyCents, p.slug).toBeNull();
      if (p.monthlyCents === 0) expect(p.priceNote).toBe("published");
    }
  });

  it("insurance billing work applies only to a practice that takes insurance", () => {
    const base = { roles: ["therapist" as const], stage: "new" as const, size: "solo" as const, providerCount: 1, states: [], delivery: "hybrid" as const, services: ["psychotherapy" as const] };
    expect(relevanceFor("claims-submission", { ...base, payment: "cash" })).not.toBe("needed");
    expect(relevanceFor("claims-submission", { ...base, payment: "insurance" })).toBe("needed");
  });
});
