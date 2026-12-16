/**
 * How the plan speaks: the practice's work, its parts and its shape in the
 * words a clinician uses, never the registry's internal names.
 *
 * Wording only. Nothing here decides what a practice needs or costs.
 */

import { getCapability, type CapabilityId } from "../schemas/lifecycle";
import type { PracticeProfile } from "../schemas/practice-project";
import type { WorldObjectId } from "../world/object-registry";

export const list = (items: string[], conjunction = "and"): string =>
  items.length <= 1
    ? (items[0] ?? "")
    : items.length === 2
      ? `${items[0]} ${conjunction} ${items[1]}`
      : `${items.slice(0, -1).join(", ")} ${conjunction} ${items[items.length - 1]}`;

export const plural = (n: number, one: string, many = `${one}s`): string => `${n} ${n === 1 ? one : many}`;

export const capitalize = (s: string): string => (s ? s[0].toUpperCase() + s.slice(1) : s);

const insurance = (profile: PracticeProfile) => profile.payment === "insurance" || profile.payment === "both";

/** A function as work, inside a sentence: "TheraNest runs booking, intake and …". */
export function workName(id: WorldObjectId, profile: PracticeProfile): string {
  switch (id) {
    case "practice_sign":
      return "being found";
    case "reception_calendar":
      return "booking";
    case "intake_tablet":
      return "intake";
    case "communication_phone":
      return "client messages";
    case "clinical_computer":
      return "notes and records";
    case "ai_scribe":
      return "AI-drafted notes";
    case "telehealth_display":
      return "video sessions";
    case "clinical_cabinet":
      return "record security";
    case "assessment_kit":
      return "measures";
    case "prescribing_station":
      return "prescribing";
    case "payment_terminal":
      return "payments";
    case "billing_ledger":
      return insurance(profile) ? "billing and insurance claims" : "billing";
    case "accounting_folder":
      return "bookkeeping";
    case "team_workspace":
      return "team operations";
    case "insurance_frame":
      return "malpractice cover";
  }
}

/** A function as the subject of a sentence, the same however the practice is paid ("Billing now includes…"). */
export function workTitle(id: WorldObjectId): string {
  if (id === "billing_ledger") return "Billing";
  const name = workName(id, { roles: [], states: [], services: [], payment: "cash" });
  return name.charAt(0).toUpperCase() + name.slice(1);
}

const PLURAL_WORK: ReadonlySet<WorldObjectId> = new Set(["communication_phone", "clinical_computer", "ai_scribe", "telehealth_display", "assessment_kit", "payment_terminal", "team_workspace"]);

/** "is" or "are" for a function's work name. */
export function workVerb(id: WorldObjectId): "is" | "are" {
  return PLURAL_WORK.has(id) ? "are" : "is";
}

/** The same work in one or two words, for a tool's line in the practice. */
export function shortWorkName(id: WorldObjectId, profile: PracticeProfile): string {
  switch (id) {
    case "practice_sign":
      return "being found";
    case "reception_calendar":
      return "booking";
    case "intake_tablet":
      return "intake";
    case "communication_phone":
      return "messages";
    case "clinical_computer":
      return "records";
    case "ai_scribe":
      return "AI notes";
    case "telehealth_display":
      return "video";
    case "clinical_cabinet":
      return "security";
    case "assessment_kit":
      return "measures";
    case "prescribing_station":
      return "prescribing";
    case "payment_terminal":
      return "payments";
    case "billing_ledger":
      return insurance(profile) ? "claims" : "billing";
    case "accounting_folder":
      return "books";
    case "team_workspace":
      return "team";
    case "insurance_frame":
      return "cover";
  }
}

const CAPABILITY_PHRASE: Partial<Record<CapabilityId, string>> = {
  "claims-submission": "insurance claims",
  clearinghouse: "a clearinghouse",
  "eligibility-verification": "eligibility checks",
  "denial-management": "denial follow-up",
  coding: "coding",
  "billing-rcm": "billing",
  "credentialing-payer-enrollment": "payer credentialing",
  "clinical-supervision": "clinical supervision (for pre-licensed clinicians)",
  "workforce-management": "staff scheduling",
  telehealth: "video sessions",
  "prescribing-erx": "e-prescribing",
  epcs: "controlled-substance e-prescribing",
  "assessments-mbc": "measures and outcome tracking",
  "patient-acquisition": "directory listings",
  "reputation-reviews": "reviews",
  "ai-documentation-scribe": "AI-drafted notes",
  scheduling: "online booking",
  "waitlist-management": "a waitlist",
  "appointment-reminders": "reminders",
  intake: "intake paperwork",
  "forms-e-signature": "e-signatures",
  "screening-triage": "screening",
  "secure-messaging": "secure messaging",
  "phone-contact-center": "a phone line",
  "patient-portal": "a client portal",
  "ehr-clinical-record": "the clinical record",
  "clinical-documentation": "notes",
  "treatment-planning": "treatment plans",
  "compliance-security": "access controls and audit logs",
  "patient-payments": "card payments",
  "patient-financing": "payment plans",
  accounting: "bookkeeping",
};

export function capabilityPhrase(id: CapabilityId): string {
  return CAPABILITY_PHRASE[id] ?? getCapability(id).name.toLowerCase();
}

// ============================================================================
// THE PRACTICE'S SHAPE
// ============================================================================

const STATE_NAMES: Record<string, string> = {
  AL: "Alabama", AK: "Alaska", AZ: "Arizona", AR: "Arkansas", CA: "California", CO: "Colorado", CT: "Connecticut",
  DE: "Delaware", DC: "District of Columbia", FL: "Florida", GA: "Georgia", HI: "Hawaii", ID: "Idaho", IL: "Illinois",
  IN: "Indiana", IA: "Iowa", KS: "Kansas", KY: "Kentucky", LA: "Louisiana", ME: "Maine", MD: "Maryland",
  MA: "Massachusetts", MI: "Michigan", MN: "Minnesota", MS: "Mississippi", MO: "Missouri", MT: "Montana",
  NE: "Nebraska", NV: "Nevada", NH: "New Hampshire", NJ: "New Jersey", NM: "New Mexico", NY: "New York",
  NC: "North Carolina", ND: "North Dakota", OH: "Ohio", OK: "Oklahoma", OR: "Oregon", PA: "Pennsylvania",
  RI: "Rhode Island", SC: "South Carolina", SD: "South Dakota", TN: "Tennessee", TX: "Texas", UT: "Utah",
  VT: "Vermont", VA: "Virginia", WA: "Washington", WV: "West Virginia", WI: "Wisconsin", WY: "Wyoming",
};

export function practiceKind(profile: PracticeProfile): string {
  const s = profile.services;
  const therapy = s.length === 0 || s.some((x) => x === "psychotherapy" || x === "couples-family-therapy" || x === "group-therapy" || x === "substance-use-treatment");
  const meds = s.includes("medication-management");
  const testing = s.includes("psychological-testing");
  if (meds && therapy) return "therapy and psychiatry";
  if (meds) return "psychiatry";
  if (testing && !therapy) return "testing";
  return "therapy";
}

export const PAYMENT_WORDS: Record<NonNullable<PracticeProfile["payment"]>, string> = {
  cash: "Private pay",
  insurance: "Insurance",
  both: "Private pay and insurance",
};

export const DELIVERY_WORDS: Record<NonNullable<PracticeProfile["delivery"]>, string> = {
  "in-person": "In person",
  hybrid: "In person and online",
  telehealth: "Online only",
};

/** "A solo therapy practice" plus its facets ("Private pay", "In person and online", "Texas"). */
export function describePractice(profile: PracticeProfile, headcount: number): { title: string; facets: string[] } {
  const size = headcount <= 1 ? "solo" : `${headcount}-clinician`;
  const title = `A ${size} ${practiceKind(profile)} practice`;
  const facets: string[] = [];
  if (profile.payment) facets.push(PAYMENT_WORDS[profile.payment]);
  if (profile.delivery) facets.push(DELIVERY_WORDS[profile.delivery]);
  if (profile.states[0]) facets.push(STATE_NAMES[profile.states[0]] ?? profile.states[0]);
  return { title, facets };
}
