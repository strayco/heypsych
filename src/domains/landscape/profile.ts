/**
 * Where one product sits in the work of a practice, for its profile: every
 * need in the atlas with what the product's record says about it, in the
 * comparison's vocabulary (included, partly, add-on, not in our records…),
 * and from that, what it would replace and what a practice would still run
 * beside it. Pure; reads the same metadata as Practice Architect and the
 * atlas, so a product does the same work on every surface.
 */

import type { ClinicianToolV4 } from "@/lib/schemas/clinician-tool-v4";
import { deriveArchitectMetadata } from "@/domains/architect/adapters/v4-product-adapter";
import { ATLAS_STAGES } from "./atlas";
import { needDefs, partStatuses } from "./compare";
import { cellDetail, needCell, type CoverageStatus } from "./compare-core";
import type { AtlasArea } from "./atlas";

export interface ProfileNeed {
  id: string;
  title: string;
  status: CoverageStatus;
  /** "Includes scheduling, appointment reminders", "Not in our records: waitlist management". */
  detail: string[];
  /** EPCS-only claims read "Not verified" rather than "Not in our records". */
  label: string | null;
}

export interface ProfileCoverage {
  domains: { id: string; title: string; needs: ProfileNeed[] }[];
  /** Needs the record lists in whole or in part. */
  covered: ProfileNeed[];
  /** Needs offered only as a paid add-on, through an integration, or on some plans. */
  extra: ProfileNeed[];
  /** Needs the record says nothing about. */
  notListed: ProfileNeed[];
}

export function profileCoverage(tool: ClinicianToolV4): ProfileCoverage {
  const parts = partStatuses(deriveArchitectMetadata(tool));
  const defs = new Map(needDefs().map((d) => [d.id, d]));
  const domains = ATLAS_STAGES.map((stage) => ({
    id: stage.id,
    title: stage.title,
    needs: stage.areas
      .map((a) => defs.get(a.id))
      .filter((d): d is NonNullable<typeof d> => Boolean(d))
      .map((d): ProfileNeed => {
        const cell = needCell(d, parts);
        // On a profile the badge says how much; the words say only what is missing or unconfirmed.
        const detail = cellDetail(cell, d).filter((line) => !line.startsWith("Includes "));
        return {
          id: d.id,
          title: d.title,
          status: cell.status,
          detail,
          label: cell.status === "unknown" && cell.unverified.length > 0 ? "Not verified" : null,
        };
      }),
  }));
  const all = domains.flatMap((d) => d.needs);
  return {
    domains,
    covered: all.filter((n) => n.status === "included" || n.status === "partly"),
    extra: all.filter((n) => n.status === "add-on" || n.status === "integration" || n.status === "plans"),
    notListed: all.filter((n) => n.status === "unknown" && !n.label),
  };
}

/** A need a product's record covers, as its profile says it: the need, and what qualifies the claim. */
export interface CoveredNeed {
  id: string;
  title: string;
  /** "/practice#scheduling": the workflow in the technology landscape. */
  href: string;
  /** The status in words when it is less than included: "in part", "a paid add-on", "through an integration", "on some plans". */
  status: string | null;
  /** What qualifies it, beside it: "waitlist management not in our records", "treatment planning as an add-on". */
  qualifier: string | null;
}

export interface CoverageDomain {
  id: string;
  title: string;
  covered: CoveredNeed[];
  /** Needs in this domain the record says nothing about (never "no"). */
  notListed: { id: string; title: string; href: string }[];
}

const STATUS_WORDS: Partial<Record<CoverageStatus, string>> = {
  partly: "in part",
  "add-on": "a paid add-on",
  integration: "through an integration",
  plans: "on some plans",
  unavailable: "documented as unavailable",
};

/** "Clinical documentation" reads "clinical documentation" mid-sentence; "EPCS" keeps its capitals. */
function softStart(s: string): string {
  return s.length > 1 && s[1] === s[1].toLowerCase() ? s[0].toLowerCase() + s.slice(1) : s;
}

/** A detail line from the comparison's vocabulary, said mid-sentence beside the need it qualifies. */
function qualifierFrom(detail: string[]): string | null {
  const parts = detail.map((line) => {
    const [head, ...rest] = line.split(": ");
    const list = rest.join(": ");
    if (!list) return softStart(line);
    if (head === "Not in our records") return `${list} not in our records`;
    if (head === "Add-on") return `${list} as a paid add-on`;
    if (head === "Limited version") return `a limited version of ${list}`;
    if (head === "On some plans") return `${list} on some plans`;
    if (head === "Via integration") return `${list} through an integration`;
    return softStart(line);
  });
  return parts.length ? parts.join("; ") : null;
}

/**
 * What a product covers, domain by domain, for the answer "what does it
 * cover?": each need its record lists, with its status in words only when it
 * is less than included and the parts that qualify it beside it, then the
 * needs the record says nothing about. Pure; from `profileCoverage`.
 */
export function coverageByDomain(coverage: ProfileCoverage): CoverageDomain[] {
  return coverage.domains.map((d) => ({
    id: d.id,
    title: d.title,
    covered: d.needs
      .filter((n) => n.status !== "unknown" || n.label)
      .map((n) => ({
        id: n.id,
        title: n.title,
        href: `/practice#${n.id}`,
        status: n.label ? n.label.toLowerCase() : (STATUS_WORDS[n.status] ?? null),
        // A paid add-on already says so; its add-on parts would repeat it.
        qualifier: qualifierFrom(n.status === "add-on" ? n.detail.filter((line) => !line.startsWith("Add-on:")) : n.detail),
      })),
    notListed: d.needs.filter((n) => n.status === "unknown" && !n.label).map((n) => ({ id: n.id, title: n.title, href: `/practice#${n.id}` })),
  }));
}

/**
 * The catalog job that sells each need as a separate product, and the part
 * of that job when the job covers several (billing covers claims, card
 * payments and bookkeeping). Needs a platform covers that have such a job
 * are what it could replace; the rest (records, security) are not sold apart.
 */
const SOLD_SEPARATELY: Record<string, { job: string; part?: string }> = {
  "ai-notes": { job: "ai-scribe-documentation" },
  telehealth: { job: "telehealth-communication" },
  measurement: { job: "measurement-outcomes" },
  "being-found": { job: "marketing-patient-acquisition" },
  insurance: { job: "billing-rcm", part: "claims" },
  payments: { job: "billing-rcm", part: "payments" },
  finances: { job: "billing-rcm", part: "bookkeeping" },
};

export interface CatalogPlacement {
  /** Catalog job (taxonomy category) the product is filed under. */
  job: string;
  /** `positioning.job`, where a job is split. */
  part: string | null;
}

/**
 * For a platform: each need its record lists that practices otherwise buy
 * as a separate product, with up to two of those products (in the atlas's
 * order). Empty for a product that is not a platform.
 */
export function couldReplace(
  coverage: ProfileCoverage,
  areas: Pick<AtlasArea, "id" | "specialists">[],
  placement: (slug: string) => CatalogPlacement | null,
  self: string
): { id: string; title: string; instead: string[] }[] {
  return coverage.covered
    .map((n) => {
      const sold = SOLD_SEPARATELY[n.id];
      const area = areas.find((a) => a.id === n.id);
      if (!sold || !area) return null;
      const instead = area.specialists
        .filter((s) => s !== self)
        .filter((s) => {
          const p = placement(s);
          return p !== null && p.job === sold.job && (!sold.part || p.part === sold.part);
        })
        .slice(0, 2);
      return instead.length ? { id: n.id, title: n.title, instead } : null;
    })
    .filter((r): r is { id: string; title: string; instead: string[] } => r !== null);
}
