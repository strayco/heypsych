/**
 * What /practice shows for each need, worked out on the server from the
 * atlas: the approaches (included in a practice platform, or a specialist
 * product), the products for each in the atlas's stated order, the
 * published price range from the cost engine (lowest published plan, one
 * clinician), what to check first, and where to go next (an on-request
 * comparison, Practice Architect, the catalog filtered to the need).
 *
 * Pure. Prices are the landscape's engine figures, only formatted here;
 * an unknown price is counted as "by quote" or "not published", never $0.
 */

import { EPCS_UNVERIFIED_HEADLINE } from "@/domains/architect/engines/eligibility-engine";
import { formatCents } from "@/domains/tools/clinician-experience/format";
import type { Atlas, AtlasArea, AreaIcon, StageIcon, StageId } from "./atlas";
import { chooseToolHref } from "./atlas";

export interface ProductLink {
  slug: string;
  name: string;
  href: string;
}

export interface NeedRoute {
  id: string;
  name: string;
  description: string;
  href: string;
  products: ProductLink[];
}

export interface NeedView {
  id: string;
  domain: StageId;
  title: string;
  summary: string;
  accomplishes: string;
  icon: AreaIcon;
  lead: boolean;
  /** The parts of the work, as words. */
  parts: string[];
  /** Platforms that include it, in the atlas's order (fit to the need, then A–Z). */
  platforms: ProductLink[];
  platformsPrice: string | null;
  /** Products whose job this is, same order. */
  specialists: ProductLink[];
  specialistsPrice: string | null;
  /** In part, or as a paid add-on, A–Z. */
  partly: ProductLink[];
  routes: NeedRoute[];
  /** What to check before choosing: only what the records and the rules support. */
  checks: string[];
  /** Practice Architect, choosing a tool for this need; null when Architect has no tool choice for it. */
  planHref: string | null;
  /** The products "Compare these" opens with (two to four), and the link; null when fewer than two. */
  compare: ProductLink[];
  compareHref: string | null;
  /** All practice software, filtered to this need. */
  catalogHref: string;
}

export interface DomainView {
  id: StageId;
  title: string;
  summary: string;
  icon: StageIcon;
  /** Lead needs first, then the rest, each in the atlas's order. */
  needs: NeedView[];
}

export interface AtlasPageModel {
  domains: DomainView[];
  /** Selected when no link names a need. */
  defaultNeed: string;
  /**
   * What a hash on /practice opens: each need's id, and each of its
   * capabilities (search links to /practice#ai-documentation-scribe).
   */
  hashes: Record<string, string>;
}

export const DEFAULT_NEED = "records";

/** How many products a "Compare these" link starts with. */
const COMPARE_MAX = 4;

/**
 * A group's published monthly range, one clinician, lowest published plans:
 * "$20–$79 a month", "Free–$79 a month", "$30 a month", "Free". Products
 * without a published figure are named after it ("some by quote"), never as $0.
 */
export function rangeText(slugs: string[], products: Atlas["products"]): string | null {
  if (slugs.length === 0) return null;
  const known = slugs.map((s) => products[s]?.monthlyCents).filter((c): c is number => c !== null && c !== undefined);
  const quoted = slugs.filter((s) => products[s] && products[s].monthlyCents === null && products[s].priceNote === "quote").length;
  const unpublished = slugs.length - known.length - quoted;
  // Unknown prices are named, never counted as $0; how many is not the point.
  const tail = [quoted ? "some by quote" : null, unpublished ? "some not published" : null].filter(Boolean).join(", ");
  if (known.length === 0) {
    if (quoted && !unpublished) return "By quote";
    if (unpublished && !quoted) return "Prices not published";
    return "By quote or not published";
  }
  const lo = Math.min(...known);
  const hi = Math.max(...known);
  const money = (c: number) => (c === 0 ? "Free" : formatCents(c));
  const range = lo === hi ? (lo === 0 ? "Free" : `${formatCents(lo)} a month`) : `${money(lo)}–${formatCents(hi)} a month`;
  return tail ? `${range}; ${tail}` : range;
}

function link(products: Atlas["products"], slug: string): ProductLink {
  const p = products[slug];
  return { slug, name: p.name, href: p.href };
}

/** The handful "Compare these" starts with: up to two of each approach, filled from the other when one is short. */
function compareSet(area: AtlasArea): string[] {
  const p = area.platforms;
  const s = area.specialists;
  const take = Math.min(2, s.length);
  const fromPlatforms = Math.min(p.length, COMPARE_MAX - take);
  const fromSpecialists = Math.min(s.length, COMPARE_MAX - fromPlatforms);
  return [...p.slice(0, fromPlatforms), ...s.slice(0, fromSpecialists)];
}

function checksFor(area: AtlasArea): string[] {
  const checks = [...(area.requirements ?? [])];
  if (area.capabilities.includes("epcs")) checks.push(`${EPCS_UNVERIFIED_HEADLINE}: every EPCS claim in HeyPsych’s records is the vendor’s own, so confirm the edition and plan that include it.`);
  if (area.partly.length > 0) checks.push("Some products offer this only in part or as a paid add-on, so check which plan includes it.");
  return checks;
}

export function buildAtlasPage(atlas: Atlas): AtlasPageModel {
  const { products } = atlas;
  const domains: DomainView[] = atlas.stages.map((stage) => {
    const needs = stage.areas.map((area): NeedView => {
      const compare = compareSet(area);
      return {
        id: area.id,
        domain: stage.id,
        title: area.title,
        summary: area.summary,
        accomplishes: area.accomplishes,
        icon: area.icon,
        lead: Boolean(area.lead),
        parts: area.parts.map((p) => p.name.replace(/ \/ /g, " and ")),
        platforms: area.platforms.map((s) => link(products, s)),
        platformsPrice: rangeText(area.platforms, products),
        specialists: area.specialists.map((s) => link(products, s)),
        specialistsPrice: rangeText(area.specialists, products),
        partly: area.partly.map((s) => link(products, s)),
        routes: area.routesResolved.map((r) => ({ id: r.id, name: r.name, description: r.description, href: r.href, products: r.products })),
        checks: checksFor(area),
        planHref: chooseToolHref(area),
        compare: compare.map((s) => link(products, s)),
        compareHref: compare.length >= 2 ? `/tools/compare?tools=${compare.join(",")}&need=${area.id}` : null,
        catalogHref: `/tools/for-clinicians?need=${area.id}`,
      };
    });
    return {
      id: stage.id,
      title: stage.title,
      summary: stage.summary,
      icon: stage.icon,
      needs: [...needs.filter((n) => n.lead), ...needs.filter((n) => !n.lead)],
    };
  });
  const hashes: Record<string, string> = {};
  for (const stage of atlas.stages) {
    for (const area of stage.areas) {
      hashes[area.id] = area.id;
      for (const c of area.capabilities) hashes[c] = area.id;
    }
  }
  return { domains, defaultNeed: DEFAULT_NEED, hashes };
}
