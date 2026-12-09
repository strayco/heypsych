/**
 * The Practice Architect catalog, server side.
 *
 * One definition of "the products Architect offers", used by the products
 * API (what the browser sees) and by the Launch Blueprint (what a purchased
 * report is generated from), so the two can never disagree. Live overlays
 * published in Admin are applied inside ClinicianToolService.
 */

import { ClinicianToolService } from "@/lib/tools/clinician-tool-service";
import { ARCHITECT_EXCLUDED_SLUGS } from "@/lib/tools/practice-grade-catalog";
import type { ProductArchitectureMetadata } from "../schemas";
import { ArchitectProductService, type ArchitectProductDisplay } from "./architect-product-service";

/** Categories handled elsewhere on the site, not bought as practice software. */
export const ARCHITECT_EXCLUDED_CATEGORIES: ReadonlySet<string> = new Set([
  "provider-network-virtual-care", // Platforms like Alma, Headway, Grow Therapy
  "malpractice-insurance", // Cover is arranged with an insurer (the external insurance_frame object)
  "credentialing-workforce", // Continuing education, not practice software
]);

/** Patient-facing platforms that clinicians work for rather than buy. */
export const ARCHITECT_PLATFORM_SLUGS: ReadonlySet<string> = new Set([
  "talkspace-psychiatry",
  "cerebral",
  "brightside-health",
  "teladoc-health",
  "mdlive",
  "doctor-on-demand",
  "plushcare",
  "k-health",
  "amazon-one-medical",
  "circle-medical",
  "galileo",
  "carbon-health-virtual-care",
  "sesame",
  "healthtap",
  "amwell",
  "telemynd",
  "foresight-mental-health",
  "included-health-virtual-care",
]);

export function isOfferedInArchitect(slug: string, display: ArchitectProductDisplay): boolean {
  return (
    !ARCHITECT_EXCLUDED_CATEGORIES.has(display.category) &&
    !ARCHITECT_PLATFORM_SLUGS.has(slug) &&
    !ARCHITECT_EXCLUDED_SLUGS.has(slug)
  );
}

export interface ArchitectCatalog {
  metadataMap: Map<string, ProductArchitectureMetadata>;
  displayMap: Map<string, ArchitectProductDisplay>;
  /** Live catalog version the maps were built from. */
  version: string;
}

export async function loadArchitectCatalog(): Promise<ArchitectCatalog> {
  const { metadataMap, displayMap } = await ArchitectProductService.loadProducts();
  const metadata = new Map<string, ProductArchitectureMetadata>();
  const display = new Map<string, ArchitectProductDisplay>();
  for (const [slug, m] of metadataMap) {
    const d = displayMap.get(slug);
    if (!d || !isOfferedInArchitect(slug, d)) continue;
    metadata.set(slug, m);
    display.set(slug, d);
  }
  return {
    metadataMap: metadata,
    displayMap: display,
    version: ClinicianToolService.getLiveStatus().version ?? "0",
  };
}
