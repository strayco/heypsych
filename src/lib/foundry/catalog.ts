/**
 * The catalog as the foundry sees it (server only): the same products
 * Practice Architect offers, with the source URLs research starts from.
 */

import { loadArchitectCatalog } from "@/domains/architect/services/architect-catalog";
import type { GapProduct } from "@/domains/intelligence/gaps";
import { ClinicianToolService } from "@/lib/tools/clinician-tool-service";

export async function loadGapProducts(): Promise<{ products: GapProduct[]; catalogVersion: string }> {
  const catalog = await loadArchitectCatalog();
  const tools = await ClinicianToolService.loadClinicianTools();
  const bySlug = new Map(tools.map((t) => [t.slug, t]));
  const products: GapProduct[] = [];
  for (const [slug, metadata] of catalog.metadataMap) {
    const tool = bySlug.get(slug);
    const display = catalog.displayMap.get(slug);
    products.push({
      slug,
      name: display?.name ?? slug,
      category: tool?.primary_category ?? display?.category ?? "unknown",
      metadata,
      pricingUrl: tool?.pricing_url ?? undefined,
      websiteUrl: tool?.website_url ?? display?.websiteUrl,
      priceVerifiedOn: tool?.pricing?.last_verified,
    });
  }
  products.sort((a, b) => a.slug.localeCompare(b.slug));
  return { products, catalogVersion: catalog.version };
}
