/**
 * All practice software as one list: each product with the facts a buyer
 * filters on, from its record. The needs it serves are the atlas's (what
 * its record lists, plus the routes the atlas names: insurance networks for
 * billing and credentialing, malpractice cover, continuing education); its
 * price is the cost engine's one-clinician range, formatted as its profile
 * formats it; who it suits is our reviewers' positioning. Pure.
 */

import type { ClinicianToolV4, PositioningSegment } from "@/lib/schemas/clinician-tool-v4";
import { priceSummaryFor } from "@/domains/tools/clinician-experience/model";
import { CLINICIAN_JOBS, PRACTICE_LABELS, buildJobView, jobSlugFor, toHubProduct, type BaaState } from "@/domains/tools/clinician-hub/model";
import { ATLAS_STAGES } from "./atlas";
import { profileCoverage } from "./profile";

export type PriceModel = "free" | "published" | "quote";

export interface CatalogRow {
  slug: string;
  name: string;
  href: string;
  /** Catalog job (taxonomy category) and what the software is called. */
  job: string;
  kind: string;
  /** Our reviewers' first note, else the record's first sentence. */
  line: string | null;
  /** The engine's one-clinician range with its unit, the vendor's words, "By quote" or "Not published". */
  price: string;
  /** Which price filters it meets: a free plan, a published monthly price, a quote. */
  priceModels: PriceModel[];
  baa: BaaState;
  /** Atlas needs it serves. */
  needs: string[];
  /** Kinds of practice our reviewers positioned it for, with their note. */
  practices: { id: PositioningSegment; label: string; note: string }[];
}

/** Needs a catalog job serves as a route rather than a capability (networks, insurers, education). */
const ROUTE_NEEDS: Map<string, string[]> = (() => {
  const m = new Map<string, string[]>();
  for (const s of ATLAS_STAGES) for (const a of s.areas) for (const r of a.routes ?? []) m.set(r, [...(m.get(r) ?? []), a.id]);
  return m;
})();

export function catalogRow(tool: ClinicianToolV4): CatalogRow {
  const job = jobSlugFor(tool);
  const hub = toHubProduct(tool);
  const summary = priceSummaryFor(tool);
  const coverage = profileCoverage(tool);
  const needs = [...new Set([...coverage.covered, ...coverage.extra].map((n) => n.id).concat(ROUTE_NEEDS.get(job) ?? []))];
  const freePlan = Boolean(tool.pricing?.free_tier) || summary.range.minCents === 0;
  const priceModels: PriceModel[] = [];
  if (freePlan) priceModels.push("free");
  if (summary.unit) priceModels.push("published");
  if (!summary.unit && (summary.headline === "By quote" || tool.pricing?.quote_required)) priceModels.push("quote");
  return {
    slug: tool.slug,
    name: tool.name,
    href: hub.href,
    job,
    kind: CLINICIAN_JOBS.find((j) => j.slug === job)?.kind ?? "Practice software",
    line: hub.summary,
    price: summary.unit ? `${summary.headline} ${summary.unit}` : summary.headline,
    priceModels,
    baa: hub.baa,
    needs,
    practices: hub.fit.map((f) => ({ id: f.id, label: PRACTICE_LABELS[f.id], note: f.note })),
  };
}

/**
 * Every product filed under a job the catalog shows, in the catalog's order
 * of jobs and, within a job, the hub's reading order: products our reviewers
 * positioned for more kinds of practice first, niche products last, then
 * A–Z (`buildJobView`). Editorial positioning only; never a commercial field.
 */
export function catalogRows(tools: ClinicianToolV4[]): CatalogRow[] {
  const order = new Map(CLINICIAN_JOBS.map((j, i) => [j.slug, i]));
  const position = new Map<string, number>();
  for (const job of CLINICIAN_JOBS) buildJobView(job, tools).products.forEach((p, i) => position.set(p.slug, i));
  return tools
    .filter((t) => order.has(jobSlugFor(t)))
    .map(catalogRow)
    .sort((a, b) => order.get(a.job)! - order.get(b.job)! || (position.get(a.slug) ?? 0) - (position.get(b.slug) ?? 0) || a.name.localeCompare(b.name));
}
