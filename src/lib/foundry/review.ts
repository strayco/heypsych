/**
 * Foundry review actions (server only).
 *
 * Approval publishes through Admin live updates (hp_live_revisions), so a
 * reviewed change gets the same validation, history and one-step rollback
 * as a hand edit, and current native intelligence reads it on the next
 * request. Purchased reports keep their snapshots.
 *
 * Rules enforced here, not in the UI:
 * - Only validated or corrected candidates can be approved.
 * - A quote that was not machine-matched needs a written override.
 * - Clinical-tier changes need a named medical board reviewer from
 *   data/editorial/reviewers; nothing is labelled board-reviewed otherwise.
 * - Published values merge with any overlay already published for the tool,
 *   so approving a price never drops an unrelated live edit.
 */

import fs from "node:fs";
import path from "node:path";
import { approvalRequirement, type CandidateUpdate } from "@/domains/intelligence/asset";
import { validateToolOverlay, pickEditable } from "@/lib/live/apply-tools";
import { history, publishValue, readPublished, rollbackTo } from "@/lib/live/store";
import { ClinicianToolService } from "@/lib/tools/clinician-tool-service";
import { FoundryError, getCandidate, transitionCandidate, type StoredCandidate } from "./store";

export interface ReviewContext {
  /** Who acted (admin label). */
  actor: string;
  /** Invalidate the live tools cache after a publish (the route passes revalidateTag). */
  revalidate?: () => void;
  /** Write the evidence file under data/intelligence/evidence (dev and scripts). */
  writeEvidence?: boolean;
}

function boardReviewerIds(): Set<string> {
  try {
    const file = path.join(process.cwd(), "data/editorial/reviewers/medical-review-board.json");
    const board = JSON.parse(fs.readFileSync(file, "utf8")) as { reviewers?: { id: string }[] };
    return new Set((board.reviewers ?? []).map((r) => r.id));
  } catch {
    return new Set();
  }
}

/** The overlay to publish: what is live now for the tool, plus this change. */
async function mergedOverlay(c: CandidateUpdate): Promise<Record<string, unknown>> {
  const base = await ClinicianToolService.getBaseTool(c.entity.slug);
  if (!base) throw new FoundryError(`No reviewed record "${c.entity.slug}"`, 404);
  const live = (await readPublished(["tool"])).find((r) => r.key === c.entity.slug);
  const current = live && live.value && typeof live.value === "object" ? (live.value as Record<string, unknown>) : {};
  const next: Record<string, unknown> = { ...current, ...pickEditable(c.overlay) };

  // A verified price carries the date it was read from the source.
  if ((c.domain === "pricing" || c.domain === "pricing-basis") && next.pricing && typeof next.pricing === "object") {
    const retrieved = c.sources.map((s) => s.retrievedAt.slice(0, 10)).sort().at(-1)!;
    const note = `Verified from ${c.sources[0].url} on ${retrieved} (foundry ${c.id}).`;
    const pricing = next.pricing as Record<string, unknown>;
    next.pricing = { ...pricing, last_verified: retrieved, notes: [pricing.notes, note].filter(Boolean).join(" ").slice(0, 1_000) };
  }

  const checked = validateToolOverlay(base, next);
  if (!checked.ok) throw new FoundryError(`Overlay no longer valid: ${checked.error}`, 422);
  // Store only fields that differ from the reviewed file, like Admin does.
  return Object.fromEntries(Object.entries(next).filter(([k, v]) => JSON.stringify(v) !== JSON.stringify((base as Record<string, unknown>)[k])));
}

function writeEvidence(stored: StoredCandidate, revisionId: number) {
  const dir = path.join(process.cwd(), "data/intelligence/evidence", stored.candidate.entity.slug);
  fs.mkdirSync(dir, { recursive: true });
  const record = { ...stored.candidate, liveRevisionId: revisionId, exportedAt: new Date().toISOString() };
  fs.writeFileSync(path.join(dir, `${stored.candidate.id}.json`), `${JSON.stringify(record, null, 2)}\n`);
}

export async function approveCandidate(
  id: string,
  ctx: ReviewContext & { overrideNote?: string; boardReviewerId?: string; note?: string }
): Promise<StoredCandidate> {
  const stored = await getCandidate(id);
  if (!stored) throw new FoundryError("Candidate not found", 404);
  const c = stored.candidate;
  if (c.reviewState !== "validated" && c.reviewState !== "corrected") {
    throw new FoundryError(`Only validated or corrected candidates can be approved (this one is ${c.reviewState})`, 409);
  }
  const req = approvalRequirement(c);
  if (req.needsBoardReviewer) {
    if (!ctx.boardReviewerId || !boardReviewerIds().has(ctx.boardReviewerId)) {
      throw new FoundryError("Clinical changes need a named medical board reviewer", 403);
    }
  }
  if (req.needsOverrideNote && !(ctx.overrideNote && ctx.overrideNote.trim().length >= 10)) {
    throw new FoundryError("The quote was not machine-matched: write an override note (10+ characters) saying how you checked it", 422);
  }
  if (c.domain === "setup-fee") {
    throw new FoundryError("Setup fees have no field in the catalog schema yet; this candidate can be recorded but not published", 422);
  }

  const reviewer = req.needsBoardReviewer ? `${ctx.actor} with board reviewer ${ctx.boardReviewerId}` : ctx.actor;
  const approved = await transitionCandidate(id, "approved", reviewer, {
    note: [ctx.note, ctx.overrideNote && `Override: ${ctx.overrideNote}`].filter(Boolean).join(" · ") || undefined,
    review: true,
  });
  const overlay = await mergedOverlay(approved.candidate);
  const revision = await publishValue("tool", c.entity.slug, overlay, `Foundry ${c.id}: ${c.changeKind} to ${c.attribute}`, `foundry:${ctx.actor}`);
  const published = await transitionCandidate(id, "published", `foundry:${ctx.actor}`, { note: `Live revision ${revision.id}`, liveRevisionId: revision.id });
  try {
    ctx.revalidate?.();
  } catch {
    // outside a request (scripts/tests): the next cold read picks it up
  }
  if (ctx.writeEvidence) {
    try {
      writeEvidence(published, revision.id);
    } catch (error) {
      console.warn("[foundry] evidence file not written:", error instanceof Error ? error.message : error);
    }
  }
  return published;
}

/** A reviewer fixes the proposed value (and overlay), then approves. */
export async function correctAndApprove(
  id: string,
  correction: { proposedValue: unknown; overlay: Record<string, unknown>; note: string },
  ctx: ReviewContext & { overrideNote?: string; boardReviewerId?: string }
): Promise<StoredCandidate> {
  const stored = await getCandidate(id);
  if (!stored) throw new FoundryError("Candidate not found", 404);
  const base = await ClinicianToolService.getBaseTool(stored.candidate.entity.slug);
  if (!base) throw new FoundryError("Unknown entity", 404);
  const check = validateToolOverlay(base, correction.overlay);
  if (!check.ok) throw new FoundryError(`Corrected overlay is not valid: ${check.error}`, 422);
  if (correction.note.trim().length < 10) throw new FoundryError("Say what you corrected (10+ characters)", 422);
  await transitionCandidate(id, "corrected", ctx.actor, {
    note: correction.note,
    patch: { proposedValue: correction.proposedValue, overlay: correction.overlay },
    review: true,
  });
  return approveCandidate(id, ctx);
}

export async function rejectCandidate(id: string, ctx: ReviewContext & { reason: string }): Promise<StoredCandidate> {
  if (ctx.reason.trim().length < 5) throw new FoundryError("Give a reason for rejecting", 422);
  return transitionCandidate(id, "rejected", ctx.actor, { note: ctx.reason, review: true });
}

/**
 * A human confirms a source the validator could not read (blocked page),
 * moving the candidate to validated. The note is kept with it.
 */
export async function overrideValidate(id: string, ctx: ReviewContext & { note: string }): Promise<StoredCandidate> {
  const stored = await getCandidate(id);
  if (!stored) throw new FoundryError("Candidate not found", 404);
  if (stored.candidate.verification !== "fetch-blocked") throw new FoundryError("Only candidates whose source could not be read need a manual check", 409);
  if (ctx.note.trim().length < 10) throw new FoundryError("Say how you checked the source (10+ characters)", 422);
  return transitionCandidate(id, "validated", ctx.actor, { note: `Manual source check: ${ctx.note}`, review: true });
}

/** Restore what was live before this candidate was published. */
export async function rollbackCandidate(id: string, ctx: ReviewContext): Promise<StoredCandidate> {
  const stored = await getCandidate(id);
  if (!stored) throw new FoundryError("Candidate not found", 404);
  if (stored.candidate.reviewState !== "published" || stored.liveRevisionId === null) {
    throw new FoundryError("Only a published candidate can be rolled back", 409);
  }
  const revisions = await history("tool", stored.candidate.entity.slug, 200);
  const prior = revisions.find((r) => r.id < stored.liveRevisionId! && (r.status === "published" || r.status === "superseded"));
  const revision = prior
    ? await rollbackTo(prior.id, `foundry:${ctx.actor}`)
    : await publishValue("tool", stored.candidate.entity.slug, null, `Rollback of foundry ${id}: back to the reviewed file`, `foundry:${ctx.actor}`);
  const rolled = await transitionCandidate(id, "rolled-back", ctx.actor, { note: `Restored with live revision ${revision.id}`, review: true });
  try {
    ctx.revalidate?.();
  } catch {
    // outside a request
  }
  return rolled;
}
