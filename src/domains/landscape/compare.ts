/**
 * Each product's facts for a comparison, from its record (server only).
 *
 * The parts of the work come from the same metadata Practice Architect and
 * the atlas read (`deriveArchitectMetadata`), so a product does the same
 * work everywhere. Prices are the cost engine's at each headcount the
 * comparison offers, formatted the way the product's profile formats its
 * one-clinician range; nothing here multiplies a price. EPCS is always
 * "listed by the vendor, not verified".
 */

import type { ClinicianToolV4 } from "@/lib/schemas/clinician-tool-v4";
import { deriveArchitectMetadata } from "@/domains/architect/adapters/v4-product-adapter";
import { calculateProductCost } from "@/domains/architect/engines/cost-engine";
import { fingerprintForProviders } from "@/domains/architect/schemas/fingerprint";
import type { ProductArchitectureMetadata } from "@/domains/architect/schemas/product-metadata";
import { buildClinicianToolExperience } from "@/domains/tools/clinician-experience/model";
import { formatCents } from "@/domains/tools/clinician-experience/format";
import { getJob, jobSlugFor, toHubProduct } from "@/domains/tools/clinician-hub/model";
import { ATLAS_STAGES } from "./atlas";
import type { CompareFacts, NeedDef, PartStatus, PriceCell } from "./compare-core";
import { getCapability } from "@/domains/architect/schemas/lifecycle";

/** The comparison's headcount control runs from one clinician to this many. */
export const COMPARE_MAX_CLINICIANS = 10;

/** Every need with parts, as the comparison reads them, in the atlas's order. */
export function needDefs(): NeedDef[] {
  return ATLAS_STAGES.flatMap((stage) =>
    stage.areas
      .filter((a) => a.capabilities.length > 0)
      .map((a) => ({
        id: a.id,
        title: a.title,
        domain: stage.id,
        domainTitle: stage.title,
        parts: a.capabilities.map((id) => ({ id, name: (getCapability(id)?.name ?? id).replace(/ \/ /g, " and ") })),
      }))
  );
}

/** Each part of the work the record mentions, in the comparison's vocabulary. */
export function partStatuses(metadata: ProductArchitectureMetadata): Record<string, PartStatus> {
  const out: Record<string, PartStatus> = {};
  for (const c of metadata.capabilities) {
    if (c.capabilityId === "epcs") out[c.capabilityId] = "unverified";
    else if (c.requiresAddon || c.strength === "addon") out[c.capabilityId] = "add-on";
    else if (c.strength === "integration-only") out[c.capabilityId] = "integration";
    else if (c.strength === "partial") out[c.capabilityId] = "partly";
    else out[c.capabilityId] = "included";
  }
  return out;
}

/**
 * The cost engine's monthly figure for `clinicians`, formatted as the
 * profile formats its one-clinician range (`priceSummaryFor`): a range when
 * plans differ, the vendor's own words when the engine has no figure, "By
 * quote" from the headcount a vendor quotes at, never $0 for a missing price.
 */
export function priceCell(tool: ClinicianToolV4, metadata: ProductArchitectureMetadata, clinicians: number): PriceCell {
  const cost = calculateProductCost(tool.slug, metadata, fingerprintForProviders(clinicians));
  const record = tool.pricing;
  const quoteFrom = metadata.pricing?.quoteFromProviders;
  if (cost.requiresQuote && quoteFrom !== undefined && clinicians >= quoteFrom) return { text: "By quote", unit: null, quote: true, words: false };
  const top = cost.maxMonthlyCents ?? cost.minMonthlyCents;
  if (cost.minMonthlyCents !== null && top !== null && top > 0) {
    const lo = cost.minMonthlyCents;
    const text = lo === 0 ? `Free–${formatCents(top)}` : lo === top ? formatCents(lo) : `${formatCents(lo)}–${formatCents(top)}`;
    return { text, unit: "a month", quote: false, words: false };
  }
  if (cost.minMonthlyCents === 0) return { text: record?.starting_price_display ?? "Free", unit: null, quote: false, words: Boolean(record?.starting_price_display) };
  const words = cost.priceDisplayText ?? record?.starting_price_display;
  if (words) return { text: words, unit: null, quote: Boolean(record?.quote_required), words: true };
  return { text: record?.quote_required ? "By quote" : "Not published", unit: null, quote: Boolean(record?.quote_required), words: false };
}

export function compareFacts(tool: ClinicianToolV4): CompareFacts {
  const metadata = deriveArchitectMetadata(tool);
  const x = buildClinicianToolExperience(tool);
  const hub = toHubProduct(tool);
  const baa = x.compliance.find((c) => c.id === "baa");
  const job = jobSlugFor(tool);
  return {
    slug: tool.slug,
    name: tool.name,
    href: hub.href,
    kind: getJob(job)?.kind ?? "Practice software",
    parts: partStatuses(metadata),
    prices: Array.from({ length: COMPARE_MAX_CLINICIANS }, (_, i) => priceCell(tool, metadata, i + 1)),
    freePlan: x.pricing.freeTier,
    trialDays: x.pricing.trialDays,
    addOns: x.pricing.addOns.map((a) => ({ label: a.label, price: a.price })),
    baa: { state: baa?.state ?? "unknown", source: baa?.source ?? null },
    epcsClaimed: Boolean(x.epcs),
    suits: hub.fit[0] ? { label: hub.fit[0].label, note: hub.fit[0].note } : null,
    pricesChecked: x.pricing.lastVerified,
  };
}
