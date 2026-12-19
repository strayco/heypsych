/**
 * The usual first choices for a condition: which examples a condition page
 * compares, and the guideline basis it states beside them.
 *
 * Order here is not a ranking of medicines. Within a guideline's first-line
 * group, medicines are similar options; the comparison shows one example of
 * each group so it does not fall back to alphabetical order (which once left
 * bipolar I without lithium and ADHD without methylphenidate). Every rule
 * names the guidelines it follows, the population and, where it matters, the
 * jurisdiction (FDA approval in the US, NICE in the UK). Used by
 * treatments-for-condition.ts (order) and condition and treatment pages
 * (the stated basis). Pure: safe on the client.
 */

export interface GuidelineSource {
  label: string;
  url: string;
}

export interface FirstChoiceRule {
  condition: RegExp;
  /** Slug patterns, in the order the examples are shown. */
  order: RegExp[];
  /** What the guidelines say, in one or two plain sentences, ending with what is shown. */
  basis: string;
  sources: GuidelineSource[];
  /** The guideline puts a psychological treatment first, so therapies are shown before medicines. */
  therapyFirst?: boolean;
}

const NOT_A_RANKING = "Medicines in the same group are similar options; this is not a ranking.";

export const FIRST_CHOICES: FirstChoiceRule[] = [
  {
    condition: /adhd|attention-deficit/,
    order: [/^methylphenidate/, /^lisdexamfetamine/, /^dextroamphetamine-amphetamine/, /^dexmethylphenidate/, /^dextroamphetamine/, /^behavioral-parent-training$/],
    basis: `Stimulant medicines are first-line for ADHD in the AAP guideline (ages 4 to 18) and NICE NG87, alongside behavioural support; for children under 6, both start with parent training. Shown: one example of each commonly used stimulant, and behavioural parent training. ${NOT_A_RANKING}`,
    sources: [
      { label: "AAP clinical practice guideline (2019)", url: "https://publications.aap.org/pediatrics/article/144/4/e20192528/81590" },
      { label: "NICE NG87 (2018)", url: "https://www.nice.org.uk/guidance/ng87" },
    ],
  },
  {
    condition: /depress|dysthymi/,
    order: [/^sertraline/, /^escitalopram/, /^bupropion/, /^fluoxetine/, /^venlafaxine/, /^duloxetine/, /^mirtazapine/, /^vortioxetine/, /^cognitive-behavioral-therapy$/, /^behavioral-activation/, /^interpersonal-therapy/],
    basis: `For adults, the APA guideline and CANMAT list SSRIs, SNRIs, bupropion and mirtazapine among first-line medicines and name no single best one; psychotherapy is an equal first option. Shown: two SSRIs and bupropion, which works differently. ${NOT_A_RANKING}`,
    sources: [
      { label: "APA practice guideline for major depressive disorder (2010)", url: "https://psychiatryonline.org/pb/assets/raw/sitewide/practice_guidelines/guidelines/mdd.pdf" },
      { label: "CANMAT 2023 update", url: "https://doi.org/10.1177/07067437241245384" },
    ],
  },
  {
    condition: /generalized-anxiety/,
    order: [/^escitalopram/, /^duloxetine/, /^venlafaxine/, /^sertraline/, /^paroxetine/, /^cognitive-behavioral-therapy$/],
    basis: `SSRIs and SNRIs are first-line medicines for generalised anxiety in NICE CG113, which suggests sertraline first; CBT is an equal first option. Shown: medicines the FDA has approved for GAD in the US. ${NOT_A_RANKING}`,
    sources: [{ label: "NICE CG113 (2011)", url: "https://www.nice.org.uk/guidance/cg113" }],
  },
  {
    condition: /panic/,
    order: [/^sertraline/, /^paroxetine/, /^fluoxetine/, /^venlafaxine/, /^escitalopram/, /^cognitive-behavioral-therapy$/],
    basis: `NICE CG113 recommends CBT for panic disorder and an SSRI when a medicine is chosen. Shown: SSRIs the FDA has approved for panic disorder in the US. ${NOT_A_RANKING}`,
    therapyFirst: true,
    sources: [{ label: "NICE CG113 (2011)", url: "https://www.nice.org.uk/guidance/cg113" }],
  },
  {
    condition: /social-anxiety/,
    order: [/^sertraline/, /^paroxetine/, /^venlafaxine/, /^escitalopram/, /^cognitive-behavioral-therapy$/],
    basis: `NICE CG159 recommends individual CBT first for social anxiety, and an SSRI (escitalopram or sertraline) when a medicine is chosen. Shown: medicines the FDA has approved for social anxiety disorder in the US. ${NOT_A_RANKING}`,
    therapyFirst: true,
    sources: [{ label: "NICE CG159 (2013)", url: "https://www.nice.org.uk/guidance/cg159" }],
  },
  {
    condition: /obsessive|ocd/,
    order: [/^sertraline/, /^fluoxetine/, /^fluvoxamine/, /^paroxetine/, /^exposure-response-prevention/, /^cognitive-behavioral-therapy$/],
    basis: `SSRIs are the first-line medicines for OCD in the APA guideline and NICE CG31, with exposure and response prevention as the first psychological treatment. Shown: SSRIs the FDA has approved for OCD. ${NOT_A_RANKING}`,
    sources: [
      { label: "APA practice guideline for OCD (2007)", url: "https://psychiatryonline.org/pb/assets/raw/sitewide/practice_guidelines/guidelines/ocd.pdf" },
      { label: "NICE CG31 (2005)", url: "https://www.nice.org.uk/guidance/cg31" },
    ],
  },
  {
    condition: /posttraumatic|ptsd/,
    order: [/^sertraline/, /^paroxetine/, /^venlafaxine/, /^cognitive-processing/, /^prolonged-exposure/, /^emdr$/, /^cognitive-therapy-ptsd/],
    basis: `The VA/DoD guideline recommends trauma-focused psychotherapy (such as CPT, prolonged exposure or EMDR) first, and sertraline, paroxetine or venlafaxine as medicines; sertraline and paroxetine are FDA-approved for PTSD. ${NOT_A_RANKING}`,
    therapyFirst: true,
    sources: [
      { label: "VA/DoD PTSD guideline (2023)", url: "https://www.healthquality.va.gov/guidelines/MH/ptsd/" },
      { label: "NICE NG116 (2018)", url: "https://www.nice.org.uk/guidance/ng116" },
    ],
  },
  {
    condition: /bipolar|mania|manic/,
    order: [/^lithium/, /^quetiapine-seroquel/, /^valproate/, /^lamotrigine/, /^aripiprazole-abilify/],
    basis: `Lithium, quetiapine and divalproex are among the first-line options in the CANMAT/ISBD guideline, with lithium first-line for long-term treatment; the options differ for mania, depression and maintenance. Shown: one example of each. This is not a ranking.`,
    sources: [
      { label: "CANMAT/ISBD guidelines (2018)", url: "https://doi.org/10.1111/bdi.12609" },
      { label: "NICE CG185 (2014)", url: "https://www.nice.org.uk/guidance/cg185" },
    ],
  },
  {
    condition: /schizo|psychos/,
    order: [/^aripiprazole-abilify/, /^risperidone-risperdal/, /^olanzapine-zyprexa/, /^quetiapine-seroquel/],
    basis: `The APA guideline recommends an antipsychotic medicine and names no single preferred one (clozapine is for illness that has not responded to others). Shown: three commonly used oral second-generation antipsychotics. This is not a ranking.`,
    sources: [{ label: "APA practice guideline for schizophrenia (2020)", url: "https://psychiatryonline.org/doi/book/10.1176/appi.books.9780890424841" }],
  },
  {
    condition: /insomnia/,
    order: [/^cognitive-behavioral-therapy-insomnia/],
    basis: `CBT for insomnia is the recommended first treatment for adults (ACP), so it is shown first; medicines are a second step. This is not a ranking of the medicines shown.`,
    therapyFirst: true,
    sources: [
      { label: "ACP guideline (2016)", url: "https://doi.org/10.7326/M15-2175" },
    ],
  },
];

/** The rule for a condition slug, if it has one. */
export function firstChoiceRule(conditionSlug: string): FirstChoiceRule | null {
  return FIRST_CHOICES.find((r) => r.condition.test(conditionSlug)) ?? null;
}

/** Where a treatment sits among a condition's examples (-1 when it is not one). */
export function preferIndex(conditionSlug: string, slug: string): number {
  const rule = firstChoiceRule(conditionSlug);
  return rule ? rule.order.findIndex((re) => re.test(slug)) : -1;
}
