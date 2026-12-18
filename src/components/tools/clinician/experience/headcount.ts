"use client";

/**
 * One headcount for a profile: the cost answer and the plan list price the
 * product at the same number of clinicians, so changing it in one changes
 * both. It starts at the practice saved in this browser by Practice
 * Architect when that practice is the visitor's own (anything entered,
 * confirmed or already in use), else at one clinician. Read once, locally;
 * nothing is sent anywhere.
 */

import { useSyncExternalStore } from "react";

/** Practice Architect's saved practice (src/domains/architect/persistence/project-persistence.ts). */
const PRACTICE_KEY = "heypsych.architect.project.v3";

export interface Headcount {
  clinicians: number;
  /** True while the number is the saved practice's own, untouched here. */
  fromPractice: boolean;
}

const DEFAULT: Headcount = { clinicians: 1, fromPractice: false };

/** The saved practice's clinicians, when the practice is the visitor's own rather than the untouched example. */
function savedClinicians(): number | null {
  try {
    const raw = window.localStorage.getItem(PRACTICE_KEY);
    if (!raw) return null;
    const p = JSON.parse(raw) as {
      onboardingComplete?: boolean;
      profile?: { providerCount?: unknown };
      economics?: { entered?: unknown[]; confirmed?: unknown[] };
      plan?: { current?: unknown[] };
    };
    if (!p?.onboardingComplete) return null;
    // The same test Practice Architect uses for "an example practice": nothing entered, confirmed or in use.
    const own = Boolean(p.economics?.entered?.length || p.economics?.confirmed?.length || p.plan?.current?.length);
    const n = p.profile?.providerCount;
    return own && typeof n === "number" && Number.isInteger(n) && n >= 1 ? n : null;
  } catch {
    return null;
  }
}

let state: Headcount | null = null;
const listeners = new Set<() => void>();

function snapshot(): Headcount {
  if (state === null) {
    const n = savedClinicians();
    state = n ? { clinicians: n, fromPractice: true } : DEFAULT;
  }
  return state;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function setClinicians(n: number) {
  state = { clinicians: Math.max(1, Math.round(n)), fromPractice: false };
  for (const l of listeners) l();
}

/** The profile's headcount, clamped to what the product's estimates cover. The server renders one clinician. */
export function useHeadcount(max: number): Headcount {
  const h = useSyncExternalStore(subscribe, snapshot, () => DEFAULT);
  return h.clinicians > max ? { clinicians: max, fromPractice: h.fromPractice } : h;
}
