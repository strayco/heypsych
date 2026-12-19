/**
 * The opening and the guide of a treatment reference, on every record: the
 * lede adds to the title instead of restating it, every boxed warning is
 * kept (each on its own line), the serious risks named are the record's,
 * a course is drawn only from a clean figure, and every answer in the guide
 * is short, in words, and the record's own.
 */
import { beforeAll, describe, expect, it } from "vitest";
import { getAllTreatmentSlugs, loadTreatment } from "@/lib/comparison/treatment-loader";
import { buildTreatmentExperience } from "@/domains/treatments/experience/model";
import type { TreatmentV3 } from "@/lib/schemas/treatment-v3";
import {
  boxedPlainOf,
  courseOf,
  groupedUses,
  participationOf,
  plain,
  providersOf,
  risksOf,
  treatmentKind,
} from "../treatment-visuals";
import {
  compareAnswer,
  contextLine,
  courseFigure,
  effectsAnswer,
  evidenceAnswer,
  firstOf,
  happensAnswer,
  highlightSentence,
  ledeOf,
  rhythmAnswer,
  risksAnswer,
  safetyOf,
  splitBoxed,
  usesAnswer,
} from "../treatment-guide";

const BAD = /\b(undefined|null|NaN)\b|\[object Object\]/;
const RAW_KEY = /\b[a-z]+_[a-z_]+\b/;
const records: TreatmentV3[] = [];
const source = new Map<string, string>();
const norm = (s: string) => plain(s).toLowerCase().replace(/[“”"’']/g, "").replace(/\s+/g, " ");

beforeAll(async () => {
  for (const slug of getAllTreatmentSlugs()) {
    const t = await loadTreatment(slug);
    if (!t) continue;
    records.push(t);
    source.set(t.identity.slug, norm(JSON.stringify(t).replace(/\\n/g, " ").replace(/\\"/g, '"')));
  }
}, 120_000);

const bySlug = (slug: string) => records.find((r) => r.identity.slug === slug)!;

describe("the opening", () => {
  it("gives every treatment a lede in the record's own sentences", () => {
    for (const t of records) {
      const lede = ledeOf(t);
      expect(lede, t.identity.slug).toBeTruthy();
      expect(lede!, t.identity.slug).not.toMatch(BAD);
      const text = source.get(t.identity.slug)!;
      for (const s of lede!.split(/(?<=[.!?])\s+/)) expect(text.includes(norm(s).replace(/\.$/, "")), `${t.identity.slug}: "${s}"`).toBe(true);
    }
  });

  it("does not restate sertraline's title, brand, class and uses, nor its boxed warning, under its title", () => {
    const lede = ledeOf(bySlug("sertraline-zoloft"))!;
    expect(lede).not.toMatch(/^Sertraline \(Zoloft\) is/);
    expect(lede).not.toMatch(/suicid/i);
    expect(lede).toMatch(/weeks/);
  });

  it("never opens with a sentence that leans on a missing one, nor drops the only sentence saying what it is", () => {
    for (const t of records) expect(ledeOf(t) ?? "", t.identity.slug).not.toMatch(/^(But|And|However|So|Yet)\b/);
    // "It can also…" adds to a sentence the lede left out (methylphenidate opened on side effects alone).
    for (const t of records) expect(ledeOf(t) ?? "", t.identity.slug).not.toMatch(/^(?:\S+\s+){0,3}also\b(?!\s+(?:known|called|sold|marketed)\b)/i);
    expect(ledeOf(bySlug("methylphenidate-ritalin-concerta")) ?? "").not.toMatch(/^It can also/);
    // Clozapine's lede does not restate its neutropenia warning, nor do its named serious risks.
    const cloz = bySlug("clozapine-clozaril");
    const x = buildTreatmentExperience(cloz);
    expect(ledeOf(cloz, true, boxedPlainOf(x)) ?? "").not.toMatch(/white blood cells/);
    for (const h of safetyOf(cloz, x).highlights) expect(h).not.toMatch(/white blood cells|myocarditis|^seizures/i);
    // Etizolam has no class line, so its opening sentence is what says what it is.
    expect(ledeOf(bySlug("etizolam"))).toMatch(/^Etizolam is/);
  });

  it("keeps a therapy's own definition", () => {
    expect(ledeOf(bySlug("cognitive-behavioral-therapy"))).toMatch(/^A widely used, research-backed talk therapy/);
  });

  it("writes the context line in words", () => {
    for (const t of records) for (const bit of contextLine(t)) {
      expect(bit, t.identity.slug).not.toMatch(BAD);
      expect(bit, t.identity.slug).not.toMatch(RAW_KEY);
    }
    expect(contextLine(bySlug("sertraline-zoloft"))).toEqual(["Zoloft", "SSRI antidepressant", "Prescription", "Generic available"]);
  });
});

describe("what deserves attention first", () => {
  it("keeps every word of every boxed warning, each warning on its own line", () => {
    let several = 0;
    for (const t of records) {
      const x = buildTreatmentExperience(t);
      const plainText = boxedPlainOf(x);
      const s = safetyOf(t, x);
      if (!plainText) {
        expect(s.boxed, t.identity.slug).toEqual([]);
        continue;
      }
      expect(s.boxed.join(" "), t.identity.slug).toBe(plainText.replace(/\s+/g, " ").trim());
      if (s.boxed.length > 1) several++;
    }
    expect(several).toBeGreaterThanOrEqual(8);
  });

  it("lists an antipsychotic's two boxed warnings separately", () => {
    const t = bySlug("aripiprazole-abilify");
    const s = safetyOf(t, buildTreatmentExperience(t));
    expect(s.boxed).toHaveLength(2);
    expect(s.boxed[0]).toMatch(/dementia-related psychosis/);
    expect(s.boxed[1]).toMatch(/suicidal thoughts/);
    expect(splitBoxed("Can cause a rare but serious skin reaction. Call your prescriber about any new rash. Can rarely cause a dangerous blood disorder, so blood tests are needed.")).toHaveLength(2);
    // A warning worded unlike the others still stands on its own line.
    expect(splitBoxed("Can be misused. Must never be given to someone who is intoxicated with alcohol, or without their full knowledge.")).toHaveLength(2);
    // Clozapine's label carries five boxed warnings; each is its own line.
    const cloz = bySlug("clozapine-clozaril");
    expect(safetyOf(cloz, buildTreatmentExperience(cloz)).boxed.length).toBeGreaterThanOrEqual(5);
  });

  it("names only serious risks the record holds, and none a boxed warning already states", () => {
    for (const t of records) {
      const x = buildTreatmentExperience(t);
      const s = safetyOf(t, x);
      expect(s.highlights.length, t.identity.slug).toBeLessThanOrEqual(3);
      const heads = s.serious.map((w) => w.headline);
      for (const h of s.highlights) {
        expect(heads.some((head) => head.startsWith(h)), `${t.identity.slug}: ${h}`).toBe(true);
        if (s.boxed.some((b) => /suicid/i.test(b))) expect(h, t.identity.slug).not.toMatch(/suicid/i);
      }
      const line = highlightSentence(s.highlights);
      if (line) expect(line, t.identity.slug).not.toMatch(BAD);
    }
    const t = bySlug("sertraline-zoloft");
    expect(highlightSentence(safetyOf(t, buildTreatmentExperience(t)).highlights)).toBe("Serious risks include serotonin syndrome, mania/hypomania and severe low blood sodium.");
  });
});

describe("what a course is like", () => {
  it("draws a course only from a clean figure in the record's words", () => {
    let drawn = 0;
    for (const t of records) {
      const f = courseFigure(courseOf(t));
      if (!f) continue;
      drawn++;
      expect(f.low, t.identity.slug).toBeGreaterThanOrEqual(1);
      expect(f.high, t.identity.slug).toBeGreaterThanOrEqual(f.low);
      expect(source.get(t.identity.slug)!.includes(norm(f.text)), `${t.identity.slug}: ${f.text}`).toBe(true);
    }
    expect(drawn).toBeGreaterThan(100);
  });

  it("counts CBT in sessions, TMS in weeks and ECT in treatments", () => {
    expect(courseFigure(courseOf(bySlug("cognitive-behavioral-therapy")))).toMatchObject({ unit: "session", low: 12, high: 20 });
    expect(courseFigure(courseOf(bySlug("transcranial-magnetic-stimulation")))).toMatchObject({ unit: "week", low: 4, high: 6 });
    expect(courseFigure(courseOf(bySlug("electroconvulsive-therapy")))).toMatchObject({ unit: "session", low: 6, high: 12 });
  });
});

describe("the guide's answers", () => {
  it("answers every pathway in a few words from the record, or not at all", () => {
    for (const t of records) {
      const x = buildTreatmentExperience(t);
      const kind = treatmentKind(t);
      const risks = risksOf(t, x);
      const course = courseOf(t);
      const participation = participationOf(t);
      const answers = [
        usesAnswer(groupedUses(x, kind), kind),
        effectsAnswer(x.sideEffects),
        risksAnswer(safetyOf(t, x), risks.doNotCombine),
        rhythmAnswer(course),
        happensAnswer(null, course),
        firstOf(participation?.between ?? []),
        firstOf(providersOf(t)?.practitioners ?? []),
        evidenceAnswer((t.clinical_profile?.evidence as { overall_level?: string } | undefined)?.overall_level ?? null),
      ];
      for (const a of answers) {
        if (a === null) continue;
        expect(a, t.identity.slug).not.toMatch(BAD);
        expect(a, t.identity.slug).not.toMatch(RAW_KEY);
        expect(a.length, `${t.identity.slug}: ${a}`).toBeLessThanOrEqual(160);
        expect(a.endsWith("…"), t.identity.slug).toBe(false);
      }
    }
  });

  it("says approval only where the record flags it", () => {
    for (const t of records) {
      const kind = treatmentKind(t);
      const g = groupedUses(buildTreatmentExperience(t), kind);
      const a = usesAnswer(g, kind) ?? "";
      if (/FDA-approved/.test(a)) expect(g.approved, t.identity.slug).toBe(true);
      if (kind !== "medication" && kind !== "procedure") expect(a, t.identity.slug).not.toMatch(/FDA/);
    }
    const t = bySlug("sertraline-zoloft");
    expect(usesAnswer(groupedUses(buildTreatmentExperience(t), "medication"), "medication")).toBe("FDA-approved for 6 conditions; 4 off-label");
  });

  it("reads sertraline's guide in plain answers", () => {
    const t = bySlug("sertraline-zoloft");
    const x = buildTreatmentExperience(t);
    expect(effectsAnswer(x.sideEffects)).toBe("Nausea, diarrhea and insomnia");
    expect(risksAnswer(safetyOf(t, x), [])).toBe("Boxed warning · 7 serious risks");
    expect(compareAnswer(["Escitalopram", "Bupropion", "Fluoxetine"], 8)).toBe("Beside escitalopram, bupropion and 1 more");
    expect(compareAnswer(["Cognitive Behavioral Therapy for Insomnia", "Daridorexant"], null)).toBe("Beside cognitive behavioral therapy for insomnia and daridorexant");
    expect(compareAnswer([], 28)).toBe("Beside 28 others in its family");
  });
});
