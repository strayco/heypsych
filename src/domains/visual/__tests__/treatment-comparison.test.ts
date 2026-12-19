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
      for (const r of m.rows) for (const line of r.both) {
        const shown = [line.label, line.text, ...line.items.map((i) => i.text)].filter(Boolean).join(" ");
        expect(shown, `${pair} ${r.id} shared`).not.toMatch(BAD);
        expect(shown, `${pair} ${r.id} shared`).not.toMatch(WINNER);
      }
      for (const s of [m.usesSummary ?? "", m.sharedClass ?? "", ...m.shared]) {
        expect(s).not.toMatch(BAD);
        expect(s).not.toMatch(WINNER);
      }
    }
  });

  it("says what escitalopram and sertraline share, and only that", async () => {
    const m = compareTreatments(await records(["escitalopram-lexapro", "sertraline-zoloft"]));
    expect(m.usesSummary).toMatch(/^Both are FDA-approved for major depressive disorder\./);
    expect(m.usesSummary).toMatch(/Only sertraline is approved for/);
    expect(m.sharedClass).toBe("Both are SSRI antidepressants.");
    expect(m.shared).toEqual(["Both are available as generics.", "Both need a prescription."]);
    // A use both records list is said once, across them; each column keeps only what differs.
    const uses = m.rows.find((r) => r.id === "uses")!;
    expect(uses.both.map((b) => b.label)).toEqual(["Both FDA-approved for"]);
    expect(uses.both[0].items.map((i) => i.text)).toEqual(["Major depressive disorder"]);
    for (const cell of uses.cells) expect(cell.items.map((i) => i.text)).not.toContain("Major depressive disorder");
    expect(uses.cells[0].items.map((i) => i.text)).toEqual(["Generalized anxiety disorder"]);
    // Both are taken by mouth once daily: said once.
    const taken = m.rows.find((r) => r.id === "taken")!;
    expect(taken.allSame).toBe(true);
    expect(taken.both[0].text).toBe("By mouth, once daily");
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
    // Both carry the antipsychotic and the antidepressant boxed warnings: a shared safety fact, said once across them,
    // and never repeated in either column.
    const risks = m.rows.find((r) => r.id === "risks")!;
    expect(risks.both).toHaveLength(1);
    expect(risks.both[0].tone).toBe("caution");
    expect(risks.both[0].text).toMatch(/dementia-related psychosis.*suicidal thoughts/);
    for (const cell of risks.cells) {
      expect(cell.items.find((i) => i.text.startsWith("Boxed warning"))).toBeUndefined();
      expect(cell.items.filter((i) => /suicid/i.test(i.text))).toHaveLength(0);
    }
  });

  it("keeps a boxed warning in its own column when only one treatment carries it", async () => {
    const m = compareTreatments(await records(["sertraline-zoloft", "cognitive-behavioral-therapy"]));
    const risks = m.rows.find((r) => r.id === "risks")!;
    expect(risks.both).toEqual([]);
    expect(risks.cells[0].items[0].text).toMatch(/^Boxed warning: In people under 25/);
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
    expect(uses.cells[0].label).toMatch(/^(Also c|C)ommonly used for$/);
    expect(uses.cells[1].label).toMatch(/FDA-approved for$/);
    // A use sertraline is approved for and CBT is used for is shared as a use, never as an approval.
    for (const line of uses.both) expect(line.label).not.toMatch(/FDA/);
    expect(m.usesSummary).toMatch(/^Both are used for/);
  });
});
