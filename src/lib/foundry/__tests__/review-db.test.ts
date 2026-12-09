/**
 * Review workflow against a real Postgres (localhost only):
 *   FOUNDRY_TEST_DB=postgres://<user>@localhost/<db> npx vitest run src/lib/foundry
 *
 * The database is reset at the start. Exercises the same code the Admin
 * review route calls: approve → live revision → the Architect catalog reads
 * the new value; reject; manual source check; rollback; clinical and
 * unmatched-quote rules; the gap encounter counter.
 */
import fs from "node:fs";
import path from "node:path";
import { beforeAll, describe, expect, it, vi } from "vitest";

// Outside Next there is no data cache: read live rows directly.
vi.mock("next/cache", () => ({
  unstable_cache: <T extends (...args: never[]) => unknown>(fn: T) => fn,
  revalidateTag: () => {},
}));

const DB = process.env.FOUNDRY_TEST_DB;
const local = !!DB && /^postgres(ql)?:\/\/[^@]+@(localhost|127\.0\.0\.1)(:\d+)?\//.test(DB);

describe.skipIf(!local)("foundry review on Postgres", () => {
  let store: typeof import("../store");
  let review: typeof import("../review");
  let catalog: typeof import("@/domains/architect/services/architect-catalog");
  let tools: typeof import("@/lib/tools/clinician-tool-service");

  beforeAll(async () => {
    delete process.env.SUPABASE_DB_URL;
    process.env.DATABASE_URL = DB;
    process.env.DATABASE_SSL = "disable";
    const { getDbPool } = await import("@/lib/config/db-pool");
    const pool = await getDbPool();
    await pool.query("drop table if exists public.hp_intelligence_events, public.hp_intelligence_candidates, public.hp_gap_encounters, public.hp_live_revisions cascade");
    store = await import("../store");
    review = await import("../review");
    catalog = await import("@/domains/architect/services/architect-catalog");
    tools = await import("@/lib/tools/clinician-tool-service");
    tools.ClinicianToolService.clearCache();
    const rows = JSON.parse(fs.readFileSync(path.join(process.cwd(), "data/intelligence/research/2026-12-09-pricing-candidates.validated.json"), "utf8")) as { priority: number; candidate: never }[];
    for (const r of rows) await store.submitCandidate(r.candidate, r.priority, "test");
  });

  const ctx = { actor: "test-admin" };

  it("approving publishes through live updates and the Architect catalog reads it", async () => {
    const before = await catalog.loadArchitectCatalog();
    expect(before.metadataMap.get("mentalyc")?.pricing?.minPriceCents).toBeUndefined();

    const published = await review.approveCandidate("cand_mentalyc-starting-price-2026-12", ctx);
    expect(published.candidate.reviewState).toBe("published");
    expect(published.liveRevisionId).toBeGreaterThan(0);
    expect(published.candidate.history.map((h) => h.action)).toEqual(["validated → approved", "approved → published"]);

    const after = await catalog.loadArchitectCatalog();
    expect(after.version).not.toBe(before.version);
    expect(after.metadataMap.get("mentalyc")?.pricing?.minPriceCents).toBe(1999);
    expect(after.displayMap.get("mentalyc")?.priceVerifiedOn).toBe("2026-12-09");
    expect(tools.ClinicianToolService.getLiveStatus().errors).toEqual([]);
  });

  it("a second approval of the same tool keeps the first live change (overlays merge)", async () => {
    await review.approveCandidate("cand_mentalyc-valant-integration-2026-12", ctx);
    const after = await catalog.loadArchitectCatalog();
    const m = after.metadataMap.get("mentalyc")!;
    expect(m.pricing?.minPriceCents).toBe(1999);
    expect(m.integrations.some((i) => i.targetSlug === "valant-ehr-suite")).toBe(true);
  });

  it("refuses to approve what is not validated, and never treats AI output as proof", async () => {
    await expect(review.approveCandidate("cand_zoom-healthcare-price-2026-12", ctx)).rejects.toThrow(/validated or corrected/);
    // Blocked source: a human must say how they checked before it can be approved.
    await expect(review.approveCandidate("cand_goodtherapy-reverify-2026-12", ctx)).rejects.toThrow(/validated or corrected/);
    await expect(review.overrideValidate("cand_goodtherapy-reverify-2026-12", { ...ctx, note: "short" })).rejects.toThrow(/10\+/);
    await review.overrideValidate("cand_goodtherapy-reverify-2026-12", { ...ctx, note: "Opened the page in a browser on 2026-12-09: Basic $30.95/mo" });
    await expect(review.approveCandidate("cand_goodtherapy-reverify-2026-12", ctx)).rejects.toThrow(/override note/);
    const ok = await review.approveCandidate("cand_goodtherapy-reverify-2026-12", { ...ctx, overrideNote: "Quote confirmed by hand in the browser" });
    expect(ok.candidate.reviewState).toBe("published");
  });

  it("clinical changes need a named medical board reviewer", async () => {
    const stored = await store.getCandidate("cand_theraplatform-reverify-2026-12");
    const clinical = { ...stored!.candidate, id: "cand_test-clinical-gate", riskTier: "clinical" as const, reviewState: "validated" as const };
    await store.submitCandidate(clinical, 0, "test");
    await expect(review.approveCandidate("cand_test-clinical-gate", ctx)).rejects.toThrow(/board reviewer/);
    await expect(review.approveCandidate("cand_test-clinical-gate", { ...ctx, boardReviewerId: "not-a-reviewer" })).rejects.toThrow(/board reviewer/);
  });

  it("rejects with a reason, and rollback restores what was live before", async () => {
    await expect(review.rejectCandidate("cand_upheal-pricing-2026-12", { ...ctx, reason: "" })).rejects.toThrow();
    const rejected = await review.rejectCandidate("cand_upheal-pricing-2026-12", { ...ctx, reason: "Group pricing unclear; re-research" });
    expect(rejected.candidate.reviewState).toBe("rejected");

    await review.approveCandidate("cand_therapyden-premium-price-2026-12", ctx);
    expect((await catalog.loadArchitectCatalog()).displayMap.get("therapyden")?.priceVerifiedOn).toBe("2026-12-09");
    const rolled = await review.rollbackCandidate("cand_therapyden-premium-price-2026-12", ctx);
    expect(rolled.candidate.reviewState).toBe("rolled-back");
    const after = await catalog.loadArchitectCatalog();
    expect(after.displayMap.get("therapyden")?.priceVerifiedOn).toBeUndefined(); // back to the reviewed file
    // History is append-only.
    const events = await store.candidateEvents("cand_therapyden-premium-price-2026-12");
    expect(events.map((e) => e.toState)).toEqual(["validated", "approved", "published", "rolled-back"]);
  });

  it("transitions the contract forbids are refused", async () => {
    await expect(store.transitionCandidate("cand_upheal-pricing-2026-12", "approved", "test")).rejects.toThrow(/Cannot move/);
  });

  it("counts gap encounters anonymously, per gap per day", async () => {
    await store.recordGapEncounters(["pricing-unknown:mentalyc", "integration-unknown:heard+theranest"]);
    await store.recordGapEncounters(["pricing-unknown:mentalyc"]);
    const counts = await store.gapEncounterCounts(1);
    expect(counts["pricing-unknown:mentalyc"]).toBe(2);
    const { getDbPool } = await import("@/lib/config/db-pool");
    const cols = await (await getDbPool()).query("select column_name from information_schema.columns where table_name = 'hp_gap_encounters' order by 1");
    expect(cols.rows.map((r) => r.column_name)).toEqual(["count", "day", "gap_id"]);
  });
});
