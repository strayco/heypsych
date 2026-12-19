/**
 * Corrections made against current FDA labeling on 2026-12-18, each with a
 * quote validated on the label page (data/intelligence/research/
 * 2026-12-18-clinical-*). These keep them from regressing: a boxed warning
 * the label carries is never dropped again, and one it does not carry is
 * never shown.
 */
import { describe, expect, it } from "vitest";
import { getAllTreatmentSlugs, loadTreatment } from "@/lib/comparison/treatment-loader";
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

describe("approved uses carry their approval, and only approved uses do", () => {
  const use = async (slug: string, name: RegExp) => {
    const u = (await experience(slug)).x.uses.find((x) => name.test(x.name));
    if (!u) throw new Error(`${slug}: no use ${name}`);
    return u;
  };

  it("flags the approvals the labels list", async () => {
    const approved: [string, RegExp][] = [
      ["aripiprazole-abilify", /^Major Depressive Disorder$/],
      ["brexpiprazole-rexulti", /^Major Depressive Disorder$/],
      ["cariprazine-vraylar", /^Major Depressive Disorder$/],
      ["quetiapine-seroquel", /^Major Depressive Disorder$/],
      ["quetiapine-er-seroquel-xr", /^Major Depressive Disorder$/],
      ["chlorpromazine-thorazine", /^Schizophrenia$/],
      ["chlorpromazine-thorazine", /^Bipolar Disorder$/],
      ["chlorpromazine-thorazine", /^Nausea And Vomiting$/],
      ["carbamazepine-tegretol", /^Bipolar I Disorder$/],
      ["esketamine-spravato", /^Suicidal Ideation$/],
      ["modafinil-provigil", /^Obstructive Sleep Apnea$/],
      ["armodafinil-nuvigil", /^Obstructive Sleep Apnea$/],
      ["doxepin-sinequan", /^Major Depressive Disorder$/],
      ["trifluoperazine-stelazine", /^Anxiety$/],
      ["prochlorperazine-compazine", /^Anxiety$/],
      ["ziprasidone-geodon", /^Acute Agitation$/],
      ["olanzapine-zyprexa", /^Bipolar Depression$/],
      ["fluoxetine-prozac", /^Bipolar Disorder$/],
      ["midazolam-versed-nayzilam", /^Procedural Anxiety$/],
      ["milnacipran-savella", /^Fibromyalgia$/],
      ["clorazepate-tranxene", /^Generalized Anxiety Disorder$/],
      ["metformin-psychiatry-weight-gain", /^Type 2 Diabetes$/],
    ];
    for (const [slug, name] of approved) {
      const u = await use(slug, name);
      expect(u.fdaApproved && !u.offLabel, `${slug} ${u.name}`).toBe(true);
    }
  });

  it("does not call metformin approved for weight gain, or brexanolone approved after its withdrawal", async () => {
    const weight = await use("metformin-psychiatry-weight-gain", /Weight Gain/);
    expect(weight.fdaApproved).toBe(false);
    expect(weight.offLabel).toBe(true);
    const { t, x } = await experience("brexanolone-zulresso");
    expect(x.uses.some((u) => u.fdaApproved)).toBe(false);
    expect(t.clinical_profile?.access?.regulatory_status).toBe("discontinued");
    expect(x.facts).toContain("No longer marketed in the US");
    expect(x.facts.some((f) => /FDA approved/.test(f))).toBe(false);
  });

  it("lists no note as a use", async () => {
    const NOTE = /^\s*(none\b|no fda|not applicable|n\/a\b)/i;
    for (const slug of getAllTreatmentSlugs()) {
      const t = await loadTreatment(slug);
      if (!t) continue;
      for (const u of buildTreatmentExperience(t).uses) expect(u.name, `${slug}: "${u.name}"`).not.toMatch(NOTE);
    }
  });

  it("devices carry the FDA status their database entries show (RNS System PMA; TMS 510(k) and De Novo)", async () => {
    const closedLoop = (await experience("closed-loop-neurostimulation")).x.uses;
    expect(closedLoop.find((u) => u.name === "Drug-resistant epilepsy")?.fdaApproved).toBe(true);
    expect(closedLoop.some((u) => /\(FDA-approved\)/.test(u.name))).toBe(false);
    const { t, x } = await experience("transcranial-magnetic-stimulation");
    for (const name of ["Major depressive disorder (treatment-resistant)", "Obsessive-compulsive disorder", "Migraine", "Smoking cessation"]) {
      expect(x.uses.find((u) => u.name === name)?.fdaApproved, name).toBe(true);
    }
    // Prevention was not quotable from FDA's database pages.
    expect(x.uses.find((u) => u.name === "Migraine prevention")?.fdaApproved).toBe(false);
    expect(t.summary).not.toMatch(/FDA-approved/);
    expect(t.summary).toMatch(/FDA-cleared/);
  });

  it("keeps zuranolone's 'not approved for MDD' out of its uses", async () => {
    const { t, x } = await experience("zuranolone-zurzuvae");
    expect(x.uses.map((u) => u.name)).not.toContain("Major Depressive Disorder");
    expect(t.clinical_profile?.indications?.cautions?.some((c) => c.condition_slug === "major-depressive-disorder")).toBe(true);
  });
});
