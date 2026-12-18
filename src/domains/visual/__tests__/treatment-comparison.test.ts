/**
 * The decision-first treatment comparison: every cell says what it is, no
 * value is scored or ranked, and a statement of what the treatments share is
 * made only when it is true of all of them.
 */
import { describe, expect, it } from "vitest";
import { loadTreatment } from "@/lib/comparison/treatment-loader";
import type { TreatmentV3 } from "@/lib/schemas/treatment-v3";
import { compareTreatments } from "../treatment-comparison";

const BAD = /\b(undefined|null|NaN)\b|\[object Object\]/;
const WINNER = /\b(winner|better choice|best choice|the best|superior|wins?)\b/i;

async function records(slugs: string[]): Promise<TreatmentV3[]> {
  return (await Promise.all(slugs.map((s) => loadTreatment(s)))).filter((r): r is TreatmentV3 => r !== null);
}

const PAIRS = [
  ["escitalopram-lexapro", "sertraline-zoloft"],
  ["cognitive-behavioral-therapy", "sertraline-zoloft"],
  ["cognitive-behavioral-therapy", "dialectical-behavior-therapy"],
  ["dextroamphetamine-amphetamine-adderall", "lisdexamfetamine-vyvanse", "atomoxetine-strattera"],
  ["sertraline-zoloft", "cognitive-behavioral-therapy", "transcranial-magnetic-stimulation"],
  ["lithium-lithobid", "etizolam"],
];

describe("treatment comparison", () => {
  it("states every cell on the five decision dimensions, with no score or winner", async () => {
    for (const pair of PAIRS) {
      const recs = await records(pair);
      expect(recs.length, pair.join(",")).toBe(pair.length);
      const m = compareTreatments(recs);
      expect(m.rows.map((r) => r.id)).toEqual(["uses", "timing", "effects", "risks", "taken"]);
      for (const r of m.rows) {
        expect(r.cells.length, `${pair} ${r.id}`).toBe(pair.length);
        for (const c of r.cells) {
          const shown = [c.label, c.text, c.emptyText, ...c.items.map((i) => `${i.text} ${i.note ?? ""}`)].filter(Boolean).join(" ");
          expect(shown.trim().length, `${pair} ${r.id}`).toBeGreaterThan(0);
          expect(shown, `${pair} ${r.id}`).not.toMatch(BAD);
          expect(shown, `${pair} ${r.id}`).not.toMatch(WINNER);
        }
      }
      for (const s of [m.usesSummary ?? "", ...m.shared]) {
        expect(s).not.toMatch(BAD);
        expect(s).not.toMatch(WINNER);
      }
    }
  });

  it("says what escitalopram and sertraline share, and only that", async () => {
    const m = compareTreatments(await records(["escitalopram-lexapro", "sertraline-zoloft"]));
    expect(m.usesSummary).toMatch(/^Both are FDA-approved for major depressive disorder\./);
    expect(m.usesSummary).toMatch(/Only sertraline is approved for/);
    expect(m.shared).toContain("Both are SSRI antidepressants.");
    // Marked "in common" only where both records list it.
    const uses = m.rows.find((r) => r.id === "uses")!;
    const sharedA = uses.cells[0].items.filter((i) => i.shared).map((i) => i.text);
    const sharedB = uses.cells[1].items.filter((i) => i.shared).map((i) => i.text);
    expect(sharedA).toEqual(["Major depressive disorder"]);
    expect(sharedB).toEqual(["Major depressive disorder"]);
  });

  it("calls a use FDA-approved only where the record flags it, and never claims a use a record warns against", async () => {
    const recs = await records(["quetiapine-seroquel", "aripiprazole-abilify"]);
    const m = compareTreatments(recs);
    expect(m.usesSummary ?? "").not.toMatch(/dementia/i);
    const uses = m.rows.find((r) => r.id === "uses")!;
    uses.cells.forEach((cell, i) => {
      if (cell.label !== "FDA-approved for") return;
      const flagged = (recs[i].clinical_profile?.indications?.primary ?? []).concat(recs[i].clinical_profile?.indications?.secondary ?? []).filter((c) => c.fda_approved).length;
      expect(cell.items.length).toBeLessThanOrEqual(flagged);
    });
    // Both carry the antipsychotic and the antidepressant boxed warnings, said once each, marked in common.
    const risks = m.rows.find((r) => r.id === "risks")!;
    for (const cell of risks.cells) {
      const boxed = cell.items.find((i) => i.text.startsWith("Boxed warning"));
      expect(boxed?.text).toMatch(/dementia-related psychosis.*suicidal thoughts/);
      expect(boxed?.shared).toBe(true);
      expect(cell.items.filter((i) => /suicid/i.test(i.text))).toHaveLength(1);
    }
  });

  it("sets side-effect rates side by side only when the records state them the same way", async () => {
    const m = compareTreatments(await records(["escitalopram-lexapro", "sertraline-zoloft"]));
    const effects = m.rows.find((r) => r.id === "effects")!;
    const notes = effects.cells.flatMap((c) => c.items.map((i) => i.note).filter(Boolean));
    if (m.effectsNote?.startsWith("The records state how often")) expect(notes).toEqual([]);
    else expect(notes.every((n) => /in 100/.test(n!)) || notes.every((n) => !/in 100/.test(n!))).toBe(true);
  });

  it("never calls a therapy FDA-approved", async () => {
    const m = compareTreatments(await records(["cognitive-behavioral-therapy", "sertraline-zoloft"]));
    const uses = m.rows.find((r) => r.id === "uses")!;
    expect(uses.cells[0].label).toBe("Commonly used for");
    expect(uses.cells[1].label).toBe("FDA-approved for");
    expect(m.usesSummary).toMatch(/^Both are used for/);
  });
});
