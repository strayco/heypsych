/**
 * Kinds of help, side by side: "Who does what" on /find-support.
 *
 * Nine kinds of help that people often confuse, each with what it is, who
 * provides it, whether they can diagnose or prescribe, the usual format and
 * how people usually pay. The facts are general, well-established US scope
 * of practice; where the clinically reviewed support paths (./paths.ts) or
 * HeyPsych's guide to finding a therapist
 * (data/learn/how-to-find-therapist.json) already say the same thing, their
 * wording is used, and `basis` records which. Where scope is set by each
 * state, the value says so instead of a flat yes or no.
 *
 * The kinds are side by side, not a ladder: nothing here ranks them, and the
 * order is the one people usually meet them in, from reading to urgent help.
 */

import type { Matrix, MatrixCell } from "@/domains/visual/schema";

export type KindOfHelpId =
  | "learning"
  | "self-guided"
  | "prescription-apps"
  | "peer"
  | "coaching"
  | "therapy"
  | "psychiatry"
  | "specialized"
  | "crisis";

/** A scope answer, always explicit: yes, no, or what it depends on. */
export type Scope = { answer: "yes"; note?: string } | { answer: "no"; note?: string } | { answer: "depends"; note: string };

export interface KindOfHelp {
  id: KindOfHelpId;
  name: string;
  /** One line: what it is. */
  what: string;
  /** Who provides it, with the credentials people will see. */
  who: string;
  diagnose: Scope;
  prescribe: Scope;
  /** What it usually looks like. */
  format: string;
  /** How people usually pay. */
  pay: string;
  /** Where on HeyPsych to go next. */
  href: string;
  linkLabel: string;
  /** Where the wording comes from. */
  basis: ("support-paths" | "therapist-guide" | "crisis-records" | "treatment-records" | "general-scope")[];
}

export const KINDS_OF_HELP: KindOfHelp[] = [
  {
    id: "learning",
    name: "Learning resources",
    what: "Plain explanations of conditions, treatments and what to expect.",
    who: "Health organizations, clinicians and publishers, including HeyPsych.",
    diagnose: { answer: "no" },
    prescribe: { answer: "no" },
    format: "Articles, guides and videos, whenever you like.",
    pay: "Usually free.",
    href: "/conditions",
    linkLabel: "Understand a condition",
    basis: ["general-scope"],
  },
  {
    id: "self-guided",
    name: "Self-guided apps and programs",
    what: "Lessons, exercises, tracking or meditation you use on your own.",
    who: "Companies, nonprofits or researchers. No clinician is involved.",
    diagnose: { answer: "no" },
    prescribe: { answer: "no" },
    format: "An app or website, whenever suits you. No appointment.",
    pay: "Many are free or low-cost; others are a subscription.",
    href: "/tools/self-guided",
    linkLabel: "Self-guided apps",
    basis: ["support-paths", "general-scope"],
  },
  {
    // Digital therapeutics: regulated as medical devices, so unlike other apps they need a prescription.
    id: "prescription-apps",
    name: "Prescription apps",
    what: "Apps for one condition that the FDA has cleared or authorized, used only with a clinician’s prescription. Also called digital therapeutics.",
    who: "Companies make them; a licensed clinician prescribes them and follows up.",
    diagnose: { answer: "no" },
    prescribe: { answer: "no", note: "No. They are prescribed." },
    format: "A set program on a phone, tablet or headset, usually over several weeks.",
    pay: "Insurance sometimes covers them; otherwise a set price per prescription.",
    href: "/tools/self-guided",
    linkLabel: "Self-guided apps",
    basis: ["general-scope"],
  },
  {
    id: "peer",
    name: "Peer support",
    what: "Groups and communities of people with similar experiences.",
    who: "Peers with lived experience. Some are certified peer specialists; certification is set by each state.",
    diagnose: { answer: "no" },
    prescribe: { answer: "no" },
    format: "Groups in person or online, and one-to-one chats.",
    pay: "Many are free or low-cost.",
    href: "/resources/support-community/organizations-communities",
    linkLabel: "Groups and communities",
    basis: ["support-paths", "general-scope"],
  },
  {
    id: "coaching",
    name: "Coaching",
    what: "Goal-focused sessions on habits, stress, routines or motivation.",
    who: "Coaches. Coaching is not a licensed health profession, and training varies.",
    diagnose: { answer: "no" },
    prescribe: { answer: "no" },
    format: "Video, phone or messaging sessions.",
    pay: "Out of pocket or through an employer; health insurance does not usually cover it.",
    href: "/tools/peer-support",
    linkLabel: "Coaching and peer support online",
    basis: ["general-scope"],
  },
  {
    id: "therapy",
    name: "Therapy and counseling",
    what: "Regular sessions with a therapist or counselor to work through what you're experiencing.",
    who: "Licensed clinicians: psychologists (PhD, PsyD), clinical social workers (LCSW), professional counselors (LPC, LMHC) and marriage and family therapists (LMFT).",
    diagnose: { answer: "depends", note: "Yes, within their license, which each state sets." },
    prescribe: { answer: "no", note: "Usually not. A few states let specially trained psychologists prescribe." },
    format: "Weekly or every-other-week sessions, in person or by video.",
    pay: "Insurance often covers therapy, though coverage varies. Some therapists offer sliding-scale fees.",
    href: "/tools/online-therapy",
    linkLabel: "Therapy online",
    basis: ["support-paths", "therapist-guide", "general-scope"],
  },
  {
    id: "psychiatry",
    name: "Psychiatry and medication",
    what: "A diagnostic evaluation, and a discussion of whether medication might help.",
    who: "Psychiatrists (MD or DO) and psychiatric nurse practitioners. Primary care doctors can prescribe some mental health medications too.",
    diagnose: { answer: "yes" },
    prescribe: { answer: "yes", note: "Yes. For nurse practitioners, the rules vary by state." },
    format: "A first appointment of about 45 to 60 minutes, then shorter follow-ups.",
    pay: "Health insurance, Medicaid or Medicare, or self-pay. Ask if they are in your network.",
    href: "/psychiatrists",
    linkLabel: "Find a psychiatrist",
    basis: ["support-paths", "therapist-guide", "general-scope"],
  },
  {
    id: "specialized",
    name: "Specialized and intensive programs",
    what: "Care focused on one condition, such as eating disorders or OCD, or treatment for several hours a day.",
    who: "A care team, often psychiatrists, psychologists, therapists and nurses.",
    diagnose: { answer: "depends", note: "Usually, through the care team." },
    prescribe: { answer: "depends", note: "When the team includes a prescriber." },
    format: "Outpatient, intensive outpatient (IOP), partial hospital (PHP) or residential programs.",
    pay: "Health insurance or self-pay.",
    href: "/resources/support-community?tab=treatment",
    linkLabel: "Treatment programs and directories",
    basis: ["treatment-records", "general-scope"],
  },
  {
    id: "crisis",
    name: "Crisis lines",
    what: "Immediate access to trained crisis counselors who can help you through this moment.",
    who: "Trained crisis counselors.",
    diagnose: { answer: "no" },
    prescribe: { answer: "no" },
    format: "Call, text or chat, 24/7.",
    pay: "Free and confidential.",
    href: "/resources/support-community/immediate-crisis",
    linkLabel: "Crisis lines",
    basis: ["support-paths", "crisis-records"],
  },
];

/** The one note the figure carries. */
export const KINDS_OF_HELP_NOTE =
  "General US scope of practice. What each license allows is set by the state, so check with the professional. These are kinds of help, not steps: many people use more than one at the same time.";

function cell(s: Scope): MatrixCell {
  if (s.answer === "yes") return { kind: "yes", text: s.note };
  if (s.answer === "no") return { kind: "no", text: s.note };
  return { kind: "text", text: s.note };
}

/** The kinds as a comparison (the shared visual shape), for any primitive that draws one. */
export function kindsOfHelpMatrix(kinds: KindOfHelp[] = KINDS_OF_HELP): Matrix {
  return {
    caption: "Kinds of mental health help, side by side",
    columns: ["Who provides it", "Can they diagnose?", "Can they prescribe?", "Usual format", "How people usually pay"],
    rows: kinds.map((k) => ({
      id: k.id,
      label: k.name,
      href: k.href,
      sub: k.what,
      cells: [{ kind: "text", text: k.who }, cell(k.diagnose), cell(k.prescribe), { kind: "text", text: k.format }, { kind: "text", text: k.pay }],
    })),
    note: KINDS_OF_HELP_NOTE,
  };
}
