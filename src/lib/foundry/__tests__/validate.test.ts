/**
 * Foundry validation with a fake fetcher (no network).
 */
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { CANDIDATE_CONTRACT_VERSION, type CandidateUpdate } from "@/domains/intelligence/asset";
import { ClinicianToolService } from "@/lib/tools/clinician-tool-service";
import { classifyChange, normalize, pageText, quoteOnPage, validateCandidate, type PageFetcher } from "../validate";
import { FOUNDRY_SCHEMA_SQL } from "../schema-sql";

const page = (html: string): PageFetcher => async (url) => ({ url, status: 200, ok: true, text: pageText(html) });
const blocked: PageFetcher = async (url) => ({ url, status: 403, ok: false, error: "HTTP 403" });

async function candidate(overrides: Partial<CandidateUpdate> = {}): Promise<CandidateUpdate> {
  const base = await ClinicianToolService.getBaseTool("therapyden");
  return {
    contractVersion: CANDIDATE_CONTRACT_VERSION,
    id: "cand_test-therapyden",
    domain: "pricing",
    entity: { kind: "clinician-product", slug: "therapyden" },
    attribute: "pricing.starting_price_cents",
    existingValue: base!.pricing!.starting_price_cents,
    proposedValue: 4500,
    overlay: { pricing: { ...base!.pricing, starting_price_cents: 4500 } },
    changeKind: "real-world-change",
    sources: [{ url: "https://example.test/pricing", retrievedAt: "2026-12-09T00:00:00Z", quote: "Pay only $45 per month.", publisher: "Vendor", usage: "public-facts-cited" }],
    verification: "unchecked",
    uncertainty: [],
    contradictions: [],
    riskTier: "nonclinical-fact",
    reviewState: "candidate",
    producedBy: { pipeline: "test", version: "1", researcher: "ai-agent" },
    checks: [],
    history: [],
    ...overrides,
  };
}

describe("page text and quotes", () => {
  it("normalizes markup, entities and zero-width characters", () => {
    const text = pageText(`<p>Pay&nbsp;only <b>$45</b> per&#160;month.‍</p><script>var x="$99"</script>`);
    expect(text).toBe("pay only $45 per month.");
    expect(text).not.toContain("$99"); // scripts are not page content
  });

  it("reads vendor JSON-LD but no other script", () => {
    const text = pageText(`<script type="application/ld+json">{"name": "Mini Plan (Monthly)", "price": "19.99"}</script><script>"price": "1.00"</script>`);
    expect(quoteOnPage(text, `"name": "Mini Plan (Monthly)", "price": "19.99"`)).toBe("exact");
    expect(quoteOnPage(text, `"price": "1.00"`)).toBe("missing");
  });

  it("ignores spacing introduced by markup, never characters", () => {
    const text = pageText(`<span>$39</span><span>/ month</span>`);
    expect(quoteOnPage(text, "$39/ month")).toBe("spacing");
    expect(quoteOnPage(text, "$38/ month")).toBe("missing");
    expect(normalize("“Quoted” ’text’")).toBe(`"quoted" 'text'`);
  });
});

describe("validateCandidate", () => {
  it("validates a matched, plausible, schema-valid change and classifies it from the record", async () => {
    const base = await ClinicianToolService.getBaseTool("therapyden");
    const out = await validateCandidate(await candidate(), { base, fetcher: page("<p>Pay only $45 per month.</p>") });
    expect(out.state).toBe("validated");
    expect(out.candidate.verification).toBe("quote-matched");
    // Never verified before → a correction, not a vendor change, whatever the researcher said.
    expect(out.candidate.changeKind).toBe("correction");
    expect(out.candidate.downstream?.functions).toContain("Practice presence");
    // Freemium is priced at its lowest paid plan (the free profile is not what
    // a practice uses), so the $30 → $45 correction moves cost by $15.
    expect(out.candidate.downstream?.monthlyDeltaCents.one).toBe(1_500);
  });

  it("downstream: an unknown per-clinician price becoming known shows its monthly cost", async () => {
    // Zoom for Healthcare: per-host product whose record has no usable price.
    const base = await ClinicianToolService.getBaseTool("zoom-for-healthcare");
    const c = await candidate({
      id: "cand_test-zoom",
      entity: { kind: "clinician-product", slug: "zoom-for-healthcare" },
      existingValue: null,
      proposedValue: 1599,
      overlay: { pricing: { ...base!.pricing, starting_price_cents: 1599 } },
      changeKind: "new-information",
      sources: [{ url: "https://example.test/p", retrievedAt: "2026-12-09T00:00:00Z", quote: "$15.99/month/host", publisher: "Vendor", usage: "public-facts-cited" }],
    });
    const out = await validateCandidate(c, { base, fetcher: page("<p>$15.99/month/host</p>") });
    expect(out.state).toBe("validated");
    expect(out.candidate.checks.find((k) => k.check === "impact")?.detail).toContain("$15.99/month for 1 clinician");
    expect(out.candidate.downstream?.monthlyDeltaCents.one).toBeNull(); // unknown before, so no delta
  });

  it("rejects a candidate whose quote is not on the page", async () => {
    const base = await ClinicianToolService.getBaseTool("therapyden");
    const out = await validateCandidate(await candidate(), { base, fetcher: page("<p>Premium $30 per month.</p>") });
    expect(out.state).toBe("rejected");
    expect(out.candidate.verification).toBe("quote-missing");
  });

  it("leaves a blocked source for a human, never auto-validated", async () => {
    const base = await ClinicianToolService.getBaseTool("therapyden");
    const out = await validateCandidate(await candidate(), { base, fetcher: blocked });
    expect(out.state).toBe("candidate");
    expect(out.candidate.verification).toBe("fetch-blocked");
  });

  it("rejects locked fields, implausible prices and amounts the quote does not contain", async () => {
    const base = await ClinicianToolService.getBaseTool("therapyden");
    const ok = page("<p>Pay only $45 per month.</p>");
    const locked = await validateCandidate(await candidate({ overlay: { compliance: { baa_available: "yes" } } }), { base, fetcher: ok });
    expect(locked.state).toBe("rejected");
    const absurd = await validateCandidate(await candidate({ proposedValue: 450_000_000, overlay: { pricing: { ...base!.pricing, starting_price_cents: 450_000_000 } } }), { base, fetcher: ok });
    expect(absurd.state).toBe("rejected");
    const unquoted = await validateCandidate(await candidate({ proposedValue: 5000, overlay: { pricing: { ...base!.pricing, starting_price_cents: 5000 } } }), { base, fetcher: ok });
    expect(unquoted.state).toBe("rejected");
    expect(unquoted.reason).toContain("plausibility");
  });

  it("rejects an unknown entity", async () => {
    const out = await validateCandidate(await candidate(), { base: null, fetcher: page("x") });
    expect(out.state).toBe("rejected");
  });
});

describe("classifyChange", () => {
  it("distinguishes re-verification, new information, correction and vendor change", async () => {
    const den = (await ClinicianToolService.getBaseTool("therapyden"))!;
    const upheal = (await ClinicianToolService.getBaseTool("upheal"))!;
    expect(classifyChange(den, { attribute: "pricing.starting_price_cents", proposedValue: den.pricing!.starting_price_cents, changeKind: "real-world-change" })).toBe("no-change");
    expect(classifyChange(den, { attribute: "pricing.starting_price_cents", proposedValue: 4500, changeKind: "real-world-change" })).toBe("correction"); // never verified
    expect(classifyChange(upheal, { attribute: "pricing.starting_price_display", proposedValue: "x", changeKind: "correction" })).toBe("real-world-change"); // verified before
    expect(classifyChange(upheal, { attribute: "pricing.starting_price_cents", proposedValue: 3900, changeKind: "new-information" })).toBe("new-information");
  });
});

describe("migration 051", () => {
  it("matches the bootstrap SQL", () => {
    const migration = fs.readFileSync(path.join(process.cwd(), "supabase/migrations/051_intelligence.sql"), "utf8");
    expect(migration).toContain(FOUNDRY_SCHEMA_SQL.trim());
  });
});
