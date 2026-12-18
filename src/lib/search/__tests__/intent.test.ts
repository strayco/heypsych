import { describe, expect, it } from "vitest";
import { resolveIntent } from "../intent";
import { searchCatalog, type SearchEntry } from "../match";

const e = (id: string, kind: SearchEntry["kind"], title: string, href: string, terms: string[] = [], extra: Partial<SearchEntry> = {}): SearchEntry => ({ id, kind, title, href, terms, weight: 5, ...extra });

const CATALOG: SearchEntry[] = [
  e("medication:sertraline-zoloft", "medication", "Sertraline", "/treatments/sertraline-zoloft", ["zoloft", "ssri"]),
  e("medication:fluoxetine-prozac", "medication", "Fluoxetine", "/treatments/fluoxetine-prozac", ["prozac", "ssri"]),
  e("medication:escitalopram-lexapro", "medication", "Escitalopram", "/treatments/escitalopram-lexapro", ["lexapro", "ssri"]),
  e("therapy:cognitive-behavioral-therapy", "therapy", "Cognitive Behavioral Therapy", "/treatments/cognitive-behavioral-therapy", ["cbt"]),
  e("therapy:dialectical-behavior-therapy", "therapy", "Dialectical Behavior Therapy", "/treatments/dialectical-behavior-therapy", ["dbt"]),
  e("comparison:lexapro-vs-zoloft", "comparison", "Escitalopram vs Sertraline", "/treatments/compare/lexapro-vs-zoloft", [], { pair: ["medication:escitalopram-lexapro", "medication:sertraline-zoloft"] }),
  e("condition:attention-deficit-hyperactivity-disorder", "condition", "ADHD", "/conditions/attention-deficit-hyperactivity-disorder", ["attention deficit hyperactivity disorder", "add"]),
  e("condition:generalized-anxiety-disorder", "condition", "Generalized Anxiety Disorder", "/conditions/generalized-anxiety-disorder", ["anxiety", "gad"]),
  e("software:simplepractice", "software", "SimplePractice", "/tools/for-clinicians/ehr-practice-management/simplepractice", ["simplepractice"]),
  e("software:therapynotes", "software", "TherapyNotes", "/tools/for-clinicians/ehr-practice-management/therapynotes", []),
  e("software:doxy-me", "software", "Doxy.me", "/tools/for-clinicians/telehealth/doxy-me", []),
  e("comparison:doxy-me-vs-simplepractice", "comparison", "Doxy.me vs SimplePractice", "/tools/compare/doxy-me-vs-simplepractice", [], { pair: ["software:doxy-me", "software:simplepractice"] }),
  e("page:crisis", "support", "Immediate crisis support", "/resources/support-community/immediate-crisis", ["988", "crisis", "suicide"]),
];

const intent = (q: string) => resolveIntent(CATALOG, q);

describe("search intents", () => {
  it("sends a two-treatment question to a comparison, curated when one exists", () => {
    expect(intent("Zoloft vs Prozac")?.href).toBe("/treatments/compare?items=sertraline-zoloft,fluoxetine-prozac");
    expect(intent("lexapro versus zoloft")?.href).toBe("/treatments/compare/lexapro-vs-zoloft");
    expect(intent("zoloft or lexapro")?.href).toBe("/treatments/compare/lexapro-vs-zoloft");
    expect(intent("CBT vs DBT")?.kind).toBe("compare");
  });

  it("sends a software head-to-head to its comparison, or to alternatives", () => {
    expect(intent("doxy.me vs simplepractice")?.href).toBe("/tools/compare/doxy-me-vs-simplepractice");
    expect(intent("simplepractice vs therapynotes")?.href).toBe("/tools/alternatives/simplepractice");
  });

  it("finds alternatives pages", () => {
    expect(intent("SimplePractice alternatives")?.href).toBe("/tools/alternatives/simplepractice");
    expect(intent("alternatives to therapynotes")?.href).toBe("/tools/alternatives/therapynotes");
  });

  it("routes care questions to the right place", () => {
    expect(intent("psychiatrist near me")?.href).toBe("/psychiatrists");
    expect(intent("therapist without insurance")?.kind).toBe("affordable");
    expect(intent("free counseling")?.kind).toBe("affordable");
    expect(intent("find a therapist")?.href).toBe("/find-support");
  });

  it("routes practice decisions to Practice Architect", () => {
    expect(intent("cost of starting a private practice")?.href).toBe("/architect?plan=start");
    expect(intent("leaving my hospital job for private practice")?.href).toBe("/architect?plan=leave-job");
    expect(intent("hiring a therapist for my group")?.href).toBe("/architect?plan=add-clinician");
  });

  it("keeps the condition for age questions", () => {
    expect(intent("ADHD in teenagers")?.href).toBe("/conditions/attention-deficit-hyperactivity-disorder");
    expect(intent("anxiety in children")?.href).toBe("/conditions/generalized-anxiety-disorder");
  });

  it("offers no shortcut when nothing is clear, and never for a crisis", () => {
    expect(intent("sertraline")).toBeNull();
    expect(intent("anxiety vs adhd")).toBeNull();
    expect(intent("i want to kill myself")).toBeNull();
    expect(intent("suicide vs self harm")).toBeNull();
  });
});


describe("first choices in search", () => {
  it("lists a condition's usual first choices in guideline order, not alphabetically", () => {
    const med = (slug: string, title: string, rank: number): SearchEntry => ({
      id: `medication:${slug}`, kind: "medication", title, href: `/treatments/${slug}`, terms: [], weight: 5,
      uses: { first: ["adhd"], firstRank: { adhd: rank } },
    });
    const entries = [med("dexmethylphenidate-focalin", "Dexmethylphenidate", 3), med("methylphenidate-ritalin", "Methylphenidate", 0), med("lisdexamfetamine-vyvanse", "Lisdexamfetamine", 1)];
    const meds = searchCatalog(entries, "adhd").find((g) => g.kind === "medication")!.entries.map((e) => e.title);
    expect(meds).toEqual(["Methylphenidate", "Lisdexamfetamine", "Dexmethylphenidate"]);
  });
});
