/**
 * Words people type, mapped to the pages they mean.
 *
 * Lay terms, abbreviations and professional shorthand that do not already
 * appear in a record's name, aliases, brand names or drug classes. A term
 * whose page does not exist is ignored when the catalog is built, so this
 * list can never create a link to nowhere. Keep entries factual: a synonym
 * says what a word commonly refers to, never a diagnosis.
 */
export const SYNONYMS: Record<string, string[]> = {
  // Conditions
  depression: ["/conditions/major-depressive-disorder"],
  "clinical depression": ["/conditions/major-depressive-disorder"],
  mdd: ["/conditions/major-depressive-disorder"],
  "feeling down": ["/conditions/major-depressive-disorder"],
  dysthymia: ["/conditions/persistent-depressive-disorder"],
  anxiety: ["/conditions/generalized-anxiety-disorder"],
  gad: ["/conditions/generalized-anxiety-disorder"],
  worry: ["/conditions/generalized-anxiety-disorder"],
  "panic attacks": ["/conditions/panic-disorder"],
  "social anxiety": ["/conditions/social-anxiety-disorder"],
  phobia: ["/conditions/specific-phobia"],
  ocd: ["/conditions/obsessive-compulsive-disorder"],
  ptsd: ["/conditions/posttraumatic-stress-disorder"],
  trauma: ["/conditions/posttraumatic-stress-disorder"],
  "manic depression": ["/conditions/bipolar-i-disorder"],
  bipolar: ["/conditions/bipolar-i-disorder"],
  mania: ["/conditions/bipolar-i-disorder"],
  autism: ["/conditions/autism-spectrum-disorder"],
  asd: ["/conditions/autism-spectrum-disorder"],
  aspergers: ["/conditions/autism-spectrum-disorder"],
  "attention deficit": ["/conditions/attention-deficit-hyperactivity-disorder"],
  "trouble focusing": ["/conditions/attention-deficit-hyperactivity-disorder"],
  insomnia: ["/conditions/insomnia-disorder"],
  "can't sleep": ["/conditions/insomnia-disorder"],
  "cant sleep": ["/conditions/insomnia-disorder"],
  anorexia: ["/conditions/anorexia-nervosa"],
  bulimia: ["/conditions/bulimia-nervosa"],
  "binge eating": ["/conditions/binge-eating-disorder"],
  bpd: ["/conditions/borderline-personality-disorder"],
  schizophrenia: ["/conditions/schizophrenia"],
  psychosis: ["/conditions/schizophrenia", "/conditions/brief-psychotic-disorder"],
  alcoholism: ["/conditions/alcohol"],
  "drinking problem": ["/conditions/alcohol"],
  "alcohol use disorder": ["/conditions/alcohol"],
  "opioid addiction": ["/conditions/opioid"],
  "opioid use disorder": ["/conditions/opioid"],
  addiction: ["/conditions/alcohol", "/conditions/opioid"],
  "pmdd": ["/conditions/premenstrual-dysphoric-disorder"],
  "hair pulling": ["/conditions/trichotillomania"],
  "skin picking": ["/conditions/excoriation-disorder"],
  hoarding: ["/conditions/hoarding-disorder"],
  // Treatments
  cbt: ["/treatments/cognitive-behavioral-therapy"],
  "cognitive therapy": ["/treatments/cognitive-behavioral-therapy"],
  dbt: ["/treatments/dialectical-behavior-therapy"],
  emdr: ["/treatments/emdr"],
  erp: ["/treatments/exposure-response-prevention"],
  "exposure therapy": ["/treatments/exposure-response-prevention"],
  act: ["/treatments/acceptance-commitment-therapy"],
  ect: ["/treatments/electroconvulsive-therapy"],
  "shock therapy": ["/treatments/electroconvulsive-therapy"],
  tms: ["/treatments/transcranial-magnetic-stimulation"],
  rtms: ["/treatments/transcranial-magnetic-stimulation"],
  ketamine: ["/treatments/iv-ketamine-infusion", "/treatments/spravato-esketamine"],
  esketamine: ["/treatments/spravato-esketamine"],
  antidepressants: ["/treatments/medications"],
  ssris: ["/treatments/medications"],
  benzos: ["/treatments/medications"],
  stimulants: ["/treatments/medications"],
  "talk therapy": ["/treatments/therapy"],
  counseling: ["/treatments/therapy"],
  // Care
  therapist: ["/find-support", "/tools"],
  "therapist near me": ["/find-support"],
  "psychiatrist near me": ["/psychiatrists"],
  "online therapy": ["/tools"],
  "suicidal": ["/resources/support-community/immediate-crisis"],
  "kill myself": ["/resources/support-community/immediate-crisis"],
  "want to die": ["/resources/support-community/immediate-crisis"],
  overdose: ["/resources/support-community/immediate-crisis"],
  // Practice
  emr: ["/tools/for-clinicians", "/explore#ehr-clinical-record"],
  "electronic health record": ["/explore#ehr-clinical-record"],
  "ai scribe": ["/explore#ai-documentation-scribe"],
  "ai notes": ["/explore#ai-documentation-scribe"],
  "progress notes": ["/explore#clinical-documentation"],
  "credentialing": ["/explore#credentialing-payer-enrollment"],
  "insurance paneling": ["/explore#credentialing-payer-enrollment"],
  "claims": ["/explore#claims-submission"],
  "practice management": ["/explore", "/architect"],
  "private practice": ["/architect"],
  "start a practice": ["/architect"],
};

/**
 * Words that mean someone may be in danger now. Any query containing one
 * shows the crisis line first, whatever else matches.
 */
export const CRISIS_TERMS = ["suicide", "suicidal", "kill myself", "want to die", "end my life", "self harm", "self-harm", "hurt myself", "overdose", "crisis", "988", "emergency"];
