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

// ============================================================================
// ENTRIES: the questions a clinician can start from
// ============================================================================

/**
 * Where a plan can begin, in the clinician's words. Each entry is stored as
 * one of the five intentions plus an optional `focus`, so builds that know
 * only the intentions still open the practice. An entry decides the
 * practice it opens on, the stage it opens, and the change it previews on
 * arrival; never what the engines compute.
 */
export type EntryId =
  | "start"
  | "leave-job"
  | "group"
  | "costs"
  | "insurance"
  | "telehealth"
  | "add-clinician"
  | "choose-tool"
  | "admin"
  | "improve";

/** Where an entry opens: a stage of the practice, or the tools that run all of it. */
export type EntryPlace = "found" | "welcome" | "care" | "paid" | "run" | "tools";

export interface EntryContract {
  id: EntryId;
  group: "starting" | "running";
  title: string;
  promise: string;
  /** The workspace's eyebrow once open. */
  heading: string;
  intention: PlanIntention;
  focus?: string;
  stage: PracticeStage;
  /** The practice it opens on, over `startingProfile`. */
  shape?: Partial<PracticeProfile>;
  /** Changes previewed on arrival, the first one that exists for the practice. */
  lead: string[];
  /** Where it opens; null opens the first stage with a decision still to make. */
  place: EntryPlace | null;
}

export const ENTRIES: EntryContract[] = [
  {
    id: "start",
    group: "starting",
    title: "Start my own practice",
    promise: "What it takes to open, and when it covers its costs.",
    heading: "Your own practice",
    intention: "start",
    stage: "new",
    shape: { delivery: "in-person" },
    lead: [],
    place: null,
  },
  {
    id: "leave-job",
    group: "starting",
    title: "Leave my job for private practice",
    promise: "The month your own practice would draw level with your job.",
    heading: "Leaving your job",
    intention: "leave-job",
    stage: "new",
    shape: { delivery: "in-person" },
    lead: [],
    place: null,
  },
  {
    id: "group",
    group: "starting",
    title: "Plan a group practice",
    promise: "What three clinicians earn together, after paying the two you hire.",
    heading: "A group practice",
    intention: "start",
    focus: "group",
    stage: "new",
    shape: { size: "2-5", providerCount: 3, delivery: "in-person" },
    lead: [],
    place: "run",
  },
  {
    id: "costs",
    group: "starting",
    title: "See what a practice costs to run",
    promise: "Where the money goes each month, and what it takes to cover it.",
    heading: "What a practice costs",
    intention: "start",
    focus: "costs",
    stage: "new",
    shape: { delivery: "in-person" },
    lead: [],
    place: "run",
  },
  {
    id: "insurance",
    group: "running",
    title: "Accept insurance",
    promise: "The claims, the waiting for payment, and what it does to the money.",
    heading: "Taking insurance",
    intention: "software",
    focus: "insurance",
    stage: "established",
    shape: { payment: "cash" },
    lead: ["payment:both"],
    place: "paid",
  },
  {
    id: "telehealth",
    group: "running",
    title: "Offer telehealth",
    promise: "What seeing clients online changes, and what it leaves as it is.",
    heading: "Seeing clients online",
    intention: "software",
    focus: "telehealth",
    stage: "established",
    shape: { delivery: "in-person" },
    lead: ["delivery:hybrid", "delivery:telehealth"],
    place: "care",
  },
  {
    id: "add-clinician",
    group: "running",
    title: "Add a clinician",
    promise: "What one more clinician adds after their pay, and what it takes.",
    heading: "Adding a clinician",
    intention: "add-clinician",
    stage: "expanding",
    lead: ["team:+1"],
    place: "run",
  },
  {
    id: "choose-tool",
    group: "running",
    title: "Replace software",
    promise: "Options for notes, scheduling, billing or another part of the work.",
    heading: "Replacing software",
    intention: "choose-tool",
    stage: "established",
    // A replacement is the clinician's choice: the options open side by side, none previewed for them.
    lead: [],
    place: null,
  },
  {
    id: "admin",
    group: "running",
    title: "Reduce admin work",
    promise: "The work your tools leave to you, and setups that cover more of it.",
    heading: "Less admin work",
    intention: "software",
    focus: "admin",
    stage: "established",
    lead: ["tools:fill-open", "tools:deepest-coverage"],
    place: "tools",
  },
  {
    id: "improve",
    group: "running",
    title: "Improve my practice",
    promise: "Gaps, double spending and better setups for the practice you run.",
    heading: "Your practice",
    intention: "software",
    focus: "improve",
    stage: "updating",
    // The better setup only: covering what is open is "Reduce admin work"'s answer, never both entries' preview.
    lead: ["tools:best"],
    place: "tools",
  },
];

/** The entry a saved plan was opened from (older plans have no focus). */
export function entryOf(plan: { intention: PlanIntention; focus?: string } | undefined): EntryContract {
  if (!plan) return ENTRIES[0];
  const byFocus = plan.focus ? ENTRIES.find((e) => e.focus === plan.focus && e.intention === plan.intention) : undefined;
  if (byFocus) return byFocus;
  // "Rethink my software" became "Improve my practice".
  if (plan.intention === "software") return ENTRIES.find((e) => e.id === "improve")!;
  return ENTRIES.find((e) => e.intention === plan.intention && !e.focus) ?? ENTRIES[0];
}

export function entry(id: EntryId): EntryContract {
  return ENTRIES.find((e) => e.id === id) ?? ENTRIES[0];
}

/** Every value `?plan=` accepts: the entries, and the intentions older links name. */
export function entryFromParam(value: string | null): EntryContract | null {
  if (!value) return null;
  if (value === "software") return entry("improve");
  return ENTRIES.find((e) => e.id === value) ?? null;
}

/** The practice an entry opens on: the role's starting profile shaped by the entry. */
export function entryProfile(e: EntryContract, role: ClinicalRole = "therapist"): PracticeProfile {
  return { ...startingProfile(e.intention, role), stage: e.stage, ...(e.shape ?? {}) };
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
