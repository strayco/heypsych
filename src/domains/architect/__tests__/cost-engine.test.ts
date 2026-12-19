/**
 * The cost engine prices a product's range and each of its published plans
 * at any headcount, the one way every surface prices software. Plans come
 * from the catalog through the V4 adapter. Unknown stays unknown.
 */

import fs from "fs";
import path from "path";
import { describe, expect, it } from "vitest";
import { ClinicianToolV4Z, type ClinicianToolV4 } from "@/lib/schemas/clinician-tool-v4";
import { calculateProductCost, planIncludes, practiceVolume } from "../engines/cost-engine";
import { deriveArchitectMetadata, derivePlans } from "../adapters/v4-product-adapter";
import {
  ProductArchitectureMetadataZ,
  createEmptyFingerprint,
  fingerprintForProviders,
  type ProductArchitectureMetadata,
  type StructuredPricingInput,
} from "../schemas";

function product(pricing: StructuredPricingInput): ProductArchitectureMetadata {
  return ProductArchitectureMetadataZ.parse({ productSlug: "p", pricing: { provenance: "verified", ...pricing } });
}

const at = (m: ProductArchitectureMetadata, providers: number, plan?: string) =>
  calculateProductCost("p", m, fingerprintForProviders(providers), plan ? { plan } : {});

const ehr = product({
  basis: "per-provider-month",
  minPriceCents: 4_900,
  maxPriceCents: 9_900,
  tiers: [
    { name: "Starter", pricePerUnitCents: 4_900 },
    { name: "Essential", pricePerUnitCents: 7_900 },
    { name: "Plus", pricePerUnitCents: 9_900, additionalUnitCents: 7_400 },
  ],
});

describe("a published plan at a headcount", () => {
  it("charges a per-provider plan for every provider", () => {
    expect(at(ehr, 1, "Starter").minMonthlyCents).toBe(4_900);
    expect(at(ehr, 3, "Starter").minMonthlyCents).toBe(14_700);
    expect(at(ehr, 3, "Starter").maxMonthlyCents).toBe(14_700);
  });

  it("charges the first provider the plan price and each one after at the additional price", () => {
    expect(at(ehr, 1, "Plus").minMonthlyCents).toBe(9_900);
    expect(at(ehr, 4, "Plus").minMonthlyCents).toBe(9_900 + 3 * 7_400);
  });

  it("charges a flat plan the same at any headcount", () => {
    const m = product({ basis: "flat-monthly", minPriceCents: 3_000, tiers: [{ name: "Basic", flatPriceCents: 3_000 }, { name: "Unlimited", flatPriceCents: 12_000 }] });
    expect(at(m, 1, "Unlimited").minMonthlyCents).toBe(12_000);
    expect(at(m, 7, "Unlimited").minMonthlyCents).toBe(12_000);
    expect(at(m, 7, "Unlimited").isEstimate).toBe(false);
  });

  it("is unknown, never zero, for a plan with no monthly price", () => {
    const r = at(ehr, 2, "Enterprise");
    expect(r.minMonthlyCents).toBeNull();
    expect(r.maxMonthlyCents).toBeNull();
    expect(r.basis).toBe("unknown");
  });

  it("needs a headcount for a plan that depends on one", () => {
    const r = calculateProductCost("p", ehr, createEmptyFingerprint(), { plan: "Plus" });
    expect(r.minMonthlyCents).toBeNull();
    expect(r.notes).toBe("Requires provider count");
  });

  it("leaves quotes and free products as they are", () => {
    const quoted = product({ basis: "custom-quote", requiresQuote: true, tiers: [{ name: "Plus", pricePerUnitCents: 9_900 }] });
    expect(at(quoted, 2, "Plus")).toMatchObject({ minMonthlyCents: null, requiresQuote: true });
    expect(at(product({ basis: "free" }), 2, "Plus")).toMatchObject({ minMonthlyCents: 0, maxMonthlyCents: 0 });
  });
});

describe("a product's range from its plans", () => {
  it("runs from the starting price's plan to the most expensive plan at that headcount", () => {
    expect(at(ehr, 1)).toMatchObject({ minMonthlyCents: 4_900, maxMonthlyCents: 9_900 });
    // Essential × 5 and Plus (first + 4 additional) are both $395.
    expect(at(ehr, 5)).toMatchObject({ minMonthlyCents: 24_500, maxMonthlyCents: 39_500 });
    expect(at(ehr, 2)).toMatchObject({ minMonthlyCents: 9_800, maxMonthlyCents: 9_900 + 7_400 });
  });

  it("uses the starting plan's additional-provider price for the low end", () => {
    const m = product({ basis: "per-provider-month", minPriceCents: 4_990, tiers: [{ name: "Forms", pricePerUnitCents: 4_990, additionalUnitCents: 2_000 }] });
    expect(at(m, 5)).toMatchObject({ minMonthlyCents: 12_990, maxMonthlyCents: 12_990 });
  });

  it("keeps a recorded starting price that no plan carries (a newer published price)", () => {
    const m = { ...ehr, pricing: { ...ehr.pricing!, minPriceCents: 12_345 } };
    expect(at(m, 1)).toMatchObject({ minMonthlyCents: 12_345, maxMonthlyCents: 12_345 });
    expect(at(m, 2)).toMatchObject({ minMonthlyCents: 24_690, maxMonthlyCents: 24_690 });
  });

  it("scales the recorded range when there are no plans, as before", () => {
    const m = product({ basis: "per-provider-month", minPriceCents: 4_900, maxPriceCents: 9_900 });
    expect(at(m, 3)).toMatchObject({ minMonthlyCents: 14_700, maxMonthlyCents: 29_700, isEstimate: false });
  });

  it("is unknown without a headcount for per-provider pricing, never priced at one provider", () => {
    const r = calculateProductCost("p", ehr, createEmptyFingerprint());
    expect(r.minMonthlyCents).toBeNull();
    expect(r.priceDisplayText).toBe("$49–$99/provider/mo");
  });

  it("is unknown, never zero, without a recorded starting price", () => {
    const m = product({ basis: "per-provider-month", tiers: [{ name: "Plus", pricePerUnitCents: 9_900 }] });
    expect(at(m, 3)).toMatchObject({ minMonthlyCents: null, maxMonthlyCents: null, basis: "unknown" });
  });

  it("prices a freemium product from its paid starting price, not its plans' headcount", () => {
    const m = product({ basis: "freemium", freeTierAvailable: true, minPriceCents: 7_900, tiers: [{ name: "Pro", flatPriceCents: 7_900 }] });
    expect(at(m, 4)).toMatchObject({ minMonthlyCents: 7_900, maxMonthlyCents: 7_900 });
    expect(at(m, 4, "Pro").minMonthlyCents).toBe(7_900);
  });
});

// ---------------------------------------------------------------------------
// Plans from the catalog
// ---------------------------------------------------------------------------

const ROOT = path.join(process.cwd(), "data/tools-v4/products");
const records = new Map<string, ClinicianToolV4>(
  fs
    .readdirSync(ROOT)
    .flatMap((dir) => fs.readdirSync(path.join(ROOT, dir)).map((f) => path.join(ROOT, dir, f)))
    .filter((f) => f.endsWith(".json"))
    .map((file) => ClinicianToolV4Z.parse(JSON.parse(fs.readFileSync(file, "utf8"))))
    .map((t) => [t.slug, t])
);
const record = (slug: string) => records.get(slug)!;

describe("plans from the V4 catalog", () => {
  it("folds an additional-clinician row into its plan (SimplePractice Plus)", () => {
    const { plans, tierPlans } = derivePlans(record("simplepractice"));
    expect(plans.map((p) => p.name)).toEqual(["Starter", "Essential", "Plus"]);
    expect(plans.find((p) => p.name === "Plus")).toMatchObject({ pricePerUnitCents: 9_900, additionalUnitCents: 7_400 });
    expect(tierPlans).toEqual(["Starter", "Essential", "Plus", "Plus"]);
  });

  it("reads an additional-practitioner price written into a plan's price (IntakeQ)", () => {
    const { plans } = derivePlans(record("intakeq-practiceq"));
    expect(plans).toEqual([
      { name: "PracticeQ Starter", pricePerUnitCents: 5_990, additionalUnitCents: 2_500, limits: { caseload: "low-volume", maxSessionsPerMonth: 25 } },
      { name: "PracticeQ Pro", pricePerUnitCents: 8_490, additionalUnitCents: 3_000, limits: { maxSessionsPerMonth: 500 } },
    ]);
  });

  it("counts a monthly price billed annually as monthly (Mentalyc)", () => {
    const { plans } = derivePlans(record("mentalyc"));
    expect(plans.map((p) => p.pricePerUnitCents)).toEqual([1_999, 3_999, 6_999, 11_999, 5_999]);
    expect(deriveArchitectMetadata(record("mentalyc")).pricing?.maxPriceCents).toBe(11_999);
  });

  it("leaves out free, quoted and per-session rows", () => {
    expect(derivePlans(record("upheal")).plans).toEqual([]);
    const doxy = derivePlans(record("doxy-me"));
    expect(doxy.plans).toEqual([
      { name: "Professional", flatPriceCents: 2_900, limits: { maxPractitioners: 1 } },
      { name: "Clinic", flatPriceCents: 5_000 },
    ]);
    expect(doxy.tierPlans).toEqual([null, "Professional", "Clinic", null]);
    const sessions = derivePlans(record("sessions-health"));
    expect(sessions.plans).toEqual([{ name: "Professional (First Practitioner)", pricePerUnitCents: 3_900, additionalUnitCents: 2_900 }]);
    expect(sessions.tierPlans).toEqual([null, "Professional (First Practitioner)", "Professional (First Practitioner)"]);
  });

  it("has no plans without a recorded starting price or for a quote", () => {
    expect(derivePlans(record("zoom-for-healthcare")).plans).toEqual([]);
    expect(derivePlans(record("valant-ehr-suite")).plans).toEqual([]);
  });

  it("gives every catalog plan a monthly price above zero and a unique name", () => {
    for (const t of records.values()) {
      const { plans } = derivePlans(t);
      expect(new Set(plans.map((p) => p.name)).size, t.slug).toBe(plans.length);
      for (const p of plans) expect((p.pricePerUnitCents ?? p.flatPriceCents ?? 0) > 0, `${t.slug}:${p.name}`).toBe(true);
    }
  });
});

describe("a setup is priced on the plan that can do its work", () => {
  const meta = (slug: string) => deriveArchitectMetadata(record(slug));
  const one = fingerprintForProviders(1);
  // The example solo practice: 25 sessions a week, 46 weeks a year.
  const working = practiceVolume([{ count: 1, sessionsPerWeek: 25, weeksPerYear: 46 }]);
  const ehrJobs = ["ehr-clinical-record", "clinical-documentation", "scheduling", "appointment-reminders", "intake", "telehealth", "patient-portal", "patient-payments"] as const;

  it("never prices a full caseload's whole EHR on a part-time, documentation-only plan (ICANotes)", () => {
    const cost = calculateProductCost("icanotes", meta("icanotes"), one, { jobs: [...ehrJobs], practice: working });
    expect(cost.minMonthlyCents).toBe(7_500);
    expect(cost.plan).toBe("Full-Time Non-Prescribing");
    expect(cost.notes).toMatch(/Part-Time Notes Only covers documentation only/);
    // A product page, with no practice and no work, still shows the published range.
    expect(calculateProductCost("icanotes", meta("icanotes"), one).minMonthlyCents).toBe(3_500);
  });

  it("prices telehealth and reminders on SimplePractice Essential, and Starter when the work fits it", () => {
    expect(calculateProductCost("simplepractice", meta("simplepractice"), one, { jobs: [...ehrJobs], practice: working })).toMatchObject({ minMonthlyCents: 7_900, plan: "Essential" });
    const light = calculateProductCost("simplepractice", meta("simplepractice"), one, { jobs: ["ehr-clinical-record", "scheduling", "patient-portal"], practice: working });
    expect(light.minMonthlyCents).toBe(4_900);
    expect(light.plan).toBeUndefined();
  });

  it("compares a plan's stated cap with the practice's volume (IntakeQ Starter: 25 appointments a month)", () => {
    expect(calculateProductCost("intakeq-practiceq", meta("intakeq-practiceq"), one, { jobs: [...ehrJobs], practice: working }).plan).toBe("PracticeQ Pro");
    const small = practiceVolume([{ count: 1, sessionsPerWeek: 5, weeksPerYear: 46 }]);
    expect(calculateProductCost("intakeq-practiceq", meta("intakeq-practiceq"), one, { jobs: [...ehrJobs], practice: small }).minMonthlyCents).toBe(5_990);
  });

  it("does not price a working practice on a free plan limited to three clients (Sessions Health)", () => {
    expect(calculateProductCost("sessions-health", meta("sessions-health"), one, { jobs: [...ehrJobs], practice: working }).minMonthlyCents).toBe(3_900);
  });

  it("prices work a plan's own description leaves out on the plan that adds it (GoodTherapy CE credits start on Premium)", () => {
    expect(calculateProductCost("goodtherapy", meta("goodtherapy"), one, { jobs: ["patient-acquisition"], practice: working }).minMonthlyCents).toBe(3_095);
    expect(calculateProductCost("goodtherapy", meta("goodtherapy"), one, { jobs: ["patient-acquisition", "clinical-supervision"], practice: working })).toMatchObject({ minMonthlyCents: 4_095, plan: "Premium" });
  });

  it("says whether a plan includes a capability, from its own limits", () => {
    expect(planIncludes(meta("simplepractice"), "Starter", "telehealth")).toBe(false);
    expect(planIncludes(meta("simplepractice"), "Essential", "telehealth")).toBe(true);
    expect(planIncludes(meta("icanotes"), "Full-Time Notes Only", "scheduling")).toBe(false);
    expect(planIncludes(meta("icanotes"), "No Such Plan", "scheduling")).toBeNull();
    expect(planIncludes(meta("therapyden"), "Free", "patient-acquisition")).toBe(false); // "not shown in directory search"
    expect(planIncludes(meta("blueprint"), "Core (Free EHR)", "ai-documentation-scribe")).toBe(false);
  });
});
