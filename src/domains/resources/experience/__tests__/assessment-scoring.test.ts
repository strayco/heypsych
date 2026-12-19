/**
 * The assessments' scoring, checked against their own records: every engine
 * runs on every record, totals are the plain sum the questionnaires define
 * (unchanged from before), each band is the record's band for that total,
 * and PHQ-9 item 9 raises the crisis alert whenever it is answered above
 * "Not at all", whatever the total.
 */

import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { engines } from "@/lib/assessments/engines";
import { compute as asrsCustom } from "@/lib/assessments/engines/asrs-custom";
import { compute as assistWhoV3 } from "@/lib/assessments/engines/assist-who-v3";

type Rec = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

// engines.ts loads these two with require(), which the bundler resolves and
// Node's test runner does not; the same functions, imported directly.
const DIRECT: Record<string, (r: Rec, a: Record<string, number>) => ReturnType<(typeof engines)[string]>> = {
  asrs_custom: asrsCustom,
  assist_who_v3: assistWhoV3,
};

const DIR = path.join(process.cwd(), "data/resources/assessments-screeners");
const load = (slug: string): Rec => JSON.parse(fs.readFileSync(path.join(DIR, `${slug}.json`), "utf8"));
const all = fs.readdirSync(DIR).filter((f) => f.endsWith(".json")).map((f) => load(f.replace(/\.json$/, "")));

const items = (r: Rec): Rec[] => (Array.isArray(r.items) ? r.items : Array.isArray(r.questions) ? r.questions : []);
const keyOf = (q: Rec, i: number) => q.id || `q${i + 1}`;
const optionsFor = (r: Rec, q: Rec): { value: number }[] => (Array.isArray(r.response_options) ? r.response_options : r.response_options?.[q.response_set ?? "default"] ?? []);
const run = (r: Rec, answers: Record<string, number>) => {
  const key = r.scoring?.engine || "sum";
  return (DIRECT[key] ?? engines[key])(r, answers);
};

/** A seeded generator, so a failure names the same answers every run. */
function random(seed: number) {
  let s = seed;
  return () => ((s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296);
}

/** The band a record publishes for a total ("0-4": "Minimal", …). */
function bandFor(r: Rec, total: number): string | undefined {
  const bands = r.scoring?.rules?.severity?.bands as Record<string, string> | undefined;
  for (const [range, label] of Object.entries(bands ?? {})) {
    const [lo, hi] = range.split("-").map(Number);
    if (total >= lo && total <= hi) return label;
  }
  return undefined;
}

describe("every assessment record", () => {
  for (const r of all) {
    it(`${r.slug}: scores empty, lowest, highest and random answers without failing`, () => {
      const qs = items(r);
      expect(qs.length).toBeGreaterThan(0);
      const lowest = Object.fromEntries(qs.map((q, i) => [keyOf(q, i), Math.min(...optionsFor(r, q).map((o) => o.value))]));
      const highest = Object.fromEntries(qs.map((q, i) => [keyOf(q, i), Math.max(...optionsFor(r, q).map((o) => o.value))]));
      for (const answers of [{}, lowest, highest]) {
        const result = run(r, answers);
        expect(Number.isFinite(result.score)).toBe(true);
        expect(result.max).toBeGreaterThan(0);
      }
      const next = random(7);
      for (let n = 0; n < 50; n++) {
        const answers = Object.fromEntries(qs.map((q, i) => {
          const opts = optionsFor(r, q);
          return [keyOf(q, i), opts[Math.floor(next() * opts.length)].value];
        }));
        expect(Number.isFinite(run(r, answers).score)).toBe(true);
      }
    });
  }
});

describe("sum-with-bands questionnaires (PHQ-9, GAD-7)", () => {
  const banded = all.filter((r) => r.scoring?.engine === "sum_with_bands");

  it("covers PHQ-9 and GAD-7", () => {
    expect(banded.map((r) => r.slug).sort()).toEqual(["gad-7", "phq-9"]);
  });

  for (const r of banded) {
    const qs = items(r);
    it(`${r.slug}: the total is the plain sum of the answers and the maximum is 3 per item, as before`, () => {
      const next = random(11);
      for (let n = 0; n < 300; n++) {
        const answers = Object.fromEntries(qs.map((q, i) => [keyOf(q, i), Math.floor(next() * 4)]));
        const sum = Object.values(answers).reduce((s, v) => s + v, 0);
        const result = run(r, answers);
        expect(result.score).toBe(sum);
        expect(result.max).toBe(qs.length * 3);
      }
    });

    it(`${r.slug}: names the record's band for every possible total`, () => {
      for (let total = 0; total <= qs.length * 3; total++) {
        // Fill items from the first, 3 at a time, to reach the total.
        let left = total;
        const answers = Object.fromEntries(qs.map((q, i) => {
          const v = Math.min(3, left);
          left -= v;
          return [keyOf(q, i), v];
        }));
        const result = run(r, answers);
        expect(result.details?.band, `${r.slug} total ${total}`).toBe(bandFor(r, total));
      }
    });
  }

  it("PHQ-9: item 9 above “Not at all” raises the crisis alert at any total; otherwise none", () => {
    const r = load("phq-9");
    const zeros = Object.fromEntries(items(r).map((q, i) => [keyOf(q, i), 0]));
    expect(run(r, zeros).alerts ?? []).toEqual([]);
    expect(run(r, { ...zeros, q1: 3, q2: 3, q3: 3 }).alerts ?? []).toEqual([]);
    for (const value of [1, 2, 3]) {
      const alerts = run(r, { ...zeros, q9: value }).alerts ?? [];
      expect(alerts.some((a) => a.severity === "critical" && a.action === "show_crisis_resources"), `q9 = ${value}`).toBe(true);
    }
    // Answered on its own, before the rest: the alert is there as soon as the answer is.
    expect((run(r, { q9: 1 }).alerts ?? []).some((a) => a.action === "show_crisis_resources")).toBe(true);
  });

  it("explains each band neutrally: no diagnosis, no treatment advice, no risk determination", () => {
    for (const slug of ["phq-9", "gad-7"]) {
      const record = JSON.parse(fs.readFileSync(path.join(process.cwd(), "data/resources/assessments-screeners", `${slug}.json`), "utf8"));
      for (const text of Object.values(record.clinical_interpretations as Record<string, string>)) {
        expect(text, slug).toMatch(/not a diagnosis/);
        expect(text, slug).not.toMatch(/recommend|medication|treatment|therapy|indicates|requires|intervention/i);
      }
    }
  });
});
