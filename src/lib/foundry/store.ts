/**
 * Foundry store (server only): candidates, their review history, and
 * anonymous gap-encounter counts. Same bootstrap pattern as
 * src/lib/live/store.ts and src/lib/commerce/store.ts.
 */

import type { PoolClient } from "pg";
import { getDbPool } from "@/lib/config/db-pool";
import { CandidateUpdateZ, canTransition, type CandidateUpdate, type ReviewState } from "@/domains/intelligence/asset";
import { FOUNDRY_SCHEMA_SQL } from "./schema-sql";

let schemaPromise: Promise<void> | null = null;

export function ensureFoundrySchema(): Promise<void> {
  if (!schemaPromise) {
    schemaPromise = (async () => {
      const pool = await getDbPool();
      const { rows } = await pool.query(
        "select to_regclass('public.hp_intelligence_candidates') is not null and to_regclass('public.hp_gap_encounters') is not null as present"
      );
      if (rows[0]?.present) return;
      const client = await pool.connect();
      try {
        await client.query("begin");
        await client.query("select pg_advisory_xact_lock(hashtext('hp_foundry_schema'))");
        await client.query(FOUNDRY_SCHEMA_SQL);
        await client.query("commit");
      } catch (error) {
        await client.query("rollback").catch(() => {});
        throw error;
      } finally {
        client.release();
      }
    })().catch((error) => {
      schemaPromise = null;
      throw error;
    });
  }
  return schemaPromise;
}

async function tx<T>(fn: (c: PoolClient) => Promise<T>): Promise<T> {
  await ensureFoundrySchema();
  const pool = await getDbPool();
  const client = await pool.connect();
  try {
    await client.query("begin");
    const result = await fn(client);
    await client.query("commit");
    return result;
  } catch (error) {
    await client.query("rollback").catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}

export class FoundryError extends Error {
  constructor(message: string, public status = 400) {
    super(message);
  }
}

export interface StoredCandidate {
  candidate: CandidateUpdate;
  priority: number;
  createdAt: string;
  updatedAt: string;
  reviewedBy: string | null;
  reviewedAt: string | null;
  liveRevisionId: number | null;
}

export interface CandidateEvent {
  id: number;
  at: string;
  actor: string;
  action: string;
  fromState: string | null;
  toState: string | null;
  note: string | null;
}

function toStored(r: Record<string, unknown>): StoredCandidate {
  const parsed = CandidateUpdateZ.parse(r.payload);
  return {
    candidate: { ...parsed, reviewState: r.review_state as ReviewState },
    priority: Number(r.priority),
    createdAt: new Date(r.created_at as string).toISOString(),
    updatedAt: new Date(r.updated_at as string).toISOString(),
    reviewedBy: (r.reviewed_by as string | null) ?? null,
    reviewedAt: r.reviewed_at ? new Date(r.reviewed_at as string).toISOString() : null,
    liveRevisionId: r.live_revision_id === null || r.live_revision_id === undefined ? null : Number(r.live_revision_id),
  };
}

/**
 * Insert a candidate, or replace one that has not been reviewed yet. A
 * candidate a human has acted on (approved, published, rejected…) is never
 * overwritten by a later pipeline run.
 */
export async function submitCandidate(candidate: CandidateUpdate, priority: number, actor: string): Promise<{ stored: boolean; reason?: string }> {
  const c = CandidateUpdateZ.parse(candidate);
  return tx(async (client) => {
    const existing = await client.query("select review_state from public.hp_intelligence_candidates where id = $1 for update", [c.id]);
    if (existing.rows[0] && !["candidate", "validated"].includes(existing.rows[0].review_state)) {
      return { stored: false, reason: `Already ${existing.rows[0].review_state}; not replaced` };
    }
    await client.query(
      `insert into public.hp_intelligence_candidates (id, domain, entity_slug, attribute, payload, review_state, priority)
       values ($1, $2, $3, $4, $5, $6, $7)
       on conflict (id) do update set payload = excluded.payload, review_state = excluded.review_state, priority = excluded.priority, updated_at = now()`,
      [c.id, c.domain, c.entity.slug, c.attribute, JSON.stringify(c), c.reviewState, priority]
    );
    await client.query(
      `insert into public.hp_intelligence_events (candidate_id, actor, action, from_state, to_state, note) values ($1, $2, $3, $4, $5, $6)`,
      [c.id, actor, existing.rows[0] ? "resubmitted" : "submitted", existing.rows[0]?.review_state ?? null, c.reviewState, null]
    );
    return { stored: true };
  });
}

export async function getCandidate(id: string): Promise<StoredCandidate | null> {
  await ensureFoundrySchema();
  const pool = await getDbPool();
  const { rows } = await pool.query("select * from public.hp_intelligence_candidates where id = $1", [id]);
  return rows[0] ? toStored(rows[0]) : null;
}

export async function listCandidates(states?: ReviewState[], limit = 200): Promise<StoredCandidate[]> {
  await ensureFoundrySchema();
  const pool = await getDbPool();
  const { rows } = states
    ? await pool.query(
        "select * from public.hp_intelligence_candidates where review_state = any($1) order by priority desc, created_at limit $2",
        [states, limit]
      )
    : await pool.query("select * from public.hp_intelligence_candidates order by updated_at desc limit $1", [limit]);
  return rows.map(toStored);
}

export async function candidateEvents(id: string): Promise<CandidateEvent[]> {
  await ensureFoundrySchema();
  const pool = await getDbPool();
  const { rows } = await pool.query("select * from public.hp_intelligence_events where candidate_id = $1 order by id", [id]);
  return rows.map((r) => ({
    id: Number(r.id),
    at: new Date(r.at).toISOString(),
    actor: r.actor,
    action: r.action,
    fromState: r.from_state,
    toState: r.to_state,
    note: r.note,
  }));
}

/**
 * Move a candidate to a new review state, refusing any transition the
 * contract does not allow. `patch` replaces payload fields (a reviewer's
 * correction); history is appended, never rewritten.
 */
export async function transitionCandidate(
  id: string,
  to: ReviewState,
  actor: string,
  options: { note?: string; patch?: Partial<CandidateUpdate>; liveRevisionId?: number | null; review?: boolean } = {}
): Promise<StoredCandidate> {
  return tx(async (client) => {
    const { rows } = await client.query("select * from public.hp_intelligence_candidates where id = $1 for update", [id]);
    if (!rows[0]) throw new FoundryError("Candidate not found", 404);
    const current = toStored(rows[0]);
    const from = current.candidate.reviewState;
    if (!canTransition(from, to)) throw new FoundryError(`Cannot move a ${from} candidate to ${to}`, 409);
    const at = new Date().toISOString();
    const next = CandidateUpdateZ.parse({
      ...current.candidate,
      ...options.patch,
      reviewState: to,
      history: [...current.candidate.history, { at, by: actor, action: `${from} → ${to}`, note: options.note }],
    });
    await client.query(
      `update public.hp_intelligence_candidates
         set payload = $2, review_state = $3, updated_at = now(),
             reviewed_by = case when $4 then $5 else reviewed_by end,
             reviewed_at = case when $4 then now() else reviewed_at end,
             live_revision_id = coalesce($6, live_revision_id)
       where id = $1`,
      [id, JSON.stringify(next), to, options.review ?? false, actor, options.liveRevisionId ?? null]
    );
    await client.query(
      `insert into public.hp_intelligence_events (candidate_id, actor, action, from_state, to_state, note) values ($1, $2, $3, $4, $5, $6)`,
      [id, actor, "transition", from, to, options.note ?? null]
    );
    const updated = await client.query("select * from public.hp_intelligence_candidates where id = $1", [id]);
    return toStored(updated.rows[0]);
  });
}

// ============================================================================
// GAP ENCOUNTERS (anonymous daily counts)
// ============================================================================

export async function recordGapEncounters(gapIds: string[], day = new Date().toISOString().slice(0, 10)): Promise<void> {
  if (gapIds.length === 0) return;
  await ensureFoundrySchema();
  const pool = await getDbPool();
  await pool.query(
    `insert into public.hp_gap_encounters (gap_id, day, count)
       select g, $2::date, 1 from unnest($1::text[]) as g
     on conflict (gap_id, day) do update set count = public.hp_gap_encounters.count + 1`,
    [gapIds, day]
  );
}

/** Total encounters per gap id over the last `days` days. */
export async function gapEncounterCounts(days = 30): Promise<Record<string, number>> {
  await ensureFoundrySchema();
  const pool = await getDbPool();
  const { rows } = await pool.query(
    "select gap_id, sum(count)::int as n from public.hp_gap_encounters where day >= current_date - $1::int group by gap_id",
    [days]
  );
  return Object.fromEntries(rows.map((r) => [r.gap_id, Number(r.n)]));
}
