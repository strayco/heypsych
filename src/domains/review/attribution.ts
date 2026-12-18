/**
 * Clinical review attribution, one model for every clinical page.
 *
 * Board review and individual attribution are separate facts. A record that
 * carries a board review with a date shows "Reviewed by the <board>"; a person
 * is named only when the record's reviewer id resolves to a member of the
 * board's own roster (data/editorial/reviewers/medical-review-board.json).
 * Nothing here invents a name, credential or date: a missing date means no
 * review line, an unknown id is ignored, and the board's designation is read
 * from its record.
 */

import roster from "../../../data/editorial/reviewers/medical-review-board.json";

export const BOARD_NAME: string = roster.organization?.name ?? "HeyPsych Medical Review Board";
export const BOARD_URL = "/about/medical-review-board";

const MEMBERS = new Map(roster.reviewers.map((r) => [r.id, r]));

export interface ReviewAttribution {
  /** The board's designation, when the record carries a dated board review. */
  board: string | null;
  /** Roster members the record names. */
  reviewers: { id: string; name: string }[];
  /** ISO date of the last review, only when a board or a roster member reviewed it. */
  reviewed: string | null;
  /** ISO date of the last update, when it is later than the review. */
  updated: string | null;
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const validDate = (v: unknown): string | null => (typeof v === "string" && !Number.isNaN(new Date(v).getTime()) ? v : null);

/** Is this id a member of the review board? */
export function isBoardMember(id: string): boolean {
  return MEMBERS.has(id);
}

export function reviewAttribution(editorial: unknown): ReviewAttribution {
  const e = isObj(editorial) ? editorial : {};
  const ids = Array.isArray(e.medicalReviewerIds) ? e.medicalReviewerIds.filter((r): r is string => typeof r === "string") : [];
  const reviewers = ids.filter(isBoardMember).map((id) => ({ id, name: MEMBERS.get(id)!.name }));
  const boardMark = typeof e.reviewBoard === "string" ? e.reviewBoard.trim() : "";
  const byBoard = boardMark === "official" || boardMark === BOARD_NAME;
  const date = validDate(e.lastReviewed);
  const reviewed = date && (byBoard || reviewers.length > 0) ? date : null;
  const updatedRaw = validDate(e.lastUpdated);
  // A later month only: an edit days after the review is part of it.
  const monthKey = (iso: string) => iso.slice(0, 7);
  const updated = reviewed && updatedRaw && monthKey(updatedRaw) > monthKey(reviewed) ? updatedRaw : null;
  return { board: reviewed && (byBoard || reviewers.length) ? BOARD_NAME : null, reviewers: reviewed ? reviewers : [], reviewed, updated };
}

const monthYear = (iso: string) => new Date(iso).toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" });

/** "Reviewed by the HeyPsych Medical Review Board, November 2025", or with the named member; null when there was no review. */
export function reviewedByLine(a: ReviewAttribution): string | null {
  if (!a.reviewed || !a.board) return null;
  const who = a.reviewers.length ? `${a.reviewers.map((r) => r.name).join(" and ")} of the ${a.board}` : `the ${a.board}`;
  return `Reviewed by ${who}, ${monthYear(a.reviewed)}`;
}

/** "Updated December 2026", when the page changed after its review. */
export function updatedLine(a: ReviewAttribution): string | null {
  return a.updated ? `updated ${monthYear(a.updated)}` : null;
}
