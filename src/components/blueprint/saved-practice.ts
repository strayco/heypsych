/**
 * The practice Practice Architect keeps in this browser, read without
 * loading Architect: whether there is one, whether it is the visitor's own
 * (anything entered, confirmed or already in use, the same test Architect
 * uses for "an example practice"), and its headcount. Local only; nothing
 * is sent anywhere. Browser-only: call it from an effect or a store snapshot.
 */

/** Practice Architect's saved practice (src/domains/architect/persistence/project-persistence.ts). */
const PRACTICE_KEY = "heypsych.architect.project.v3";

export interface SavedPractice {
  /** True once the visitor has made it theirs; false for the untouched example practice. */
  own: boolean;
  /** Clinicians, when the record states a whole number of at least one. */
  clinicians: number | null;
}

export function readSavedPractice(): SavedPractice | null {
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
    const own = Boolean(p.economics?.entered?.length || p.economics?.confirmed?.length || p.plan?.current?.length);
    const n = p.profile?.providerCount;
    return { own, clinicians: typeof n === "number" && Number.isInteger(n) && n >= 1 ? n : null };
  } catch {
    return null;
  }
}
