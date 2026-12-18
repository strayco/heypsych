/**
 * Practice environments: the illustrated room at the centre of Practice
 * Architect's model of a practice.
 *
 * One painting per kind of practice, shipped as static files. Solo therapy
 * is drawn (the founder's approved painting, cut from the Practice Architect
 * design). Psychiatry, group and multidisciplinary practices have keys ready
 * for their own art and show the consulting room until it exists, since
 * each still sees clients in one. A practice that sees clients only online
 * shows no room: a picture of an office would claim one the practice does
 * not have, so its centre says how it sees clients instead.
 *
 * A painting stands for a kind of practice, never for the visitor's own
 * office or the equipment they have bought, and its alternative text says
 * it is an illustration.
 */

import type { PracticeProfile } from "@/domains/architect/schemas/practice-project";

export type PracticeEnvironmentId = "solo-therapy" | "psychiatry" | "telehealth" | "group" | "multidisciplinary";

export interface PracticeEnvironmentArt {
  /** WebP first, PNG for browsers without it. Versioned so a redraw replaces cached copies. */
  webp: string;
  png: string;
  width: number;
  height: number;
  alt: string;
}

export interface PracticeEnvironment {
  id: PracticeEnvironmentId;
  /** The painting, or null when the practice has no room to show. */
  art: PracticeEnvironmentArt | null;
  /** Whether this kind has art of its own yet (false: it shows another kind's painting, or none). */
  drawn: boolean;
  /** Said in place of a room when there is none. */
  caption: string | null;
}

/** Never larger than the file: the painting is 412 pixels square. */
export const ENVIRONMENT_MAX_SIZE = 412;

const CONSULTING_ROOM: PracticeEnvironmentArt = {
  webp: "/illustrations/practice/solo-therapy.webp?v=1",
  png: "/illustrations/practice/solo-therapy.png?v=1",
  width: 412,
  height: 412,
  alt: "An illustrated therapy room: two armchairs facing each other across a low table, beside a tall window and a bookcase.",
};

export const PRACTICE_ENVIRONMENTS: Record<PracticeEnvironmentId, PracticeEnvironment> = {
  "solo-therapy": { id: "solo-therapy", art: CONSULTING_ROOM, drawn: true, caption: null },
  psychiatry: { id: "psychiatry", art: CONSULTING_ROOM, drawn: false, caption: null },
  group: { id: "group", art: CONSULTING_ROOM, drawn: false, caption: null },
  multidisciplinary: { id: "multidisciplinary", art: CONSULTING_ROOM, drawn: false, caption: null },
  telehealth: { id: "telehealth", art: null, drawn: false, caption: "Seen online" },
};

const PRESCRIBING_ROLES = new Set(["psychiatrist", "psychiatric-np"]);

/** The environment for a practice's shape: how it sees clients first, then who works in it. */
export function environmentFor(profile: Pick<PracticeProfile, "delivery" | "roles" | "services" | "providerCount" | "size">): PracticeEnvironment {
  if (profile.delivery === "telehealth") return PRACTICE_ENVIRONMENTS.telehealth;
  const roles = new Set(profile.roles ?? []);
  const prescribing = (profile.services ?? []).includes("medication-management") || [...roles].some((r) => PRESCRIBING_ROLES.has(r));
  const several = (profile.providerCount ?? 1) > 1 || (profile.size !== undefined && profile.size !== "solo");
  if (several && roles.size > 1) return PRACTICE_ENVIRONMENTS.multidisciplinary;
  if (several) return PRACTICE_ENVIRONMENTS.group;
  if (prescribing) return PRACTICE_ENVIRONMENTS.psychiatry;
  return PRACTICE_ENVIRONMENTS["solo-therapy"];
}
