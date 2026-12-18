import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { BOARD_NAME, isBoardMember, reviewAttribution, reviewedByLine } from "../attribution";

const ROOT = path.resolve(__dirname, "../../../..");
function records(dir: string): { file: string; editorial: Record<string, unknown> }[] {
  const out: { file: string; editorial: Record<string, unknown> }[] = [];
  const walk = (d: string) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const full = path.join(d, e.name);
      if (e.isDirectory()) walk(full);
      else if (e.name.endsWith(".json") && !e.name.endsWith(".legacy.json")) {
        try {
          const j = JSON.parse(fs.readFileSync(full, "utf8"));
          if (j && typeof j === "object" && j.editorial) out.push({ file: path.relative(ROOT, full), editorial: j.editorial });
        } catch {
          // not a record
        }
      }
    }
  };
  walk(path.join(ROOT, dir));
  return out;
}

describe("clinical review attribution", () => {
  it("shows the board's own designation for a dated board review", () => {
    const a = reviewAttribution({ reviewBoard: "HeyPsych Medical Review Board", lastReviewed: "2026-01-26", medicalReviewerIds: [] });
    expect(reviewedByLine(a)).toBe(`Reviewed by the ${BOARD_NAME}, January 2026`);
  });

  it("names a person only when they are on the board's roster", () => {
    expect(reviewedByLine(reviewAttribution({ reviewBoard: "official", lastReviewed: "2025-11-24", medicalReviewerIds: ["john-lee-md"] }))).toBe(`Reviewed by Dr. John Lee of the ${BOARD_NAME}, November 2025`);
    const ghost = reviewAttribution({ reviewBoard: "official", lastReviewed: "2025-11-24", medicalReviewerIds: ["board-certified-psychiatrists"] });
    expect(ghost.reviewers).toEqual([]);
    expect(reviewedByLine(ghost)).toBe(`Reviewed by the ${BOARD_NAME}, November 2025`);
  });

  it("claims no review without a board mark and a date", () => {
    expect(reviewedByLine(reviewAttribution({ lastReviewed: "2025-11-24" }))).toBeNull();
    expect(reviewedByLine(reviewAttribution({ reviewBoard: "official" }))).toBeNull();
  });

  it("no condition or treatment record names a reviewer who is not on the board", () => {
    const bad: string[] = [];
    for (const r of [...records("data/conditions"), ...records("data/treatments")]) {
      const ids = Array.isArray(r.editorial.medicalReviewerIds) ? (r.editorial.medicalReviewerIds as unknown[]) : [];
      for (const id of ids) if (typeof id !== "string" || !isBoardMember(id)) bad.push(`${r.file}: ${String(id)}`);
    }
    expect(bad).toEqual([]);
  });
});
