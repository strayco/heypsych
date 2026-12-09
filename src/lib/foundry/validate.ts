/**
 * Foundry validation (internal). Turns a researched candidate into a
 * checked one, or rejects it, with every finding recorded on the candidate.
 *
 * What counts as evidence: the exact quote appearing on the cited page when
 * HeyPsych fetches it now. A model's say-so, or several models agreeing, is
 * not evidence. A page that blocks automated reading is marked for a human
 * reviewer and is never validated automatically.
 */

import { calculateProductCost } from "@/domains/architect/engines/cost-engine";
import { deriveArchitectMetadata } from "@/domains/architect/adapters/v4-product-adapter";
import { profileToFingerprint } from "@/domains/architect/adapters/profile-to-fingerprint";
import { getApplicableObjects } from "@/domains/architect/world/object-registry";
import { CandidateUpdateZ, type CandidateUpdate, type ChangeKind, type Verification } from "@/domains/intelligence/asset";
import { validateToolOverlay } from "@/lib/live/apply-tools";
import { TOOL_EDITABLE_FIELDS } from "@/lib/live/registry";
import type { ClinicianToolV4 } from "@/lib/schemas/clinician-tool-v4";

export const VALIDATOR_VERSION = "1.0.0";

// ============================================================================
// PAGE TEXT
// ============================================================================

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", rsquo: "'", lsquo: "'", ldquo: '"', rdquo: '"', ndash: "-", mdash: "-", hellip: "..." };

/** Visible text plus JSON-LD (vendor-published structured data), normalized. */
export function pageText(html: string): string {
  const jsonLd = [...html.matchAll(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)].map((m) => m[1]);
  const body = html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, " ")
    .replace(/<[^>]+>/g, " ");
  return normalize(`${body} ${jsonLd.join(" ")}`);
}

export function normalize(text: string): string {
  return text
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&([a-z]+);/gi, (m, n) => ENTITIES[n.toLowerCase()] ?? m)
    .replace(/[\u200B-\u200D\uFEFF]/g, "")
    .replace(/[’‘]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

/**
 * Whether a quote is on a page. Exact after normalization, or exact once
 * spacing is ignored: stripping markup puts spaces between elements
 * ("$39<span>/ month</span>" reads "$39 / month"), which is not a
 * difference in what the page says. Characters must still match in order.
 */
export function quoteOnPage(text: string, quote: string): "exact" | "spacing" | "missing" {
  const q = normalize(quote);
  if (text.includes(q)) return "exact";
  const squash = (s: string) => s.replace(/\s+/g, "");
  return squash(text).includes(squash(q)) ? "spacing" : "missing";
}

export interface FetchedPage {
  url: string;
  status: number | null;
  ok: boolean;
  text?: string;
  error?: string;
}

export type PageFetcher = (url: string) => Promise<FetchedPage>;

/** Plain HTTPS GET with a generic client name; no cookies, no forms. */
export const fetchPage: PageFetcher = async (url) => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15_000);
  try {
    const res = await fetch(url, {
      redirect: "follow",
      signal: controller.signal,
      headers: { "user-agent": "Mozilla/5.0 (compatible; HeyPsychFoundry/1.0; source verification)", accept: "text/html,application/xhtml+xml" },
    });
    const html = await res.text();
    return { url, status: res.status, ok: res.ok, text: res.ok ? pageText(html) : undefined, error: res.ok ? undefined : `HTTP ${res.status}` };
  } catch (error) {
    return { url, status: null, ok: false, error: error instanceof Error ? error.message : String(error) };
  } finally {
    clearTimeout(timer);
  }
};

// ============================================================================
// CHECKS
// ============================================================================

function get(obj: unknown, path: string): unknown {
  return path.split(".").reduce<unknown>((o, k) => (o && typeof o === "object" ? (o as Record<string, unknown>)[k] : undefined), obj);
}

const same = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

/**
 * The change kind the evidence supports:
 * - same value → no-change (re-verification)
 * - no recorded value → new-information (or correction, when the record held
 *   it in a malformed field and the researcher says so)
 * - recorded but never verified → correction (we cannot say the vendor changed it)
 * - recorded and previously verified → real-world-change
 */
export function classifyChange(base: ClinicianToolV4, candidate: Pick<CandidateUpdate, "attribute" | "proposedValue" | "changeKind">): ChangeKind {
  const existing = get(base, candidate.attribute);
  if (same(existing, candidate.proposedValue)) return "no-change";
  if (existing === undefined || existing === null) return candidate.changeKind === "correction" ? "correction" : "new-information";
  if (candidate.attribute.startsWith("pricing.") && !base.pricing?.last_verified) return "correction";
  return candidate.attribute.startsWith("pricing.") ? "real-world-change" : candidate.changeKind === "real-world-change" ? "real-world-change" : "correction";
}

function plausibility(c: CandidateUpdate, base: ClinicianToolV4): { ok: boolean; detail: string } {
  if (c.attribute === "pricing.starting_price_cents") {
    const v = c.proposedValue;
    if (typeof v !== "number" || !Number.isInteger(v) || v < 0 || v > 500_000) return { ok: false, detail: `Starting price ${String(v)} is not a whole number of cents between $0 and $5,000` };
    const quotedDollars = (v / 100).toFixed(2).replace(/\.00$/, "");
    const quoted = c.sources.some((s) => normalize(s.quote).includes(quotedDollars));
    if (!quoted) return { ok: false, detail: `No source quote contains the proposed amount (${quotedDollars})` };
    const old = base.pricing?.starting_price_cents;
    if (typeof old === "number" && old > 0 && (v > old * 4 || v < old / 4)) return { ok: false, detail: `Change from ${old} to ${v} cents is over 4×; needs a human look` };
    return { ok: true, detail: `$${quotedDollars} appears in the quoted text` };
  }
  if (c.attribute === "pricing_url") {
    return typeof c.proposedValue === "string" && /^https:\/\//.test(c.proposedValue) ? { ok: true, detail: "HTTPS URL" } : { ok: false, detail: "Not an HTTPS URL" };
  }
  return { ok: true, detail: "No numeric plausibility rule for this attribute" };
}

/** Capabilities → Architect functions (object names) the product covers. */
function functionsCovered(base: ClinicianToolV4): string[] {
  const metadata = deriveArchitectMetadata(base);
  const caps = new Set(metadata.capabilities.map((c) => c.capabilityId));
  const profile = { roles: ["therapist" as const, "psychiatrist" as const], states: [], services: ["psychotherapy" as const, "medication-management" as const], size: "2-5" as const, delivery: "hybrid" as const, payment: "both" as const };
  return getApplicableObjects(profile)
    .filter((o) => o.capabilityIds.some((c) => caps.has(c)))
    .map((o) => o.name);
}

function monthlyAt(tool: ClinicianToolV4, headcount: number): number | null {
  const metadata = deriveArchitectMetadata(tool);
  // A paid basis with no recorded price is unknown. (The cost engine
  // currently returns $0 here for per-provider products; impact must not
  // inherit that.)
  const pricing = metadata.pricing;
  if (!pricing || (pricing.minPriceCents === undefined && pricing.basis !== "free" && pricing.basis !== "freemium")) return null;
  const fp = profileToFingerprint({ roles: ["therapist"], states: [], services: ["psychotherapy"], size: headcount === 1 ? "solo" : "2-5", providerCount: headcount, delivery: "hybrid", payment: "both" });
  const cost = calculateProductCost(tool.slug, metadata, fp);
  return cost.requiresQuote ? null : cost.minMonthlyCents;
}

export interface ValidationOutcome {
  candidate: CandidateUpdate;
  /** The state the validator leaves it in. */
  state: "validated" | "rejected" | "candidate";
  reason: string;
}

/**
 * Validate one candidate against the reviewed base record and its sources.
 * `frontierAppearances` comes from the gap run, for downstream impact.
 */
export async function validateCandidate(
  input: CandidateUpdate,
  context: { base: ClinicianToolV4 | null; fetcher?: PageFetcher; frontierAppearances?: Record<string, number> }
): Promise<ValidationOutcome> {
  const checks: CandidateUpdate["checks"] = [];
  const parsed = CandidateUpdateZ.safeParse(input);
  if (!parsed.success) {
    return { candidate: input, state: "rejected", reason: `Contract: ${parsed.error.issues.slice(0, 3).map((i) => `${i.path.join(".")}: ${i.message}`).join("; ")}` };
  }
  const c = parsed.data;
  const { base } = context;
  if (!base) {
    return { candidate: { ...c, checks: [{ check: "entity", ok: false, detail: `No reviewed record "${c.entity.slug}"` }] }, state: "rejected", reason: "Unknown entity" };
  }
  checks.push({ check: "entity", ok: true, detail: `${base.name} (${base.slug})` });

  // Overlay: editable fields only, valid V4, and it says what the candidate says.
  const editable = new Set<string>(TOOL_EDITABLE_FIELDS);
  const locked = Object.keys(c.overlay).filter((k) => !editable.has(k));
  const overlay = validateToolOverlay(base, c.overlay);
  const overlayOk = locked.length === 0 && overlay.ok;
  checks.push({
    check: "overlay",
    ok: overlayOk,
    detail: locked.length ? `Locked fields: ${locked.join(", ")}` : overlay.ok ? "Valid against the V4 schema" : overlay.error,
  });
  if (overlay.ok) {
    const applied = get(overlay.tool, c.attribute);
    const agrees = same(applied, c.proposedValue);
    checks.push({ check: "overlay-matches-proposal", ok: agrees, detail: agrees ? `${c.attribute} = ${JSON.stringify(applied)}` : `Overlay gives ${JSON.stringify(applied)}, proposal says ${JSON.stringify(c.proposedValue)}` });
  }
  const recorded = get(base, c.attribute);
  const existingAgrees = same(recorded, c.existingValue);
  checks.push({ check: "existing-value", ok: existingAgrees, detail: existingAgrees ? "Matches the reviewed record" : `Record has ${JSON.stringify(recorded)}, candidate says ${JSON.stringify(c.existingValue)}` });

  // Sources: every quote must be on its page as fetched now.
  const fetcher = context.fetcher ?? fetchPage;
  let verification: Verification = "quote-matched";
  for (const source of c.sources) {
    const page = await fetcher(source.url);
    if (!page.ok || page.text === undefined) {
      checks.push({ check: "source", ok: false, detail: `${source.url}: could not read (${page.error ?? "no text"}); a human must check it` });
      if (verification === "quote-matched") verification = "fetch-blocked";
      continue;
    }
    const match = quoteOnPage(page.text, source.quote);
    const found = match !== "missing";
    checks.push({
      check: "source",
      ok: found,
      detail: found ? `Quote found on ${source.url}${match === "spacing" ? " (ignoring spacing between page elements)" : ""}` : `Quote not found on ${source.url}: "${source.quote.slice(0, 120)}"`,
    });
    if (!found) verification = "quote-missing";
  }

  const plaus = plausibility(c, base);
  checks.push({ check: "plausibility", ok: plaus.ok, detail: plaus.detail });

  const changeKind = classifyChange(base, c);
  checks.push({
    check: "change-kind",
    ok: true,
    detail: changeKind === c.changeKind ? `${changeKind}` : `Researcher said ${c.changeKind}; evidence supports ${changeKind}`,
  });

  // Downstream: functions, frontier presence, monthly cost delta.
  let downstream = c.downstream;
  if (overlay.ok) {
    const before1 = monthlyAt(base, 1);
    const after1 = monthlyAt(overlay.tool, 1);
    const before3 = monthlyAt(base, 3);
    const after3 = monthlyAt(overlay.tool, 3);
    downstream = {
      functions: functionsCovered(base),
      frontierAppearances: context.frontierAppearances?.[c.entity.slug] ?? 0,
      monthlyDeltaCents: {
        one: before1 !== null && after1 !== null ? after1 - before1 : null,
        three: before3 !== null && after3 !== null ? after3 - before3 : null,
      },
    };
    if (before1 === null && after1 !== null) checks.push({ check: "impact", ok: true, detail: `Price becomes known: $${(after1 / 100).toFixed(2)}/month for 1 clinician` });
  }

  const blocking = checks.filter((k) => !k.ok && k.check !== "source");
  let state: ValidationOutcome["state"];
  let reason: string;
  if (verification === "quote-missing") {
    state = "rejected";
    reason = "A cited quote is not on the page";
  } else if (blocking.length) {
    state = "rejected";
    reason = blocking.map((b) => `${b.check}: ${b.detail}`).join("; ");
  } else if (verification === "fetch-blocked") {
    state = "candidate";
    reason = "Source could not be read automatically; a human reviewer must confirm the quote";
  } else {
    state = "validated";
    reason = "All checks passed";
  }

  return {
    candidate: { ...c, checks: [...checks, { check: "validator", ok: state !== "rejected", detail: `v${VALIDATOR_VERSION}: ${reason}` }], verification, changeKind, downstream, reviewState: state },
    state,
    reason,
  };
}
