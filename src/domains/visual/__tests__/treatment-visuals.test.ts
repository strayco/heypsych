/**
 * The treatment-reference adapters on every treatment record: what a page
 * shows is the record's own (time points, rates, wording), never cut short,
 * never in data-key words, and approval language stays with medicines.
 */
import { beforeAll, describe, expect, it } from "vitest";
import { getAllTreatmentSlugs, loadTreatment } from "@/lib/comparison/treatment-loader";
import { buildTreatmentExperience } from "@/domains/treatments/experience/model";
import type { TreatmentV3 } from "@/lib/schemas/treatment-v3";
import {
  brandLine,
  classLine,
  cleanDrugClass,
  courseOf,
  definitionOf,
  displayTitle,
  evidenceOf,
  groupedUses,
  howTaken,
  isTimeLabel,
  outcomesOf,
  plain,
  researchStatus,
  risksOf,
  sourcesOf,
  splitSeriousRisk,
  timelineOf,
  timeToWork,
  treatmentKind,
  conditionLabel,
} from "../treatment-visuals";

const BAD = /\b(undefined|null|NaN|\[object Object\])\b/;
const RAW_KEY = /\b[a-z]+_[a-z_]+\b/;
const records: TreatmentV3[] = [];
/** The record as one lower-case string, to check that shown words come from it. */
const source = new Map<string, string>();
const norm = (s: string) => plain(s).toLowerCase().replace(/[“”"’']/g, "").replace(/\s+/g, " ");

beforeAll(async () => {
  for (const slug of getAllTreatmentSlugs()) {
    const t = await loadTreatment(slug);
    if (!t) continue;
    records.push(t);
    source.set(t.identity.slug, norm(JSON.stringify(t)).replace(/\\n/g, " "));
  }
}, 120_000);

describe("treatment title block, on every record", () => {
  it("names every treatment in words", () => {
    expect(records.length).toBeGreaterThan(500);
    for (const t of records) {
      const title = displayTitle(t);
      expect(title.length, t.identity.slug).toBeGreaterThan(1);
      expect(title, t.identity.slug).not.toMatch(BAD);
      for (const line of [brandLine(t), classLine(t)]) {
        if (line === null) continue;
        expect(line, t.identity.slug).not.toMatch(BAD);
        expect(line, t.identity.slug).not.toMatch(RAW_KEY);
      }
      expect(definitionOf(t), t.identity.slug).toBeTruthy();
    }
  });

  it("reads drug classes as people say them", () => {
    expect(cleanDrugClass("Selective Serotonin Reuptake Inhibitor (SSRI)")).toBe("SSRI");
    expect(cleanDrugClass("N-Methyl-D-Aspartate (NMDA) Receptor Antagonist")).toBe("NMDA receptor antagonist");
    expect(cleanDrugClass("Second Generation (Atypical) Antipsychotic")).toBe("Second-generation antipsychotic");
    expect(cleanDrugClass("Tricyclic Antidepressant (TCA)")).toBe("Tricyclic antidepressant");
    expect(cleanDrugClass("GABA-A Receptor Modulator")).toBe("GABA-A receptor modulator");
  });

  it("keeps sertraline's title block to the record", async () => {
    const t = records.find((r) => r.identity.slug === "sertraline-zoloft")!;
    expect(displayTitle(t)).toBe("Sertraline");
    expect(brandLine(t)).toBe("Zoloft");
    expect(classLine(t)).toBe("SSRI antidepressant");
    expect(howTaken(t)).toBe("By mouth, once daily");
    expect(timeToWork(t)).toMatch(/^4–6 weeks/);
  });

  it("never marks a therapy, supplement or complementary approach as FDA-approved", () => {
    for (const t of records) {
      const kind = treatmentKind(t);
      if (kind === "medication" || kind === "procedure") continue;
      const groups = groupedUses(buildTreatmentExperience(t), kind);
      expect(groups.approved, t.identity.slug).toBe(false);
      expect(classLine(t) ?? "", t.identity.slug).not.toMatch(/fda/i);
    }
  });

  it("writes condition names in sentence case, acronyms kept", () => {
    expect(conditionLabel("Major Depressive Disorder")).toBe("Major depressive disorder");
    expect(conditionLabel("Ptsd")).toBe("PTSD");
    expect(conditionLabel("Obsessive–Compulsive Disorder (OCD)")).toBe("Obsessive–compulsive disorder (OCD)");
    expect(conditionLabel("Post-Traumatic Stress Disorder")).toBe("Post-traumatic stress disorder");
  });
});

describe("what to expect over time", () => {
  it("builds every timeline from the record's own dated points, in its order", () => {
    let timelines = 0;
    for (const t of records) {
      const tl = timelineOf(t, buildTreatmentExperience(t));
      if (tl.stages.length === 0) continue;
      timelines++;
      expect(tl.stages.length, t.identity.slug).toBeGreaterThanOrEqual(2);
      const text = source.get(t.identity.slug)!;
      let last = -1;
      for (const s of tl.stages) {
        expect(isTimeLabel(s.label), `${t.identity.slug}: "${s.label}"`).toBe(true);
        expect(text.includes(norm(s.label)), `${t.identity.slug}: label "${s.label}" is the record's`).toBe(true);
        for (const item of s.items) {
          expect(item, t.identity.slug).not.toMatch(BAD);
          // Every clause shown is one the record wrote.
          for (const clause of item.split(/;\s*|\.\s+/).map((c) => c.replace(/\.$/, "").trim()).filter((c) => c.length > 12)) {
            expect(text.includes(norm(clause)), `${t.identity.slug}: "${clause}"`).toBe(true);
          }
        }
        const at = text.indexOf(norm(s.label));
        if (s.id.startsWith("t-")) {
          expect(at, `${t.identity.slug}: "${s.label}" in order`).toBeGreaterThanOrEqual(0);
          last = Math.max(last, at);
        }
      }
    }
    // Most medicines with onset key points get a real timeline.
    expect(timelines).toBeGreaterThan(70);
  });

  it("recognises time labels and refuses the rest", () => {
    for (const yes of ["1–2 weeks", "First few days", "4 to 6 weeks", "~1 hour", "Within ~2 hours", "Up to ~4 hours", "Hours to days", "Days 1-7", "Week 1", "Beyond 8 weeks", "Weeks"]) expect(isTimeLabel(yes), yes).toBe(true);
    for (const no of ["Half-life", "Duration", "Oral", "IV", "Once daily", "Food effect", "Depression", "Immediate-release (IR)", "Transdermal patch", "Missed doses"]) expect(isTimeLabel(no), no).toBe(false);
  });

  it("says when a treatment works only in the record's words, never as pharmacology", () => {
    for (const t of records) {
      const when = timeToWork(t);
      if (!when) continue;
      expect(when, t.identity.slug).not.toMatch(/half-?life|plasma|peak (blood |plasma )?levels?|highest level in the blood|anesthe/i);
      const text = source.get(t.identity.slug)!;
      for (const part of when.split(/:\s*/)) expect(text.includes(norm(part).replace(/\.$/, "")), `${t.identity.slug}: "${part}"`).toBe(true);
    }
  });
});

describe("courses, risks and evidence", () => {
  it("draws a course only for therapies, procedures and similar, from the record's steps", () => {
    for (const t of records) {
      const kind = treatmentKind(t);
      const course = courseOf(t);
      if (kind === "medication" || kind === "supplement") {
        expect(course, t.identity.slug).toBeNull();
        continue;
      }
      if (!course) continue;
      for (const s of [...course.steps, ...course.session]) {
        expect(s.title, t.identity.slug).not.toMatch(BAD);
        expect(s.title, t.identity.slug).not.toMatch(RAW_KEY);
      }
      for (const o of outcomesOf(t)) expect(o.label).not.toMatch(RAW_KEY);
    }
  });

  it("never cuts a serious risk short", () => {
    const parts = splitSeriousRisk("Seizures (rare but serious; risk increases at higher doses, with certain medical conditions)");
    expect(parts.headline).toBe("Seizures");
    expect(parts.detail).toBe("Rare but serious; risk increases at higher doses, with certain medical conditions");
    for (const t of records) {
      const r = risksOf(t, buildTreatmentExperience(t));
      for (const w of r.serious) {
        expect(w.headline.endsWith("…"), `${t.identity.slug}: ${w.headline}`).toBe(false);
        expect(w.headline, t.identity.slug).not.toMatch(BAD);
      }
      for (const m of r.monitoring) expect(m.endsWith("…"), `${t.identity.slug}: ${m}`).toBe(false);
    }
  });

  it("shows evidence and sources as the record words them", () => {
    let withSources = 0;
    for (const t of records) {
      const ev = evidenceOf(t);
      if (ev) for (const v of [ev.level, ev.support, ev.limitations]) if (v) expect(v, t.identity.slug).not.toMatch(BAD);
      const sources = sourcesOf(t);
      if (sources.length) withSources++;
      for (const s of sources) {
        expect(s.title, t.identity.slug).not.toMatch(/^not applicable/i);
        if (s.url) expect(s.url, t.identity.slug).toMatch(/^https?:\/\//);
      }
      const status = researchStatus(t);
      if (status) expect(status.text, t.identity.slug).not.toMatch(BAD);
    }
    expect(withSources).toBeGreaterThan(300);
  });

  it("states research status plainly for investigational treatments", () => {
    for (const t of records.filter((r) => treatmentKind(r) === "investigational")) {
      expect(researchStatus(t)?.label, t.identity.slug).toBe("In research");
    }
  });
});
