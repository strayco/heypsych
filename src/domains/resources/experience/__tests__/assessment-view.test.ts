/**
 * The assessment page model on every assessment record: the questions are
 * the engine's own (same answer keys), only a self-harm item is marked for
 * crisis resources (PHQ-9 item 9; ASSIST's notes are instructions, not
 * alerts), what it screens for links to a real condition page, and nothing
 * reads "undefined".
 */

import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { buildAssessmentShell } from "../assessment";

type Rec = Record<string, unknown>;
const DIR = path.join(process.cwd(), "data/resources/assessments-screeners");
const records: Rec[] = fs
  .readdirSync(DIR)
  .filter((f) => f.endsWith(".json"))
  .map((f) => JSON.parse(fs.readFileSync(path.join(DIR, f), "utf8")));
const lookup = (slug: string) => (fs.existsSync(path.join(process.cwd(), "data/conditions")) ? { name: slug, href: `/conditions/${slug}` } : null);

describe("assessment page model, on every record", () => {
  it("frames every questionnaire with its own questions and keys", () => {
    expect(records.length).toBeGreaterThanOrEqual(4);
    for (const r of records) {
      const view = buildAssessmentShell(r, lookup)!;
      expect(view, String(r.slug)).not.toBeNull();
      const items = (Array.isArray(r.items) ? r.items : r.questions) as Rec[];
      expect(view.items.map((i) => i.key)).toEqual(items.map((q, i) => (q.id as string) || `q${i + 1}`));
      expect(view.items.every((i) => i.text.length > 0), String(r.slug)).toBe(true);
      expect(JSON.stringify(view), String(r.slug)).not.toMatch(/\b(undefined|NaN)\b|\[object Object\]/);
      for (const ref of view.references) if (ref.href) expect(ref.href, String(r.slug)).toMatch(/^https:\/\//);
    }
  });

  it("marks only a self-harm item for crisis resources", () => {
    const bySlug = Object.fromEntries(records.map((r) => [r.slug, buildAssessmentShell(r, lookup)!]));
    expect(bySlug["phq-9"].safetyItems).toEqual(["q9"]);
    for (const slug of ["gad-7", "asrs-v1-1", "assist-v3"]) expect(bySlug[slug].safetyItems, slug).toEqual([]);
    // ASSIST's item notes are instructions, shown with the question, not alerts.
    expect(bySlug["assist-v3"].items.find((i) => i.key === "q1")?.note).toMatch(/non-medical use/);
  });

  it("says what it screens for only where a condition page exists", () => {
    const phq = records.find((r) => r.slug === "phq-9")!;
    expect(buildAssessmentShell(phq, () => null)!.screensFor).toEqual([]);
    expect(buildAssessmentShell(phq, (slug) => ({ name: "Major Depressive Disorder", href: `/conditions/${slug}` }))!.screensFor).toEqual([{ slug: "major-depressive-disorder", name: "Major Depressive Disorder", href: "/conditions/major-depressive-disorder" }]);
  });
});
