/**
 * One price everywhere. Practice money is computed only by the cost engine,
 * and one headcount prices software everywhere (AGENTS.md).
 *
 * For every clinician tool in the repo's data, the profile's published range
 * is the cost engine at one provider, and each plan's estimate is the engine
 * at every headcount the page offers. Explore and Practice Architect read the
 * same engine through the same metadata, so a tool has one price on its
 * profile, in Explore and in Practice Architect.
 */

import fs from "fs";
import path from "path";
import { describe, expect, it } from "vitest";
import { ClinicianToolV4Z, type ClinicianToolV4 } from "@/lib/schemas/clinician-tool-v4";
import { deriveArchitectMetadata } from "@/domains/architect/adapters/v4-product-adapter";
import { calculateProductCost } from "@/domains/architect/engines/cost-engine";
import { fingerprintForProviders } from "@/domains/architect/schemas/fingerprint";
import { loadArchitectCatalog } from "@/domains/architect/services/architect-catalog";
import { ClinicianToolService } from "@/lib/tools/clinician-tool-service";
import { buildLandscape } from "@/domains/landscape/landscape";
import { buildClinicianToolExperience, ESTIMATE_MAX_PROVIDERS, priceSentence, priceSummaryFor, startingMonthlyCents } from "../model";
import { estimateAt, formatCents } from "../format";

const ROOT = path.join(process.cwd(), "data/tools-v4/products");
const catalog: ClinicianToolV4[] = fs
  .readdirSync(ROOT)
  .flatMap((dir) => fs.readdirSync(path.join(ROOT, dir)).map((f) => path.join(ROOT, dir, f)))
  .filter((f) => f.endsWith(".json"))
  .map((file) => ClinicianToolV4Z.parse(JSON.parse(fs.readFileSync(file, "utf8"))));
const bySlug = new Map(catalog.map((t) => [t.slug, t]));
const tool = (slug: string) => {
  const t = bySlug.get(slug);
  if (!t) throw new Error(`${slug} is not in the catalogue`);
  return t;
};

function engineAt(t: ClinicianToolV4, providers: number, plan?: string) {
  return calculateProductCost(t.slug, deriveArchitectMetadata(t), fingerprintForProviders(providers), plan ? { plan } : {});
}

const HEADCOUNTS = Array.from({ length: ESTIMATE_MAX_PROVIDERS }, (_, i) => i + 1);

describe("a clinician tool's profile prices it with the cost engine", () => {
  it("loads the catalogue", () => {
    expect(catalog.length).toBeGreaterThan(30);
  });

  for (const t of catalog) {
    it(`${t.slug}: the published range is the engine at one provider`, () => {
      const x = buildClinicianToolExperience(t);
      const cost = engineAt(t, 1);
      expect(x.pricing.range).toEqual({ minCents: cost.minMonthlyCents, maxCents: cost.maxMonthlyCents });

      const top = cost.maxMonthlyCents ?? cost.minMonthlyCents;
      if (cost.minMonthlyCents !== null && top !== null && top > 0) {
        // The figures shown are exactly the engine's.
        const lo = cost.minMonthlyCents;
        const expected = lo === 0 ? `Free–${formatCents(top)}` : lo === top ? formatCents(lo) : `${formatCents(lo)}–${formatCents(top)}`;
        expect(x.pricing.headline).toBe(expected);
        expect(x.pricing.unit).toBe(cost.basis.startsWith("per-provider") ? "a month, per provider" : "a month");
      } else {
        // No paid figure: the vendor's words, else "By quote" when the record
        // says quote, else "Not published". Never a computed $0.
        expect(x.pricing.unit).toBeNull();
        expect(x.pricing.headline).not.toMatch(/^\$0(\D|$)/);
        if (!cost.priceDisplayText && !t.pricing?.starting_price_display && cost.minMonthlyCents === null) {
          expect(x.pricing.headline).toBe(t.pricing?.quote_required ? "By quote" : "Not published");
        }
      }
    });

    it(`${t.slug}: each plan's estimate is the engine at that plan and headcount`, () => {
      const x = buildClinicianToolExperience(t);
      for (const o of x.pricing.options) {
        if (!o.estimate) continue;
        for (const n of HEADCOUNTS) {
          // From the vendor's quote headcount on, the engine quotes and the estimate stops before it.
          if (o.estimate.quoteFrom !== undefined && n >= o.estimate.quoteFrom) {
            expect(engineAt(t, n, o.estimate.plan).requiresQuote, `${t.slug}:${o.name}@${n} is quoted`).toBe(true);
            continue;
          }
          // estimateAt is the lookup the page's island makes.
          expect(estimateAt(o.estimate, n), `${t.slug}:${o.name}@${n}`).toBe(engineAt(t, n, o.estimate.plan).minMonthlyCents);
        }
      }
    });

    it(`${t.slug}: structured data and the page description state the engine's figure`, () => {
      const summary = priceSummaryFor(t);
      const cost = engineAt(t, 1);
      const starting = startingMonthlyCents(summary);
      if (starting !== null) expect(starting).toBe(cost.minMonthlyCents);
      else expect(cost.requiresQuote || cost.minMonthlyCents === null || cost.minMonthlyCents === 0).toBe(true);
      const sentence = priceSentence(summary);
      if (sentence) expect(sentence, t.slug).not.toMatch(/from from/i);
      if (starting !== null) expect(sentence).toContain(formatCents(starting));
    });
  }
});

describe("a vendor's own quote threshold", () => {
  it("SimplePractice publishes prices up to 5 practitioners and quotes from 6", () => {
    const t = tool("simplepractice");
    const plus = buildClinicianToolExperience(t).pricing.options.find((o) => o.estimate?.plan === "Plus")?.estimate;
    expect(plus?.quoteFrom).toBe(6);
    expect(plus?.byProviders.length).toBe(5);
    expect(estimateAt(plus!, 5)).toBe(9900 + 4 * 7400);
    expect(engineAt(t, 6).requiresQuote).toBe(true);
  });
});

describe("one price on the profile, in Explore and in Practice Architect", () => {
  // Profiles, Explore and Architect all read the catalog through ClinicianToolService, which applies any live
  // revision a person published (a local database can hold one); compare like with like.
  const served = async () => new Map((await ClinicianToolService.loadClinicianTools()).map((t) => [t.slug, t]));

  it("Architect prices every product it offers from the same metadata the profile uses", async () => {
    const { metadataMap } = await loadArchitectCatalog();
    const bySlug = await served();
    let checked = 0;
    for (const [slug, metadata] of metadataMap) {
      const t = bySlug.get(slug);
      if (!t) continue;
      expect(metadata, slug).toEqual(deriveArchitectMetadata(t));
      checked++;
    }
    expect(checked).toBeGreaterThan(20);
  });

  it("Explore's one-clinician price is the low end of the profile's range", async () => {
    const { metadataMap, displayMap } = await loadArchitectCatalog();
    const bySlug = await served();
    const landscape = buildLandscape(metadataMap, displayMap);
    for (const slug of Object.keys(landscape.products)) {
      const t = bySlug.get(slug);
      if (!t) continue;
      expect(landscape.products[slug].monthlyCents, slug).toBe(buildClinicianToolExperience(t).pricing.range.minCents);
    }
  });

  it("Architect's range at any headcount spans exactly the profile's plan estimates", async () => {
    const { metadataMap } = await loadArchitectCatalog();
    const bySlug = await served();
    for (const [slug, metadata] of metadataMap) {
      const t = bySlug.get(slug);
      if (!t) continue;
      const estimates = buildClinicianToolExperience(t).pricing.options.flatMap((o) => (o.estimate ? [o.estimate] : []));
      if (estimates.length === 0) continue;
      for (const n of [1, 2, 5, 12, ESTIMATE_MAX_PROVIDERS]) {
        const cost = calculateProductCost(slug, metadata, fingerprintForProviders(n));
        // Past the vendor's stated headcount, Architect and the profile both say "quote".
        if (metadata.pricing?.quoteFromProviders !== undefined && n >= metadata.pricing.quoteFromProviders) {
          expect(cost.requiresQuote, `${slug}@${n} is quoted`).toBe(true);
          expect(cost.minMonthlyCents, `${slug}@${n}`).toBeNull();
          continue;
        }
        const shown = estimates.map((e) => estimateAt(e, n));
        expect(cost.minMonthlyCents, `${slug}@${n}`).not.toBeNull();
        expect(cost.maxMonthlyCents, `${slug}@${n}`).toBe(Math.max(cost.minMonthlyCents!, ...shown));
        expect(cost.minMonthlyCents!, `${slug}@${n}`).toBeLessThanOrEqual(Math.min(...shown));
      }
    }
  });
});

describe("what the profile now shows (before → after)", () => {
  it("SimplePractice Plus charges $99 for the first clinician and $74 for each additional", () => {
    const x = buildClinicianToolExperience(tool("simplepractice"));
    expect(`${x.pricing.headline} ${x.pricing.unit}`).toBe("$49–$99 a month, per provider");
    const plus = x.pricing.options.find((o) => o.name === "Plus")!.estimate!;
    expect(estimateAt(plus, 1)).toBe(9_900);
    // Was $99 × 5 = $495.
    expect(estimateAt(plus, 5)).toBe(9_900 + 4 * 7_400);
    // The additional-clinician row is part of Plus, not a plan of its own.
    expect(x.pricing.options.find((o) => o.name === "Plus (Additional Clinician)")!.estimate!.plan).toBe("Plus");
    expect(plus.how).toBe("$99 for the first provider and $74 for each additional one");
  });

  it("IntakeQ's base price covers the first practitioner", () => {
    const x = buildClinicianToolExperience(tool("intakeq-practiceq"));
    const starter = x.pricing.options.find((o) => o.name === "PracticeQ Starter")!.estimate!;
    const pro = x.pricing.options.find((o) => o.name === "PracticeQ Pro")!.estimate!;
    // Vendor pricing read 2026-12-18 (data/intelligence/research/2026-12-18-intakeq-*): base covers the first practitioner.
    expect(estimateAt(starter, 5)).toBe(5_990 + 4 * 2_500);
    expect(estimateAt(pro, 5)).toBe(8_490 + 4 * 3_000);
  });

  it("IntakeQ starts at its cheapest practice-management plan, never a forms-only plan", () => {
    const x = buildClinicianToolExperience(tool("intakeq-practiceq"));
    // The record is the practice-management product; IntakeQ's $29.90 and $54.90 forms-only plans are a separate product, in the notes.
    expect(`${x.pricing.headline} ${x.pricing.unit}`).toBe("$59.90–$84.90 a month, per provider");
    expect(x.pricing.options.map((o) => o.name)).toEqual(["PracticeQ Starter", "PracticeQ Pro"]);
    expect(x.pricing.lastVerified).toBe("2026-12-18");
  });

  it("Sessions Health: a free plan, then $39 for the first practitioner and $29 for each additional", () => {
    const x = buildClinicianToolExperience(tool("sessions-health"));
    // Was "$29–$39": $29 is the additional-practitioner price, not a plan.
    expect(`${x.pricing.headline} ${x.pricing.unit}`).toBe("Free–$39 a month, per provider");
    const pro = x.pricing.options.find((o) => o.name === "Professional (First Practitioner)")!.estimate!;
    expect(estimateAt(pro, 3)).toBe(3_900 + 2 * 2_900);
    expect(x.pricing.options.find((o) => o.name === "Free")!.estimate).toBeNull();
  });

  it("Mentalyc's plans billed annually are still monthly plans, in Architect too", () => {
    const x = buildClinicianToolExperience(tool("mentalyc"));
    expect(x.pricing.headline).toBe("$19.99–$119.99");
    // Architect's range had stopped at $19.99.
    expect(engineAt(tool("mentalyc"), 1).maxMonthlyCents).toBe(11_999);
  });

  it("a plan priced per session is not estimated as a monthly price (Upheal)", () => {
    const x = buildClinicianToolExperience(tool("upheal"));
    // Was "$19–$69 a month", the $69 being Premium's monthly cap on $1 a session.
    expect(x.pricing.headline).toBe("Free or $1/session (capped at $69/mo)");
    expect(x.pricing.unit).toBeNull();
    expect(x.pricing.options.every((o) => o.estimate === null)).toBe(true);
  });

  it("a quoted price gets no structured-data offer and says so in the description", () => {
    const osmind = priceSummaryFor(tool("osmind"));
    expect(startingMonthlyCents(osmind)).toBeNull();
    expect(osmind.headline).toBe("$200-$500/provider/month");
    expect(priceSentence(osmind)).toBe("Pricing: $200-$500/provider/month.");
    expect(priceSentence(priceSummaryFor(tool("procentive")))).toBe("Pricing by quote.");
  });

  it("descriptions state the engine's starting figure, without 'From From'", () => {
    expect(priceSentence(priceSummaryFor(tool("theraplatform")))).toBe("Pricing from $39 a month per provider.");
    expect(priceSentence(priceSummaryFor(tool("claim-md")))).toBe("Pricing from $30 a month.");
    expect(priceSentence(priceSummaryFor(tool("sessions-health")))).toBe("Free plan; paid plans up to $39 a month per provider.");
    expect(priceSentence(priceSummaryFor(tool("pesi")))).toBeNull();
  });
});
