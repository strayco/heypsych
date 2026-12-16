/**
 * Where one product sits in the work of a practice, read from the same atlas
 * /explore draws: for each area of the work, whether the catalog's
 * capability strengths say the product does it fully, in part (a limited
 * version or a paid add-on), or not at all as far as its record goes.
 * Server only; nothing is scored or inferred.
 */

import { loadArchitectCatalog } from "@/domains/architect/services/architect-catalog";
import { buildLandscape } from "@/domains/landscape/landscape";
import { buildAtlas, type StageId } from "@/domains/landscape/atlas";
import { ClinicianToolService } from "@/lib/tools/clinician-tool-service";

export type CoverageLevel = "full" | "part" | "none";

export interface ProductCoverage {
  stages: { id: StageId; title: string; areas: { id: string; title: string; level: CoverageLevel }[] }[];
  /** Runs most of a practice (does some work fully in three or more parts). */
  isPlatform: boolean;
  full: number;
  part: number;
}

export async function coverageFor(slug: string): Promise<ProductCoverage | null> {
  try {
    const [{ metadataMap, displayMap }, tools] = await Promise.all([loadArchitectCatalog(), ClinicianToolService.loadClinicianTools()]);
    const landscape = buildLandscape(
      metadataMap,
      displayMap,
      tools.map((t) => ({ slug: t.slug, name: t.name, category: t.primary_category }))
    );
    const product = landscape.products[slug];
    if (!product) return null;
    const atlas = buildAtlas(landscape);
    const stages = atlas.stages.map((s) => ({
      id: s.id,
      title: s.title,
      areas: s.areas
        // Areas met only by routes (licensure) are not software work.
        .filter((a) => a.parts.length > 0)
        .map((a) => ({
          id: a.id,
          title: a.title,
          level: (a.specialists.includes(slug) || a.platforms.includes(slug) ? "full" : a.partly.includes(slug) ? "part" : "none") as CoverageLevel,
        })),
    }));
    const all = stages.flatMap((s) => s.areas);
    const full = all.filter((a) => a.level === "full").length;
    const part = all.filter((a) => a.level === "part").length;
    if (full + part === 0) return null;
    return { stages, isPlatform: product.isPlatform, full, part };
  } catch (error) {
    console.error("[coverageFor] could not read the atlas:", slug, error);
    return null;
  }
}
