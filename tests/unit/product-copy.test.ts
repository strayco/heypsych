/**
 * Product copy: no prices, no unattributed claims (AGENTS.md: product prices
 * on any page come from the cost engine; written blurbs carry none of their
 * own).
 *
 * A product's displayed words are its one-liner and descriptions, who it
 * suits and does not, its positioning notes (also shown in Explore and on the
 * home page), FAQs (also in FAQPage structured data), integration and
 * security notes, and SEO title and description. In those:
 *
 *   - No price. No amount of money under $100,000 (coverage limits, funding
 *     and acquisitions are larger or carry "million"), no fee percentage, no
 *     cents, no "is free", "free EHR", "no monthly fee" or "affordable". The plans, add-ons and fees the
 *     cost engine reads are the only prices a profile shows, so a blurb can
 *     never disagree with them or go stale on its own.
 *   - No unattributed claim: a superlative ("the leading", "#1", "most
 *     popular", "known for", an award), a user count ("250,000+
 *     practitioners") or a statistic is the vendor's and says so ("Candid
 *     says ..."). A compliance claim ("HIPAA compliant", "SOC 2 certified",
 *     "HITRUST certified") is stated only as the vendor's ("IntakeQ states
 *     ...") and only when the record holds that claim's source; otherwise the
 *     security panel's Yes / No / Not stated is the answer.
 *   - No customer count in the company facts: it has no source field.
 *
 * Plan descriptions, add-ons and pricing notes are the cost data itself: they
 * may state prices, but not these claims. Malpractice policies are described
 * by their limits, so amounts there are coverage, not prices, unless they are
 * a premium.
 */

import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(__dirname, "../..");
const PRODUCTS = path.join(ROOT, "data/tools-v4/products");

type Provenance = { source_url?: string } | undefined;
type ProductRecord = {
  slug: string;
  primary_category: string;
  one_liner?: string;
  short_description?: string;
  long_description?: string;
  best_for?: string[];
  not_for?: string[];
  positioning?: { notes?: Record<string, string> };
  seo?: { title?: string; meta_description?: string; faqs?: { q: string; a: string }[] };
  integrations?: { name: string; notes?: string }[];
  compliance?: { notes?: string; hipaa_provenance?: Provenance; soc2_provenance?: Provenance; hitrust_provenance?: Provenance };
  company_info?: { customer_count?: string };
  pricing?: { notes?: string; tiers?: { name: string; description?: string }[]; add_ons?: Record<string, { description?: string }> };
};

// --- Prices --------------------------------------------------------------------

const MONEY = /(?:[$£€]|\b(?:USD|AUD|CAD|GBP|EUR)\s?\$?)\s?(\d[\d,]*(?:\.\d+)?)(\s?(?:[kKmMbB]\b|million\b|billion\b|thousand\b))?/g;
const CENTS = /\b\d+(?:\.\d+)?\s?(?:¢|cents?\b)/g;
const FREE = new RegExp(
  [
    String.raw`\b(?:is|are|it's|remains?|stays?)\s+(?:completely\s+|totally\s+|entirely\s+|always\s+|100%\s+)?free\b(?![- ](?:text|form))`,
    String.raw`\bfree\s+(?:of\s+charge|forever)\b`,
    String.raw`\bfor\s+free\b`,
    String.raw`\bfree[- ]to[- ]join\b`,
    String.raw`\bfree\s+(?:for|to)\s+(?:therapists|clinicians|providers|practitioners|users|individuals|you)\b`,
    String.raw`\bat\s+no\s+(?:extra\s+|additional\s+)?(?:cost|charge)\b`,
    String.raw`\bno\s+(?:extra|additional)\s+(?:cost|charge|fee)s?\b`,
    String.raw`\b(?:pays?|costs?)\s+nothing\b`,
    String.raw`\bno\s+(?:monthly|subscription|setup|set-up|hidden|platform|membership|per-session|annual)\s+(?:fees?|costs?|charges?)\b`,
    // "Free EHR", "free insurance credentialing": the product's price. A free plan, tier, trial or profile is a plan the plan list shows.
    String.raw`\bfree(?:,\s+|\s+(?!(?:plans?|tiers?|version|trials?|profiles?|listings?|accounts?|tails?|hours|risk|matching|consultations?|edits|text|form|from)\b))[a-z][\w-]*`,
    // Price judgments the engine's figures make for the reader.
    String.raw`\b(?:affordable|low[- ]cost|inexpensive|cheap(?:er|est)?|near[- ]free)\b`,
  ].join("|"),
  "gi"
);
const PERCENT = /\b(\d+(?:\.\d+)?)\s?%/g;
/** A percentage is a price when a fee word sits right after it or just before it. */
const FEE_AFTER = /^\s*(?:\+|(?:plus|(?:[\w-]+\s+){0,2}?(?:fees?|processing|commission|discount\w*|charges?|charged|off|savings?|cut|take|transaction|ach|card|credit|less|lower|more|cheaper|higher|of\s+(?:each|every|the|reimbursements?|payments?|collections?|claims?|sessions?|allowed|expiring|charges)))\b)/i;
const FEE_BEFORE = /(?:\b(?:fees?|charges?|charged|pays?|paid|costs?|commission|takes?|keeps?|retains?|processing|discounts?|saves?|savings?|cut|plus|rate)\b[^.;]{0,20}|\+\s*)$/i;
/** In a malpractice record, an amount is a price only when it is a premium. */
const PREMIUM_AFTER = /^\s?(?:\/\s?(?:mo|month|yr|year)\b|(?:per|a|an)\s+(?:month|year)\b|monthly\b|annually\b|premium)/i;
const PREMIUM_BEFORE = /premiums?\s+(?:of|from|starts?\s+at|is|are|costs?)\s*$/i;

// --- Claims --------------------------------------------------------------------

const SUPERLATIVE = new RegExp(
  [
    String.raw`\b(?:the|a)\s+leading\b`,
    String.raw`\bleading\s+(?:provider|platform|solution|ehr|emr|company|vendor|tool|app|scribe|network|choice|directory)\b`,
    String.raw`\b(?:industry|market)[- ]leading\b`,
    String.raw`#1\b`,
    String.raw`\bnumber[- ]one\b`,
    String.raw`\bbest[- ]in[- ]class\b`,
    String.raw`\b(?:world|nation|country|industry|market)'?s\s+(?:first|largest|leading|most|best|biggest|top)\b`,
    String.raw`\bmost\s+(?:popular|trusted|widely[- ]used|used|comprehensive|advanced|affordable|accurate|loved|recommended)\b`,
    String.raw`\btop[- ]rated\b`,
    String.raw`\baward(?:s|ed|-winning)?\b`,
    String.raw`\bwinner\b`,
    String.raw`\bgold\s+standard\b`,
    String.raw`\bknown\s+for\b`,
    String.raw`\btrusted\s+by\b`,
    String.raw`\bpopular\s+(?:with|among|choice)\b`,
    String.raw`\bone\s+of\s+the\s+(?:\w+est|most|leading|top|first|best)\b`,
    String.raw`\blargest\s+(?:network|provider|platform|library|directory|phrase)\b`,
    String.raw`\bdominant\b`,
    String.raw`\b(?:lowest|cheapest)\s+(?:price|cost|entry)\b`,
    String.raw`\b\d+(?:\.\d+)?x\s+(?:better|faster|more|higher|fewer|less)\b`,
  ].join("|"),
  "gi"
);
const USERS =
  /\b(?:millions|thousands|hundreds\s+of\s+thousands)\s+of\b|(\d[\d,.]*)\s?(k|m|million|billion|thousand)?\+?\s+(?:[a-z-]+\s+){0,2}?(?:practitioners|clinicians|therapists|providers|users|customers|practices|organizations|organisations|members|patients|clients|professionals|counselors|psychologists|psychiatrists|businesses|clinics|agencies|visits|sessions|minutes|notes|downloads|searches|profiles)\b/gi;
const COMPLIANCE: Record<"hipaa" | "soc2" | "hitrust", RegExp> = {
  hipaa: /\bhipaa[- ](?:compliant|compliance|secure|certified|certification)\b|\bfully\s+hipaa\b/i,
  soc2: /\bsoc\s?(?:2|ii)\b(?:\s+type\s+(?:i{1,2}|[12]))?(?:\s+(?:and|&)\s+(?:type\s+)?(?:i{1,2}|[12]))?\s+(?:certified|certification|certificates?|compliant|compliance|audited|attested|attestation|examinations?)\b|\b(?:certified|compliant|audited)\s+(?:for|with|to|against)\s+soc\s?(?:2|ii)\b|\bsoc\s?(?:2|ii)\s+type\s+(?:i{1,2}|[12])\b/i,
  hitrust: /\bhitrust(?:[- ]csf)?[- ](?:certified|certification)\b|\bhitrust\s+(?:csf\s+)?(?:certified|certification|r2)\b/i,
};
/** The sentence gives the claim to someone: "IntakeQ states ...", "Candid says ...". */
const ATTRIBUTED = /\b(?:states?|stated|says|said|cites?|cited|lists?|listed|reports?|reported|according\s+to|describes?|described|announced)\b/i;

function sentences(text: string): string[] {
  return text.split(/(?<=[.!?])\s+/);
}

export function pricesIn(text: string, { malpractice = false } = {}): string[] {
  const found: string[] = [];
  for (const m of text.matchAll(MONEY)) {
    if (m[2]) continue; // "$1M", "$40 million"
    const amount = Number(m[1].replace(/,/g, "").replace(/\.$/, ""));
    if (amount >= 100_000) continue;
    if (malpractice) {
      const at = m.index ?? 0;
      const after = text.slice(at + m[0].length, at + m[0].length + 16);
      const before = text.slice(Math.max(0, at - 30), at);
      if (!PREMIUM_AFTER.test(after) && !PREMIUM_BEFORE.test(before)) continue;
    }
    found.push(m[0].trim());
  }
  for (const m of text.matchAll(CENTS)) found.push(m[0]);
  for (const m of text.matchAll(FREE)) found.push(m[0]);
  for (const m of text.matchAll(PERCENT)) {
    const at = m.index ?? 0;
    const after = text.slice(at + m[0].length).replace(/^\+(?=\s)/, ""); // "95%+ of payers" is "or more"
    const before = text.slice(Math.max(0, at - 40), at);
    if (FEE_AFTER.test(after) || FEE_BEFORE.test(before)) found.push(m[0]);
  }
  return found;
}

export function claimsIn(text: string, sources: { hipaa?: boolean; soc2?: boolean; hitrust?: boolean } = {}, { pricingTerms = false } = {}): string[] {
  const found: string[] = [];
  for (const s of sentences(text)) {
    const attributed = ATTRIBUTED.test(s);
    if (!attributed) {
      for (const m of s.matchAll(SUPERLATIVE)) found.push(m[0]);
      for (const m of s.matchAll(USERS)) {
        const n = m[1] ? Number(m[1].replace(/,/g, "").replace(/\.$/, "")) : NaN;
        if (!m[1] || m[2] || n >= 1000) found.push(m[0]);
      }
      for (const m of pricingTerms ? [] : s.matchAll(PERCENT)) {
        const at = m.index ?? 0;
        const after = s.slice(at + m[0].length).replace(/^\+(?=\s)/, "");
        const before = s.slice(Math.max(0, at - 40), at);
        if (!FEE_AFTER.test(after) && !FEE_BEFORE.test(before)) found.push(m[0]); // a statistic, not a fee
      }
    }
    for (const key of ["hipaa", "soc2", "hitrust"] as const) {
      const m = s.match(COMPLIANCE[key]);
      if (m && !(attributed && sources[key])) found.push(m[0]);
    }
  }
  return found;
}

function catalogue(): { file: string; record: ProductRecord }[] {
  return fs
    .readdirSync(PRODUCTS)
    .flatMap((dir) => fs.readdirSync(path.join(PRODUCTS, dir)).map((f) => path.join(PRODUCTS, dir, f)))
    .filter((f) => f.endsWith(".json"))
    .map((file) => ({ file: path.relative(ROOT, file), record: JSON.parse(fs.readFileSync(file, "utf8")) as ProductRecord }));
}

/** The words a profile, Explore, search and structured data show. */
function displayed(r: ProductRecord): { where: string; text: string }[] {
  const out: { where: string; text: string }[] = [];
  const add = (where: string, text: string | undefined) => text && out.push({ where, text });
  add("one_liner", r.one_liner);
  add("short_description", r.short_description);
  add("long_description", r.long_description);
  r.best_for?.forEach((t, i) => add(`best_for[${i}]`, t));
  r.not_for?.forEach((t, i) => add(`not_for[${i}]`, t));
  for (const [k, v] of Object.entries(r.positioning?.notes ?? {})) add(`positioning.notes.${k}`, v);
  add("seo.title", r.seo?.title);
  add("seo.meta_description", r.seo?.meta_description);
  r.seo?.faqs?.forEach((f, i) => add(`seo.faqs[${i}].a`, f.a));
  r.integrations?.forEach((g) => add(`integrations[${g.name}].notes`, g.notes));
  add("compliance.notes", r.compliance?.notes);
  return out;
}

/** The cost data: prices belong here, claims do not. */
function costData(r: ProductRecord): { where: string; text: string }[] {
  const out: { where: string; text: string }[] = [];
  if (r.pricing?.notes) out.push({ where: "pricing.notes", text: r.pricing.notes });
  r.pricing?.tiers?.forEach((t) => t.description && out.push({ where: `pricing.tiers[${t.name}]`, text: t.description }));
  for (const [k, a] of Object.entries(r.pricing?.add_ons ?? {})) if (a?.description) out.push({ where: `pricing.add_ons.${k}`, text: a.description });
  return out;
}

const sourced = (p: Provenance) => Boolean(p?.source_url);

describe("product copy", () => {
  const products = catalogue();

  it("loads the catalogue", () => {
    expect(products.length).toBeGreaterThan(50);
  });

  it("no blurb, positioning note, FAQ or description states a price", () => {
    const hits: string[] = [];
    for (const { file, record } of products) {
      const malpractice = record.primary_category === "malpractice-insurance";
      for (const { where, text } of displayed(record)) {
        const found = pricesIn(text, { malpractice });
        if (found.length) hits.push(`${file} ${where}: ${found.join(", ")}`);
      }
    }
    expect(hits).toEqual([]);
  });

  it("no superlative, user count, statistic or compliance claim goes unattributed", () => {
    const hits: string[] = [];
    for (const { file, record } of products) {
      const c = record.compliance;
      const sources = { hipaa: sourced(c?.hipaa_provenance), soc2: sourced(c?.soc2_provenance), hitrust: sourced(c?.hitrust_provenance) };
      for (const { where, text } of displayed(record)) {
        const found = claimsIn(text, sources);
        if (found.length) hits.push(`${file} ${where}: ${found.join(", ")}`);
      }
      for (const { where, text } of costData(record)) {
        const found = claimsIn(text, sources, { pricingTerms: true }); // a percentage here is a fee or discount
        if (found.length) hits.push(`${file} ${where}: ${found.join(", ")}`);
      }
    }
    expect(hits).toEqual([]);
  });

  it("no company facts carry a customer count", () => {
    const hits = products.filter(({ record }) => record.company_info?.customer_count).map(({ file, record }) => `${file}: ${record.company_info?.customer_count}`);
    expect(hits).toEqual([]);
  });

  it("catches planted prices and leaves coverage limits and funding alone", () => {
    expect(pricesIn("Scheduling, notes and claims in one login, from $49/month.")).toEqual(["$49"]);
    expect(pricesIn("Pro is $79 for unlimited sessions; claims are 15¢ each.")).toEqual(["$79", "15¢"]);
    expect(pricesIn("A flat 2.75% per transaction and no monthly fees.")).toEqual(["no monthly fees", "2.75%"]);
    expect(pricesIn("Clinicians keep ~90-95% (Headway takes ~5-10%).")).toEqual(["95%", "10%"]);
    expect(pricesIn("Pro plans from AUD $30/month for 50 actions.")).toEqual(["AUD $30"]);
    expect(pricesIn("The core EHR is completely free.")).toEqual(["is completely free"]);
    expect(pricesIn("Raised $40 million in 2022; KKR paid $1.25 billion.")).toEqual([]);
    expect(pricesIn("Limits of $1M per claim/$3M aggregate, or $2,000,000 per incident.")).toEqual([]);
    expect(pricesIn("Includes $35,000 of licensing board defense and a $0 deductible.", { malpractice: true })).toEqual([]);
    expect(pricesIn("Premiums start at $250 a year.", { malpractice: true })).toEqual(["$250"]);
    expect(pricesIn("A 30-day free trial; the Free plan covers three clients.")).toEqual([]);
    expect(pricesIn("Free EHR for therapists, and an affordable scribe.")).toEqual(["Free EHR", "affordable"]);
  });

  it("catches planted claims and lets an attributed, sourced claim through", () => {
    expect(claimsIn("The leading practice platform, trusted by 250,000+ practitioners.")).toEqual(["The leading", "trusted by", "250,000+ practitioners"]);
    expect(claimsIn("Nation's largest network. 98% of customers are small practices.")).toEqual(["Nation's largest", "98%"]);
    expect(claimsIn("SimplePractice is fully HIPAA compliant.")).toEqual(["fully HIPAA"]);
    expect(claimsIn("It is SOC 2 Type II certified.")).toEqual(["SOC 2 Type II certified"]);
    expect(claimsIn("IntakeQ states that it is HIPAA compliant.")).toEqual(["HIPAA compliant"]); // no source on file
    expect(claimsIn("IntakeQ states that it is HIPAA compliant.", { hipaa: true })).toEqual([]);
    expect(claimsIn("Candid says its top customers reach a 95 to 99% collection rate.")).toEqual([]);
    expect(claimsIn("Buyers who require a published SOC 2 report.")).toEqual([]);
    expect(claimsIn("Mobile-first practices; group practices (2-50 providers).")).toEqual([]);
  });
});
