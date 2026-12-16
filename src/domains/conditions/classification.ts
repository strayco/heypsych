/**
 * Diagnostic classification codes, read one way everywhere.
 *
 * Condition records hold their ICD code in `metadata.icd10_code`. The codes
 * are US ICD-10-CM codes (the DSM-5 crosswalk: F40.00, F50.81 and F90.0 mean
 * different things, or nothing, in the WHO's ICD-10), so they are labelled
 * ICD-10-CM. Some records hold a sentence or one code per type ("F32.x
 * (single episode), F33.x (recurrent)"); this reads the valid codes out of
 * any of those shapes, so structured data only ever carries real codes and a
 * reader still sees the record's own wording.
 *
 * Every consumer (page display, JSON-LD MedicalCode, metadata keywords,
 * Markdown export) goes through `classificationOf`; nothing else parses the
 * field. Checked across every record in `__tests__/classification.test.ts`.
 */

export const ICD_SYSTEM = "ICD-10-CM";

export interface Classification {
  /** Valid ICD-10-CM codes the record gives, in its order ("F32.x" reads as the category "F32"). */
  codes: string[];
  /** The record's own wording, for people: "F32.x (single episode), F33.x (recurrent)". */
  text: string | null;
  /** A DSM-5 code when the record gives a single valid one (DSM-5 listed ICD-9-CM codes such as 314.00). */
  dsm5: string | null;
}

const CODE = /\b([A-TV-Z][0-9]{2})(?:\.([0-9A-Z]{1,4}|[xX]{1,4}|[0-9A-Z]*[xX]+))?\b/g;

function textOf(value: unknown): string | null {
  if (typeof value === "string") return value.trim() || null;
  if (value && typeof value === "object" && !Array.isArray(value)) {
    const parts = Object.entries(value as Record<string, unknown>)
      .filter(([, v]) => typeof v === "string" && v.trim())
      .map(([k, v]) => `${k.replace(/_/g, " ")}: ${String(v).trim()}`);
    return parts.length ? parts.join("; ") : null;
  }
  return null;
}

export function icdCodes(value: unknown): string[] {
  const text = textOf(value);
  if (!text) return [];
  const out: string[] = [];
  for (const m of text.matchAll(CODE)) {
    const [, category, rest] = m;
    // A wildcard ("F31.x", "F93.0x") stands for the category or the coded stem before it.
    const stem = rest ? rest.replace(/[xX]+$/, "") : "";
    const code = stem ? `${category}.${stem}` : category;
    if (!out.includes(code)) out.push(code);
  }
  return out;
}

export function classificationOf(metadata: Record<string, unknown> | undefined | null): Classification {
  const m = metadata ?? {};
  const dsm = typeof m.dsm5_code === "string" && /^\d{3}\.\d{1,2}$|^F\d{2}(\.[0-9A-Z]{1,4})?$/.test(m.dsm5_code.trim()) ? m.dsm5_code.trim() : null;
  return { codes: icdCodes(m.icd10_code), text: textOf(m.icd10_code), dsm5: dsm };
}

/** "ICD-10-CM F90" for a fact line, or null. */
export function classificationFact(c: Classification): string | null {
  if (c.codes.length === 0) return null;
  return `${ICD_SYSTEM} ${c.codes.join(", ")}`;
}
