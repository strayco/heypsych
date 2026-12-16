/**
 * Diagnostic codes on every condition record, read one way: only valid
 * ICD-10-CM codes reach structured data, labelled ICD-10-CM; a condition that
 * covers several coded presentations is not coded as just one of them.
 */
import { describe, expect, it } from "vitest";
import { getAllLocal } from "@/lib/data/local-queries";
import { classificationOf, icdCodes, ICD_SYSTEM } from "../classification";
import { buildMedicalConditionSchema } from "@/lib/seo/schema-builders/medical-condition";

const conditions = getAllLocal().filter((e) => e.type === "condition");
const VALID = /^[A-TV-Z][0-9]{2}(\.[0-9A-Z]{1,4})?$/;

describe("diagnostic classification", () => {
  it("reads codes out of every shape the records use", () => {
    expect(icdCodes("F90")).toEqual(["F90"]);
    expect(icdCodes("F32.x (single episode), F33.x (recurrent)")).toEqual(["F32", "F33"]);
    expect(icdCodes("F50.01/F50.02")).toEqual(["F50.01", "F50.02"]);
    expect(icdCodes("F93.0 (child), F93.0x (adult)")).toEqual(["F93.0"]);
    expect(icdCodes({ use_disorder: "F10.1, F10.2", withdrawal: "F10.239" })).toEqual(["F10.1", "F10.2", "F10.239"]);
    expect(icdCodes("F1x.980 / TCode (varies by substance)")).toEqual([]);
  });

  it("gives every condition record only valid codes", () => {
    expect(conditions.length).toBeGreaterThan(100);
    for (const c of conditions) {
      const k = classificationOf(c.metadata as Record<string, unknown>);
      for (const code of k.codes) expect(code, `${c.slug}: ${code}`).toMatch(VALID);
    }
  });

  it("never codes a condition as one of its own presentations", () => {
    for (const c of conditions) {
      const content = (c.content ?? c.data ?? {}) as { content?: { specifiers?: Record<string, unknown> } };
      const specifiers = (content.content?.specifiers ?? {}) as Record<string, unknown>;
      const presentationCodes = new Set<string>();
      for (const v of Object.values(specifiers)) {
        if (!Array.isArray(v)) continue;
        for (const item of v) for (const code of icdCodes((item as { icd10_code?: unknown })?.icd10_code)) presentationCodes.add(code);
      }
      if (presentationCodes.size < 2) continue;
      const top = classificationOf(c.metadata as Record<string, unknown>).codes;
      expect(top.length === 1 && presentationCodes.has(top[0]), `${c.slug} is coded as one presentation (${top[0]})`).toBe(false);
    }
  });

  it("codes ADHD as the whole category, with no single DSM-5 code", () => {
    const adhd = conditions.find((c) => c.slug === "attention-deficit-hyperactivity-disorder");
    expect(adhd).toBeTruthy();
    const k = classificationOf(adhd!.metadata as Record<string, unknown>);
    expect(k.codes).toEqual(["F90"]);
    expect(k.dsm5).toBeNull();
    const schema = buildMedicalConditionSchema(adhd!);
    expect(schema.code).toEqual([expect.objectContaining({ codeValue: "F90", codingSystem: ICD_SYSTEM })]);
  });

  it("puts only real codes in structured data, even where a record holds a sentence", () => {
    const mdd = conditions.find((c) => c.slug === "major-depressive-disorder");
    expect(mdd).toBeTruthy();
    const codes = (buildMedicalConditionSchema(mdd!).code ?? []) as { codeValue: string; codingSystem: string }[];
    expect(codes.map((x) => x.codeValue)).toEqual(["F32", "F33"]);
    for (const x of codes) expect(x.codingSystem).toBe(ICD_SYSTEM);
  });
});
