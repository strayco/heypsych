import { describe, expect, it } from "vitest";
import { medicationFamily } from "../treatment-hub";
import { onsetSummary, plainBoxedWarning } from "@/domains/treatments/experience/model";
import { resolveConditionSlug, resolveConditionSlugs } from "@/lib/conditions/condition-aliases";
import { MERGED_TREATMENTS } from "@/lib/treatments/merged-treatments";

describe("medication families", () => {
  it("a bare 'Antidepressant' listed first does not hide the specific class", () => {
    // Lexapro's record lists "Antidepressant" before "SSRI"; it used to land in Other antidepressants.
    expect(medicationFamily(["Antidepressant", "Selective Serotonin Reuptake Inhibitor (SSRI)"])).toBe("ssri");
    expect(medicationFamily(["Antidepressant", "Serotonin-Norepinephrine Reuptake Inhibitor (SNRI)"])).toBe("snri");
    expect(medicationFamily(["Antidepressant", "Dopamine/Norepinephrine Reuptake Inhibitor", "Smoking Cessation Aid"])).toBe("antidepressant");
    expect(medicationFamily(["Antidepressant", "GABA-A Receptor Positive Modulator"])).toBe("antidepressant");
  });

  it("keeps the first specific class as primary", () => {
    expect(medicationFamily(["Tricyclic Antidepressant (TCA)", "Serotonin-Norepinephrine Reuptake Inhibitor (mixed)"])).toBe("antidepressant");
  });

  it("does not confuse look-alike classes", () => {
    expect(medicationFamily(["Nonbenzodiazepine Benzodiazepine Receptor Agonist", "Hypnotic"])).toBe("sleep");
    expect(medicationFamily(["Antidepressant", "Alpha-2 Adrenergic Antagonist (NaSSA)"])).toBe("antidepressant");
    expect(medicationFamily(["Alpha2-Adrenergic Agonist", "Antihypertensive", "Nonstimulant ADHD Agent"])).toBe("adhd");
    expect(medicationFamily(["Antiemetic", "Selective 5-HT3 Receptor Antagonist"])).toBe("other");
    expect(medicationFamily(["Benzodiazepine", "Anxiolytic"])).toBe("anxiety");
  });

  it("uses hand-checked families where classes mislead or are missing", () => {
    expect(medicationFamily(["Central Nervous System Stimulant", "Wakefulness-Promoting Agent"], "modafinil-provigil")).toBe("sleep");
    expect(medicationFamily(["N-Methyl-D-Aspartate (NMDA) Receptor Antagonist"], "memantine-namenda")).toBe("dementia");
    expect(medicationFamily([], "zotepine")).toBe("antipsychotic");
  });
});

describe("treatment page wording", () => {
  it("'Starts working' says when people feel better, not pharmacokinetics", () => {
    expect(
      onsetSummary("Biologic steady state reached in about 1 week; clinical mood and anxiety benefits typically emerge over 2–6 weeks.")
    ).toBe("Clinical mood and anxiety benefits typically emerge over 2–6 weeks");
    expect(onsetSummary("Not applicable for this medication.")).toBeNull();
    expect(onsetSummary("20–40 minutes to peak plasma levels")).toBeNull();
  });

  it("boxed warnings read plainly", () => {
    expect(
      plainBoxedWarning("Closely monitor all antidepressant-treated patients, especially children, adolescents, and young adults, for clinical worsening and suicidal thoughts.")
    ).toMatch(/^In people under 25, it can raise suicidal thoughts/);
    expect(plainBoxedWarning("Concomitant use of benzodiazepines and opioids may result in profound sedation, respiratory depression, coma, and death.")).toMatch(/opioids, alcohol or other sedatives/);
    expect(plainBoxedWarning("Elderly patients with dementia-related psychosis treated with antipsychotic drugs are at an increased risk of death.")).toMatch(/older adults with dementia-related psychosis/);
    expect(plainBoxedWarning("Methadone exposes patients to the risks of opioid addiction, abuse, and misuse. Use with benzodiazepines…", "Methadone")).toMatch(/^Carries opioid risks/);
  });

  it("keeps every boxed warning a record carries, in the record's order", () => {
    const antipsychotic = plainBoxedWarning(
      "Older adults with dementia-related psychosis who take antipsychotic medicines have a higher risk of death. In short-term studies, antidepressants increased the risk of suicidal thoughts and behavior in children, teens and young adults."
    );
    expect(antipsychotic).toMatch(/^Raises the risk of death in older adults with dementia-related psychosis\..*suicidal thoughts/);
    const thioridazine = plainBoxedWarning("It prolongs the QTc interval and has caused torsades de pointes. Older adults with dementia-related psychosis treated with antipsychotics have a higher risk of death.");
    expect(thioridazine).toMatch(/heart-rhythm.*dementia-related psychosis/);
    // A whole-text rule that spans sentences still leads, and nothing is said twice.
    const valproate = plainBoxedWarning("Serious or fatal hepatotoxicity has occurred. Life-threatening pancreatitis has been reported. In pregnancy, valproate can cause major congenital malformations.");
    expect(valproate).toMatch(/^Can cause serious liver damage and harm a developing baby\./);
    expect(valproate).toMatch(/pancreas/);
    expect(valproate.match(/liver/g)).toHaveLength(1);
  });

  // Rules added 2026-12-18 with the label corrections (see data/intelligence/research/2026-12-18-clinical-boxed-warnings-*).
  it("says lithium's and disulfiram's boxed warnings plainly", () => {
    expect(
      plainBoxedWarning(
        "Lithium toxicity is closely related to serum lithium levels, and can occur at doses close to therapeutic levels. Facilities for prompt and accurate serum lithium determinations should be available before initiating therapy.",
        "Lithium (Lithobid)"
      )
    ).toBe("Can become toxic at doses close to the ones that work, so regular blood tests of the lithium level are needed.");
    expect(plainBoxedWarning("Disulfiram should never be administered to a patient when he is in a state of alcohol intoxication, or without his full knowledge.")).toMatch(
      /^Must never be given to someone who is intoxicated with alcohol, or without their full knowledge\.$/
    );
  });

  it("keeps all five of clozapine's boxed warnings", () => {
    const clozapine = plainBoxedWarning(
      "Clozapine has caused severe neutropenia which is associated with an increased risk of serious and potentially fatal infections. Orthostatic hypotension, bradycardia, syncope, and cardiac arrest have occurred with clozapine treatment. Seizures have occurred with clozapine treatment. The risk is dose-related. Fatal myocarditis and cardiomyopathy have occurred with clozapine treatment. Elderly patients with dementia-related psychosis treated with antipsychotic drugs are at an increased risk of death.",
      "Clozapine (Clozaril, Versacloz)"
    );
    for (const said of [/white blood cells/, /blood pressure.*fainting/, /seizures/, /heart muscle/, /dementia-related psychosis/]) expect(clozapine).toMatch(said);
    // ANC testing is a recommendation since the 2025 label (the REMS that required it was removed).
    expect(clozapine).not.toMatch(/required/);
  });

  it("adds misuse to a benzodiazepine's opioid warning, and the antidepressant warning keeps the rest of Limbitrol's", () => {
    const benzo = plainBoxedWarning(
      "Concomitant use of benzodiazepines and opioids may result in profound sedation, respiratory depression, coma, and death. The use of benzodiazepines, including alprazolam, exposes users to risks of abuse, misuse, and addiction, which can lead to overdose or death.",
      "Alprazolam (Xanax)"
    );
    expect(benzo).toMatch(/^Taking it with opioids.*Can be misused and lead to addiction\.$/);
    const limbitrol = plainBoxedWarning(
      "Concomitant use of benzodiazepines and opioids may result in profound sedation, respiratory depression, coma, and death. The use of benzodiazepines exposes users to risks of abuse, misuse, and addiction. Antidepressants increase the risk of suicidal thoughts and behaviors in children, teenagers and young adults.",
      "Amitriptyline + Chlordiazepoxide (Limbitrol)"
    );
    expect(limbitrol).toMatch(/^Taking it with opioids.*misused.*suicidal thoughts/);
    // An opioid's or stimulant's own rule already says misuse: not said twice.
    const methadone = plainBoxedWarning("Methadone exposes patients to the risks of opioid addiction, abuse, and misuse. Abuse of methadone can lead to overdose.", "Methadone");
    expect(methadone.match(/misuse/gi)).toHaveLength(1);
  });

  it("keeps esketamine's sedation, misuse and suicidality warnings", () => {
    const esketamine = plainBoxedWarning(
      "Patients are at risk for sedation and for dissociative or perceptual changes after administration of Spravato, and respiratory depression has been observed in postmarketing experience. Spravato has the potential to be abused and misused. Antidepressants, including esketamine, raise the risk of suicidal thoughts and behaviors in children, teens and young adults.",
      "Esketamine (Spravato)"
    );
    expect(esketamine).toMatch(/^Can cause heavy sleepiness, a feeling of being disconnected \(dissociation\).*Can be misused\. In people under 25/);
  });

  it("keeps methadone's newborn, accidental-dose, drug-level and treatment-program warnings", () => {
    const methadone = plainBoxedWarning(
      "Because the use of methadone exposes patients to the risks of opioid addiction, abuse, and misuse, which can lead to overdose and death. Accidental ingestion of even one dose of methadone, especially by children, can result in a fatal overdose of methadone. Neonatal opioid withdrawal syndrome (NOWS) is an expected and treatable outcome of use of methadone during pregnancy. The concomitant use of methadone with cytochrome P450 3A4 inhibitors may result in an increase in methadone plasma concentrations. For detoxification and maintenance of opioid dependence, methadone should be administered in accordance with the treatment standards cited in 42 CFR Section 8.",
      "Methadone (Dolophine, Methadose)"
    );
    for (const said of [/^Carries opioid risks/, /accidental dose/, /newborn/, /other medicines can raise its level/, /certified opioid treatment programs/]) expect(methadone).toMatch(said);
  });

  it("says the formulation-specific warnings plainly", () => {
    expect(plainBoxedWarning("Inhaled loxapine (Adasuve) can cause bronchospasm. Elderly patients with dementia-related psychosis treated with antipsychotic drugs are at an increased risk of death.")).toMatch(
      /^The inhaled form can tighten the airways.*dementia-related psychosis/
    );
    expect(plainBoxedWarning("Patients are at risk for severe sedation (including coma) and/or delirium after each injection.")).toMatch(/^After each injection/);
    expect(
      plainBoxedWarning("Promethazine must not be used in children younger than 2. With the injection, severe chemical irritation and damage to tissues has been reported, including gangrene.")
    ).toMatch(/^Not for children under 2.*severe tissue damage, including gangrene\.$/);
    expect(plainBoxedWarning("Antidepressants increased the risk of suicidal thoughts. Excessive consumption of foods or beverages with significant tyramine content can precipitate hypertensive crisis.")).toMatch(
      /suicidal thoughts.*tyramine/
    );
    expect(plainBoxedWarning("Antidepressants increased the risk of suicidal thoughts. Emsam is contraindicated in patients less than 12 years of age because of an increased risk of hypertensive crisis.")).toMatch(
      /Not for children under 12/
    );
    // Midazolam: the nasal spray is used at home; only the intravenous form needs a monitored setting.
    expect(
      plainBoxedWarning(
        "Concomitant use of benzodiazepines and opioids may result in profound sedation. Intravenous midazolam should be used only in hospital or ambulatory care settings that provide for continuous monitoring of respiratory and cardiac function.",
        "Midazolam (Versed, Nayzilam)"
      )
    ).toMatch(/By vein, it is given only in hospitals/);
  });
});

describe("condition aliases", () => {
  it("maps record slugs to the condition pages they mean", () => {
    expect(resolveConditionSlug("insomnia")).toBe("insomnia-disorder");
    expect(resolveConditionSlug("post-traumatic-stress-disorder-ptsd")).toBe("posttraumatic-stress-disorder");
    expect(resolveConditionSlug("generalized-anxiety-disorder-adjunctive")).toBe("generalized-anxiety-disorder");
    expect(resolveConditionSlugs("bipolar-disorder")).toEqual(["bipolar-i-disorder", "bipolar-ii-disorder"]);
    expect(resolveConditionSlug("major-depressive-disorder")).toBe("major-depressive-disorder");
    expect(resolveConditionSlug("anxiety-disorders")).toBeNull();
  });
});

describe("merged treatments", () => {
  it("never redirect a page to itself or to another merged page", () => {
    for (const [from, to] of Object.entries(MERGED_TREATMENTS)) {
      expect(to).not.toBe(from);
      expect(MERGED_TREATMENTS[to]).toBeUndefined();
    }
  });
});
