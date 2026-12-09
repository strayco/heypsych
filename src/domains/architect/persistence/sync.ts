/**
 * Practice sync rules (pure). Decides what to do when a signed-in browser
 * meets the account's saved practices. Never overwrites silently: when both
 * sides changed, the answer is a conflict the clinician resolves.
 *
 * The browser keeps a link to the server practice it last synced
 * (`hp:practice-link`): the practice id, the server revision it saw, and
 * the local `updatedAt` at that moment. Comparing those with the current
 * local project and server revision tells which side moved.
 */

export const PRACTICE_LINK_KEY = "hp:practice-link";

export interface PracticeLink {
  /** Account the link belongs to; a different signed-in account ignores it. */
  email: string;
  practiceId: string;
  /** Server revision last seen. */
  revision: number;
  /** Local project's updatedAt when it last matched the server. */
  syncedUpdatedAt: string;
}

export interface LocalState {
  updatedAt: string;
  /** False for a fresh, untouched project (nothing worth keeping). */
  hasContent: boolean;
}

export interface ServerRef {
  id: string;
  revision: number;
}

export type SyncAction =
  | { kind: "none" }
  | { kind: "in-sync"; practiceId: string }
  | { kind: "import" }
  | { kind: "push"; practiceId: string; baseRevision: number }
  | { kind: "adopt"; practiceId: string }
  | { kind: "conflict"; practiceId: string };

export function reconcile(params: {
  email: string;
  local: LocalState;
  link: PracticeLink | null;
  /** The linked practice as the server has it, or null if it no longer exists. */
  linked: ServerRef | null;
  /** The account's most recently updated practice, when there is no usable link. */
  latest: ServerRef | null;
}): SyncAction {
  const link = params.link && params.link.email === params.email ? params.link : null;
  const localChanged = !link || params.local.updatedAt !== link.syncedUpdatedAt;

  if (link && params.linked && params.linked.id === link.practiceId) {
    const serverChanged = params.linked.revision !== link.revision;
    if (!serverChanged) return localChanged ? { kind: "push", practiceId: link.practiceId, baseRevision: link.revision } : { kind: "in-sync", practiceId: link.practiceId };
    return localChanged ? { kind: "conflict", practiceId: link.practiceId } : { kind: "adopt", practiceId: link.practiceId };
  }

  // No usable link (first sign-in here, another account, or the linked
  // practice was deleted on another device).
  if (!params.latest) return params.local.hasContent ? { kind: "import" } : { kind: "none" };
  if (!params.local.hasContent) return { kind: "adopt", practiceId: params.latest.id };
  return { kind: "conflict", practiceId: params.latest.id };
}

export function readLink(): PracticeLink | null {
  try {
    const raw = window.localStorage.getItem(PRACTICE_LINK_KEY);
    if (!raw) return null;
    const v = JSON.parse(raw) as Partial<PracticeLink>;
    if (typeof v.email !== "string" || typeof v.practiceId !== "string" || typeof v.revision !== "number" || typeof v.syncedUpdatedAt !== "string") return null;
    return v as PracticeLink;
  } catch {
    return null;
  }
}

export function writeLink(link: PracticeLink | null): void {
  try {
    if (link) window.localStorage.setItem(PRACTICE_LINK_KEY, JSON.stringify(link));
    else window.localStorage.removeItem(PRACTICE_LINK_KEY);
  } catch {
    // storage unavailable: the next load reconciles again
  }
}
