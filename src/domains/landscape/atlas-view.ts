/**
 * What /practice shows for each need, worked out on the server from the
 * atlas: what a practice may already have (how far practice platforms
 * reach into this work, in words), the specialist products and their
 * published prices from the cost engine (lowest published plan, one
 * clinician), the products that do it only in part (the limitation beside
 * the claim it qualifies), the other ways to get it done, what to check
 * first, the catalog categories it lives in, and where to go next (Practice
 * Architect, an on-request comparison, the catalog filtered to the need).
 *
 * Pure. Prices are the landscape's engine figures, only formatted here;
 * an unknown price is "by quote" or "not published", never $0. How many
 * products do something is never shown as a number: a platform that does
 * most of the work is described once, not named in every need.
 */

import { EPCS_UNVERIFIED_HEADLINE } from "@/domains/architect/engines/eligibility-engine";
import { formatCents } from "@/domains/tools/clinician-experience/format";
import { getJob } from "@/domains/tools/clinician-hub/model";
import type { Atlas, AtlasArea, AreaIcon, StageIcon, StageId } from "./atlas";
import { chooseToolHref } from "./atlas";

export interface ProductLink {
  slug: string;
  name: string;
  href: string;
  /** The cost engine's lowest published plan for one clinician: "$49 a month", "Free", "By quote", "Not published". */
  price: string;
}

export interface NeedRoute {
  id: string;
  name: string;
  description: string;
  href: string;
  products: ProductLink[];
}

/** How far the catalog's practice platforms reach into a need. Words, never a count. */
export type PlatformReach = "almost-all" | "most" | "some" | "few" | "none";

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
  /** How far practice platforms reach into this work. */
  reach: PlatformReach;
  /** What a practice may already have, from the reach: a short title and one sentence. */
  already: { title: string; text: string };
  /**
   * Platforms named on the page: only when a few list the work. When most
   * do, naming them would repeat the same platforms on every need.
   */
  platformsNamed: ProductLink[];
  /** Platforms that do it only in part or as a paid add-on: the limitation beside "you may already have it". */
  platformsPartly: ProductLink[];
  /** Other products that do it only in part. */
  othersPartly: ProductLink[];
  /** The catalog categories this need's products are filed under, most products first. */
  categories: { slug: string; label: string; href: string }[];
  /** A property every tool holding client records needs, rather than a kind of product. */
  baseline: boolean;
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

/** One product's engine figure in words: "$49 a month", "Free", "By quote", "Not published". */
export function priceWords(product: Atlas["products"][string] | undefined): string {
  if (!product) return "Not published";
  if (product.monthlyCents === null) return product.priceNote === "quote" ? "By quote" : "Not published";
  return product.monthlyCents === 0 ? "Free" : `${formatCents(product.monthlyCents)} a month`;
}

function link(products: Atlas["products"], slug: string): ProductLink {
  const p = products[slug];
  return { slug, name: p.name, href: p.href, price: priceWords(p) };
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

/**
 * What a baseline property asks of every vendor. Said only on /practice: the
 * atlas's `requirements` also feed the Blueprint and Practice Architect's
 * consequences, which already carry the business associate agreement.
 */
const BASELINE_CHECKS = [
  "Every vendor that handles client health information must sign a HIPAA business associate agreement with the practice. A signed agreement is one requirement of HIPAA, not compliance on its own.",
  "A security attestation (SOC 2 or HITRUST) is a vendor’s independent evidence of its controls. Where a vendor gives none, HeyPsych’s records say “not stated”, which is not the same as no.",
];

/**
 * What to check before choosing: the need's own requirements and EPCS's
 * verification. Products that do the work only in part are named beside the
 * claim they qualify (`platformsPartly`, `othersPartly`), not repeated here.
 */
function checksFor(area: AtlasArea): string[] {
  const checks = [...(area.requirements ?? []), ...(area.baseline ? BASELINE_CHECKS : [])];
  if (area.capabilities.includes("epcs")) checks.push(`${EPCS_UNVERIFIED_HEADLINE}: every EPCS claim in HeyPsych’s records is the vendor’s own, so confirm the edition and plan that include it.`);
  return checks;
}

/** The share of practice platforms listing a need, as a word. */
export function reachOf(listed: number, platforms: number): PlatformReach {
  if (listed <= 0 || platforms <= 0) return "none";
  const share = listed / platforms;
  if (share >= 0.8) return "almost-all";
  if (share >= 0.5) return "most";
  if (share >= 0.25) return "some";
  return "few";
}

/** What a practice may already have, said from the catalog's records and nothing else. */
function alreadyFor(area: AtlasArea, reach: PlatformReach): NeedView["already"] {
  if (area.baseline) {
    return {
      title: "Something every tool must meet",
      text: "Security is not a product you add. Each tool that holds client information has to protect it, and the agreements a practice signs with each vendor are part of it.",
    };
  }
  switch (reach) {
    case "almost-all":
      return { title: "You may already have it", text: "Almost every practice platform in HeyPsych’s catalog lists it. If your practice runs on one, check what your plan includes before paying for anything else." };
    case "most":
      return { title: "You may already have it", text: "Most practice platforms in HeyPsych’s catalog list it. If your practice runs on one, check what your plan includes before paying for anything else." };
    case "some":
      return { title: "Some practice platforms include it", text: "Most practice platforms in HeyPsych’s catalog don’t list it. These do:" };
    case "few":
      return { title: "A few practice platforms include it", text: "Most practice platforms in HeyPsych’s catalog don’t list it. These do:" };
    case "none": {
      const text =
        area.specialists.length > 0
          ? "No practice platform in HeyPsych’s catalog lists it; it comes from specialist products and services instead."
          : area.routesResolved.length > 0
            ? "No practice platform in HeyPsych’s catalog lists it; practices arrange it another way."
            : "No product in HeyPsych’s catalog lists this work yet.";
      return { title: "Not part of a practice platform", text };
    }
  }
}

/** Catalog categories of some products, most products first, then by name. */
function jobsByCount(slugs: string[], products: Atlas["products"]): string[] {
  const count = new Map<string, number>();
  for (const s of slugs) {
    const job = products[s]?.job;
    if (job && getJob(job)) count.set(job, (count.get(job) ?? 0) + 1);
  }
  return [...count.entries()].sort((a, b) => b[1] - a[1] || getJob(a[0])!.kind.localeCompare(getJob(b[0])!.kind)).map(([job]) => job);
}

/** Most categories a need names: where its platforms are usually filed, then where its specialists are. */
const CATEGORIES_MAX = 3;

/**
 * Where a need's products live in the catalog: the category its practice
 * platforms are usually filed under, then the specialists' categories. A
 * platform filed elsewhere (a billing platform under billing) does not make
 * its category one of this need's.
 */
function categoriesFor(area: AtlasArea, products: Atlas["products"]): NeedView["categories"] {
  const jobs = [...jobsByCount(area.platforms, products).slice(0, 1), ...jobsByCount(area.specialists, products)];
  return [...new Set(jobs)].slice(0, CATEGORIES_MAX).map((slug) => ({ slug, label: getJob(slug)!.kind, href: `/tools/for-clinicians/${slug}` }));
}

export function buildAtlasPage(atlas: Atlas): AtlasPageModel {
  const { products } = atlas;
  const platformSet = new Set(atlas.platforms);
  const domains: DomainView[] = atlas.stages.map((stage) => {
    const needs = stage.areas.map((area): NeedView => {
      const compare = compareSet(area);
      const reach = reachOf(area.platforms.length, atlas.platforms.length);
      const baseline = Boolean(area.baseline);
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
        routes: area.routesResolved.map((r) => ({
          id: r.id,
          name: r.name,
          description: r.description,
          href: r.href,
          products: r.products.map((p) => ({ ...p, price: priceWords(products[p.slug]) })),
        })),
        checks: checksFor(area),
        planHref: chooseToolHref(area),
        compare: compare.map((s) => link(products, s)),
        // A baseline property is met by nearly every product, so there is nothing to compare for it.
        compareHref: compare.length >= 2 && !baseline ? `/tools/compare?tools=${compare.join(",")}&need=${area.id}` : null,
        catalogHref: `/tools/for-clinicians?need=${area.id}`,
        reach,
        already: alreadyFor(area, reach),
        platformsNamed: baseline || reach === "almost-all" || reach === "most" ? [] : area.platforms.map((s) => link(products, s)),
        platformsPartly: baseline ? [] : area.partly.filter((s) => platformSet.has(s)).map((s) => link(products, s)),
        othersPartly: baseline ? [] : area.partly.filter((s) => !platformSet.has(s)).map((s) => link(products, s)),
        categories: baseline ? [] : categoriesFor(area, products),
        baseline,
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
