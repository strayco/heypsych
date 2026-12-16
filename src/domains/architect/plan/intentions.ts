/**
 * Professional intentions: the unit a plan is opened for.
 *
 * An intention decides the question the plan answers first, the practice it
 * starts from and which change it pins open as its answer. It never decides
 * what the engines compute: every intention reads the same derived practice
 * model, the same optimizer and the same economics.
 */

import type { ClinicalRole, PracticeSizeBucket } from "../schemas/fingerprint";
import type { PlanIntention, PracticeProfile, PracticeStage } from "../schemas/practice-project";

export interface IntentionContract {
  id: PlanIntention;
  /** On the entry, in the clinician's own words. */
  title: string;
  /** What the plan will show them, in one line. */
  promise: string;
  /** The plan's heading once open. */
  heading: string;
  stage: PracticeStage;
  /** The change that answers this intention directly, pinned open; null when the practice itself is the answer. */
  lead: "team:+1" | "tools:best" | null;
  /** Scenarios compared from the start: an honest range for opening, the change itself for a change. */
  compareFirst: string[];
}

export const INTENTIONS: IntentionContract[] = [
  {
    id: "start",
    title: "Start my own practice",
    promise: "What it would earn, what it takes to open, and what to set up.",
    heading: "Your own practice",
    stage: "new",
    lead: null,
    compareFirst: ["pace:slower"],
  },
  {
    id: "leave-job",
    title: "Leave my job for private practice",
    promise: "When your own practice would pay what your job does.",
    heading: "Leaving your job for your own practice",
    stage: "new",
    lead: null,
    compareFirst: ["pace:slower"],
  },
  {
    id: "add-clinician",
    title: "Add a clinician",
    promise: "What one more clinician changes, and what it adds.",
    heading: "Adding a clinician",
    stage: "expanding",
    lead: "team:+1",
    compareFirst: ["team:+1"],
  },
  {
    id: "software",
    title: "Rethink my software",
    promise: "Better ways to run the practice you have, and what each would change.",
    heading: "Your practice’s software",
    stage: "updating",
    lead: "tools:best",
    compareFirst: ["tools:best"],
  },
  {
    id: "choose-tool",
    title: "Choose or replace one tool",
    promise: "Notes, scheduling, billing or another part of the work, compared against what you use now.",
    heading: "Choosing a tool",
    stage: "established",
    lead: null,
    compareFirst: ["option:1", "option:2"],
  },
];

export function intention(id: PlanIntention): IntentionContract {
  return INTENTIONS.find((i) => i.id === id) ?? INTENTIONS[0];
}

export const ROLE_CHOICES: { id: ClinicalRole; label: string }[] = [
  { id: "therapist", label: "Therapist" },
  { id: "counselor", label: "Counselor" },
  { id: "social-worker", label: "Social worker" },
  { id: "psychologist", label: "Psychologist" },
  { id: "psychiatrist", label: "Psychiatrist" },
  { id: "psychiatric-np", label: "Psychiatric NP" },
];

export function bucketFor(count: number): PracticeSizeBucket {
  if (count <= 1) return "solo";
  if (count <= 5) return "2-5";
  if (count <= 10) return "6-10";
  if (count <= 25) return "11-25";
  if (count <= 50) return "26-50";
  if (count <= 100) return "51-100";
  if (count <= 250) return "101-250";
  return "250+";
}

/**
 * The practice a plan opens on: one clinician, seeing clients in person and
 * online, paid privately. These are starting points the plan labels and the
 * clinician changes, not a claim about their practice. Prescribers start
 * with medication management because a title alone never establishes the
 * services someone delivers, and they can remove it.
 */
export function startingProfile(id: PlanIntention, role: ClinicalRole = "therapist"): PracticeProfile {
  const prescriber = role === "psychiatrist" || role === "psychiatric-np";
  return {
    roles: [role],
    stage: intention(id).stage,
    size: "solo",
    providerCount: 1,
    states: [],
    delivery: "hybrid",
    payment: "cash",
    services: prescriber ? ["medication-management", "psychotherapy"] : ["psychotherapy"],
  };
}

/** A profile with a different number of clinicians. */
export function withHeadcount(profile: PracticeProfile, count: number): PracticeProfile {
  const n = Math.max(1, Math.min(200, Math.round(count)));
  return { ...profile, size: bucketFor(n), providerCount: n };
}
