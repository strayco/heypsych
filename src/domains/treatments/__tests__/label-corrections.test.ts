/**
 * Corrections made against current FDA labeling on 2026-12-18, each with a
 * quote validated on the label page (data/intelligence/research/
 * 2026-12-18-clinical-*). These keep them from regressing: a boxed warning
 * the label carries is never dropped again, and one it does not carry is
 * never shown.
 */
import { describe, expect, it } from "vitest";
import { loadTreatment } from "@/lib/comparison/treatment-loader";
import { buildTreatmentExperience } from "@/domains/treatments/experience/model";

async function experience(slug: string) {
  const t = await loadTreatment(slug);
  if (!t) throw new Error(`no record ${slug}`);
  return { t, x: buildTreatmentExperience(t) };
}

describe("boxed warnings match current labeling", () => {
  it("lithium and disulfiram carry their boxed warnings", async () => {
    expect((await experience("lithium-lithobid")).x.boxedWarning).toMatch(/^Lithium toxicity is closely related to serum lithium levels/);
    expect((await experience("disulfiram-antabuse")).x.boxedWarning).toMatch(/never be administered to a patient when he is in a state of alcohol intoxication/);
  });

  it("records carry every boxed warning on their label, not only some", async () => {
    const expected: Record<string, RegExp[]> = {
      "clozapine-clozaril": [/neutropenia/, /orthostatic hypotension/i, /seizures/i, /myocarditis/, /dementia-related psychosis/],
      "esketamine-spravato": [/sedation/, /dissociative/, /respiratory depression/, /abused and misused/, /REMS/, /suicidal/],
      "lurasidone-latuda": [/dementia-related psychosis/, /suicidal/],
      "loxapine-adasuve": [/bronchospasm/, /dementia-related psychosis/],
      "olanzapine-pamoate-zyprexa-relprevv": [/after each injection/, /dementia-related psychosis/],
      "promethazine-phenergan": [/younger than 2/, /gangrene/],
      "tranylcypromine-parnate": [/suicidal/, /tyramine/],
      "selegiline-emsam-zelapar": [/suicidal/, /less than 12 years/],
      "valproate-sodium": [/Hepatic failure/, /congenital malformations/, /pancreatitis/],
      "valproic-acid-depakene": [/Hepatic failure/, /congenital malformations/, /pancreatitis/],
      "methadone": [/addiction, abuse and misuse/, /QT/, /Accidental ingestion/, /Neonatal opioid withdrawal/, /cytochrome P450/, /42 CFR/],
      "amitriptyline-chlordiazepoxide-limbitrol": [/opioids/, /abuse, misuse, and addiction/, /physical dependence/, /suicidal/],
      "phenobarbital-sezaby": [/opioids/, /physical dependence/, /abuse, misuse, and addiction/],
      "midazolam-versed-nayzilam": [/opioids/, /abuse, misuse, and addiction/, /continuous monitoring/],
    };
    for (const slug of [
      "alprazolam-xanax", "clobazam-onfi", "clonazepam-klonopin", "clorazepate-tranxene", "diazepam-valium", "flurazepam-dalmane",
      "lorazepam-ativan", "oxazepam-serax", "quazepam", "temazepam-restoril", "triazolam-halcion",
    ]) {
      expected[slug] = [/opioids/, /abuse, misuse, and addiction/, /physical dependence/, /withdrawal reactions/];
    }
    for (const [slug, parts] of Object.entries(expected)) {
      const boxed = (await experience(slug)).x.boxedWarning ?? "";
      for (const part of parts) expect(boxed, `${slug} ${part}`).toMatch(part);
    }
  });

  it("clorazepate's warning is its own label's, not 'beyond the class warnings'", async () => {
    expect((await experience("clorazepate-tranxene")).x.boxedWarning).not.toMatch(/does not carry/);
  });

  it("shows no boxed warning where the label has none, and keeps the text as a precaution", async () => {
    for (const slug of ["buprenorphine-naloxone-suboxone", "dapoxetine-priligy", "amisulpride-solian"]) {
      const { t, x } = await experience(slug);
      expect(x.boxedWarning, slug).toBeNull();
      expect(t.clinical_profile?.safety?.precautions?.length ?? 0, slug).toBeGreaterThan(0);
    }
    const suboxone = (await loadTreatment("buprenorphine-naloxone-suboxone"))!;
    expect(suboxone.clinical_profile?.safety?.precautions?.[0]).toMatch(/central nervous system depressants/);
  });
});
