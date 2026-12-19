/**
 * The landscape of mental health practice: the work a practice has to get
 * done, organized the way the work happens, and what does each part of it.
 *
 * Built from the same foundations as Practice Architect, never beside them:
 * the capability registry is the work, the catalog's capability strengths
 * say which products do it (and how fully), the cost engine prices them,
 * and the relevance engine says which work applies to a given practice.
 * A product that runs most of a practice (a platform) is counted once, by
 * its footprint, not repeated in every row; a specialist is named where it
 * does its job.
 *
 * Pure: no I/O, no ranking by commercial relationship, nothing invented.
 */

import { isCapabilityApplicable } from "@/domains/architect/adapters/profile-to-fingerprint";
import { profileToFingerprint } from "@/domains/architect/adapters/profile-to-fingerprint";
import { getCapabilityRelevance } from "@/domains/architect/engines/relevance-engine";
import { getCapability, type CapabilityId } from "@/domains/architect/schemas/lifecycle";
import type { PracticeProfile } from "@/domains/architect/schemas/practice-project";
import { createProject } from "@/domains/architect/schemas/practice-project";
import type { CapabilityStrength, ProductArchitectureMetadata } from "@/domains/architect/schemas/product-metadata";
import type { ArchitectProductDisplay } from "@/domains/architect/services/architect-product-service";
import { calculateProjectCost } from "@/domains/architect/services/project-summary-service";
import { capabilityPhrase } from "@/domains/architect/plan/language";
import { jobSlugFor } from "@/domains/tools/clinician-hub/model";

export type DomainId = "found" | "start" | "touch" | "care" | "paid" | "run";

export interface DomainDefinition {
  id: DomainId;
  title: string;
  /** What this work is, for someone new to it. */
  summary: string;
  capabilities: CapabilityId[];
}

/**
 * The work, in the order a client meets it and the business carries it.
 * Grouped from the capability registry's stages; worded for clinicians.
 */
export const LANDSCAPE_DOMAINS: DomainDefinition[] = [
  {
    id: "found",
    title: "Being found",
    summary: "How new clients learn a practice exists and decide to reach out: directories, referrals, reviews, and the follow-up that turns an inquiry into a first appointment.",
    capabilities: ["patient-acquisition", "referral-management", "reputation-reviews", "crm-lead-management"],
  },
  {
    id: "start",
    title: "Starting care",
    summary: "Everything between a first inquiry and a first session: matching, screening, paperwork, insurance checks and a time on the calendar.",
    capabilities: ["scheduling", "intake", "forms-e-signature", "screening-triage", "eligibility-verification", "provider-matching", "waitlist-management"],
  },
  {
    id: "touch",
    title: "Staying in touch",
    summary: "The channels clients use between sessions, and the reminders that keep sessions from being missed.",
    capabilities: ["appointment-reminders", "secure-messaging", "patient-portal", "phone-contact-center"],
  },
  {
    id: "care",
    title: "Delivering care",
    summary: "The clinical work and its record: notes and plans, video sessions, prescriptions, measures, and handoffs to other care.",
    capabilities: ["ehr-clinical-record", "clinical-documentation", "ai-documentation-scribe", "treatment-planning", "telehealth", "prescribing-erx", "epcs", "assessments-mbc", "care-coordination", "referrals-transitions"],
  },
  {
    id: "paid",
    title: "Getting paid",
    summary: "Turning sessions into collected revenue: card payments and statements, insurance claims and denials, and the credentialing that makes insurance billing possible.",
    capabilities: ["patient-payments", "patient-financing", "billing-rcm", "coding", "claims-submission", "clearinghouse", "denial-management", "credentialing-payer-enrollment"],
  },
  {
    id: "run",
    title: "Running the practice",
    summary: "The business behind the care: bookkeeping, payroll, staff and supervision, security, and the numbers that show how it is going.",
    capabilities: ["accounting", "payroll-compensation", "workforce-management", "clinical-supervision", "compliance-security", "quality-assurance", "analytics-bi"],
  },
];

const DOES: ReadonlySet<CapabilityStrength> = new Set(["core", "strong"]);
const PARTLY: ReadonlySet<CapabilityStrength> = new Set(["partial", "addon"]);

/** A product as the landscape shows it: once, by name, with its own page. */
export interface LandscapeProduct {
  slug: string;
  name: string;
  href: string;
  /** The catalog category (job) it is filed under, which is also its profile's URL segment. */
  job: string;
  /** Cost engine, one clinician, a month; null when no price is published or it is quoted. */
  monthlyCents: number | null;
  priceNote: "published" | "quote" | "not published";
  /** Domains where it does at least one part of the work fully. */
  domains: DomainId[];
  /** For each domain, the share of its parts of the work this product does fully (0 to 1). */
  share: Record<DomainId, number>;
  isPlatform: boolean;
}

export interface LandscapeArea {
  capabilityId: CapabilityId;
  name: string;
  /** What the work is, in a phrase. */
  description: string;
  /** Products whose job this is (not platforms), doing it fully. */
  specialists: string[];
  /** Platforms doing it fully, as part of running the practice. */
  platforms: string[];
  /** Products doing it in part (a limited version, or a paid add-on). */
  partly: string[];
}

export interface LandscapeDomain extends DomainDefinition {
  areas: LandscapeArea[];
  /** Other ways to get this work done, from the catalog's own categories (networks, insurers). */
  routes: LandscapeRoute[];
}

/** A way to get work done that is not a capability of practice software: an insurance network, a malpractice insurer. */
export interface LandscapeRoute {
  id: string;
  name: string;
  description: string;
  /** Catalog job page for the whole category. */
  href: string;
  products: { slug: string; name: string; href: string }[];
}

/** Catalog entries outside the capability map, for routes. */
export interface CatalogEntry {
  slug: string;
  name: string;
  category: string;
}

const ROUTES: { domain: DomainId; job: string; name: string; description: string }[] = [
  {
    domain: "paid",
    job: "provider-networks",
    name: "Insurance networks",
    description: "Groups that credential a clinician with insurers, bill on their behalf and usually supply their own scheduling and notes. Most are free to join and are paid through a share of each insurance payment.",
  },
  {
    domain: "run",
    job: "credentialing-workforce",
    name: "Licensure and continuing education",
    description: "Courses and records that keep a license current.",
  },
  {
    domain: "run",
    job: "malpractice-insurance",
    name: "Malpractice cover",
    description: "Professional liability insurance, arranged with an insurer rather than through practice software.",
  },
];

export interface Landscape {
  domains: LandscapeDomain[];
  products: Record<string, LandscapeProduct>;
  /** Products that run most of a practice, ordered by how much of it. */
  platforms: string[];
  /** Products the landscape could place, and those it could not (no mapped work). */
  counts: { products: number; placed: number; areas: number };
}

/**
 * A platform runs most of a practice: it does the work fully in at least
 * three of the four domains a client passes through (starting care, staying
 * in touch, delivering care, getting paid). Security, which nearly every
 * product claims, does not make a product a platform.
 */
const PLATFORM_DOMAINS = 3;
const PRACTICE_DOMAINS: ReadonlySet<DomainId> = new Set(["start", "touch", "care", "paid"]);

function strengthOf(metadata: ProductArchitectureMetadata, capabilityId: CapabilityId): CapabilityStrength | null {
  const c = metadata.capabilities.find((x) => x.capabilityId === capabilityId);
  if (!c) return null;
  return c.requiresAddon ? "addon" : c.strength;
}

/** One clinician, a month, through the cost engine every other surface uses. */
function priceOf(slug: string, name: string, metadataMap: Map<string, ProductArchitectureMetadata>) {
  const project = {
    ...createProject({ id: "landscape", now: "2026-01-01T00:00:00.000Z" }),
    profile: { roles: [], states: [], services: [], size: "solo" as const, providerCount: 1 },
    assignments: [{ productSlug: slug, productName: name, capabilityIds: [], source: "selected" as const, assignedAt: "2026-01-01T00:00:00.000Z", needsReview: false }],
  };
  const summary = calculateProjectCost(project, profileToFingerprint(project.profile), metadataMap);
  const line = summary.lines[0];
  return {
    monthlyCents: line?.monthlyCents ?? null,
    priceNote: (line?.monthlyCents != null ? "published" : line?.requiresQuote ? "quote" : "not published") as LandscapeProduct["priceNote"],
  };
}

export function buildLandscape(
  metadataMap: Map<string, ProductArchitectureMetadata>,
  displayMap: Map<string, ArchitectProductDisplay>,
  catalog: CatalogEntry[] = []
): Landscape {
  const domainOf = new Map<CapabilityId, DomainId>();
  for (const d of LANDSCAPE_DOMAINS) for (const c of d.capabilities) domainOf.set(c, d.id);

  const products: Record<string, LandscapeProduct> = {};
  for (const [slug, metadata] of metadataMap) {
    const display = displayMap.get(slug);
    if (!display) continue;
    const domains = new Set<DomainId>();
    const fully = new Set<CapabilityId>();
    for (const c of metadata.capabilities) {
      const s = c.requiresAddon ? "addon" : c.strength;
      const d = domainOf.get(c.capabilityId);
      if (d && DOES.has(s)) {
        domains.add(d);
        fully.add(c.capabilityId);
      }
    }
    const share = Object.fromEntries(LANDSCAPE_DOMAINS.map((x) => [x.id, x.capabilities.filter((c) => fully.has(c)).length / x.capabilities.length])) as Record<DomainId, number>;
    const price = priceOf(slug, display.name, metadataMap);
    const job = jobSlugFor({ primary_category: display.category } as never);
    products[slug] = {
      slug,
      name: display.name,
      href: `/tools/for-clinicians/${job}/${slug}`,
      job,
      monthlyCents: price.monthlyCents,
      priceNote: price.priceNote,
      domains: LANDSCAPE_DOMAINS.map((x) => x.id).filter((id) => domains.has(id)),
      share,
      isPlatform: [...domains].filter((d) => PRACTICE_DOMAINS.has(d)).length >= PLATFORM_DOMAINS,
    };
  }

  const byName = (a: string, b: string) => products[a].name.localeCompare(products[b].name);
  const domains: LandscapeDomain[] = LANDSCAPE_DOMAINS.map((d) => ({
    ...d,
    areas: d.capabilities.map((capabilityId) => {
      const specialists: string[] = [];
      const platforms: string[] = [];
      const partly: string[] = [];
      for (const [slug, metadata] of metadataMap) {
        if (!products[slug]) continue;
        const s = strengthOf(metadata, capabilityId);
        if (s && DOES.has(s)) (products[slug].isPlatform ? platforms : specialists).push(slug);
        else if (s && PARTLY.has(s)) partly.push(slug);
      }
      const def = getCapability(capabilityId);
      return {
        capabilityId,
        name: def.name.replace(/ \/ /g, " and "),
        description: def.description,
        specialists: specialists.sort(byName),
        platforms: platforms.sort(byName),
        partly: partly.sort(byName),
      };
    }),
    routes: ROUTES.filter((r) => r.domain === d.id)
      .map((r) => ({
        id: r.job,
        name: r.name,
        description: r.description,
        href: `/tools/for-clinicians/${r.job}`,
        products: catalog
          .filter((t) => jobSlugFor({ primary_category: t.category } as never) === r.job)
          .map((t) => ({ slug: t.slug, name: t.name, href: `/tools/for-clinicians/${r.job}/${t.slug}` }))
          .sort((a, b) => a.name.localeCompare(b.name)),
      }))
      .filter((r) => r.products.length > 0),
  }));

  const platforms = Object.values(products)
    .filter((p) => p.isPlatform)
    .sort((a, b) => b.domains.length - a.domains.length || a.name.localeCompare(b.name))
    .map((p) => p.slug);
  const placed = Object.values(products).filter((p) => p.domains.length > 0).length;
  return { domains, products, platforms, counts: { products: Object.keys(products).length, placed, areas: domains.reduce((t, d) => t + d.areas.length, 0) } };
}

export type Relevance = "needed" | "optional" | "not-applicable";

/**
 * Whether a part of the work belongs to a practice of this shape, from the
 * relevance engine and the services gate (the same rule Practice Architect
 * uses to decide the work a practice needs).
 */
export function relevanceFor(capabilityId: CapabilityId, profile: PracticeProfile): Relevance {
  if (isCapabilityApplicable(capabilityId, profile)) return "needed";
  const level = getCapabilityRelevance(capabilityId, profileToFingerprint(profile)).level;
  return level === "optional" ? "optional" : "not-applicable";
}

/** The relevance engine's own reason, for a one-line explanation. */
export function relevanceReason(capabilityId: CapabilityId, profile: PracticeProfile): string {
  return getCapabilityRelevance(capabilityId, profileToFingerprint(profile)).reason;
}

export { capabilityPhrase };
