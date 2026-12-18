/**
 * "How the usual first choices compare" on a condition page must show the
 * prototypes a person is usually offered first (APA, NICE, CANMAT, AASM), not
 * whichever first-line products sort first alphabetically.
 */
import { describe, expect, it } from "vitest";
import { getTreatmentsForCondition } from "@/domains/treatments/experience/treatments-for-condition";
import { comparisonCandidates } from "@/domains/visual/condition-visuals";
import { FIRST_CHOICES, firstChoiceRule } from "@/domains/treatments/first-choices";

async function picks(condition: string) {
  const chosen = comparisonCandidates(await getTreatmentsForCondition(condition));
  return {
    meds: chosen.filter((t) => t.modality === "medication").map((t) => t.slug),
    therapies: chosen.filter((t) => t.modality === "therapy").map((t) => t.slug),
  };
}

describe("usual first choices", () => {
  it("ADHD: methylphenidate and the common amphetamines, never methamphetamine, one product per molecule", async () => {
    const { meds } = await picks("attention-deficit-hyperactivity-disorder");
    expect(meds[0]).toMatch(/^methylphenidate/);
    expect(meds).toContain("lisdexamfetamine-vyvanse");
    expect(meds.some((s) => s.startsWith("methamphetamine"))).toBe(false);
    expect(meds.filter((s) => s.startsWith("methylphenidate"))).toHaveLength(1);
  });

  it("bipolar I leads with lithium", async () => {
    expect((await picks("bipolar-i-disorder")).meds[0]).toMatch(/^lithium/);
  });

  it("depression leads with sertraline and escitalopram", async () => {
    const { meds } = await picks("major-depressive-disorder");
    expect(meds.slice(0, 2)).toEqual(["sertraline-zoloft", "escitalopram-lexapro"]);
  });

  it("schizophrenia shows oral agents, not long-acting injections", async () => {
    const { meds } = await picks("schizophrenia");
    expect(meds.some((s) => /lauroxil|lai|pamoate|microspheres/.test(s))).toBe(false);
  });

  it("insomnia includes CBT-I", async () => {
    expect((await picks("insomnia-disorder")).therapies).toContain("cognitive-behavioral-therapy-insomnia");
  });
});


describe("the stated basis of first choices", () => {
  it("every rule names its guidelines, with links, and says it is not a ranking", () => {
    for (const r of FIRST_CHOICES) {
      expect(r.sources.length, String(r.condition)).toBeGreaterThan(0);
      for (const s of r.sources) expect(s.url).toMatch(/^https:\/\//);
      expect(r.basis).toMatch(/not a ranking/);
    }
  });

  it("shows therapies first where the guideline puts a psychological treatment first", async () => {
    for (const slug of ["insomnia-disorder", "posttraumatic-stress-disorder", "panic-disorder", "social-anxiety-disorder"]) {
      const rule = firstChoiceRule(slug);
      expect(rule?.therapyFirst, slug).toBe(true);
      const chosen = comparisonCandidates(await getTreatmentsForCondition(slug), true);
      expect(chosen[0]?.modality, slug).not.toBe("medication");
    }
    // Depression keeps medicines first: its guidelines name psychotherapy an equal first option, not the first.
    expect(firstChoiceRule("major-depressive-disorder")?.therapyFirst).toBeFalsy();
  });
});
