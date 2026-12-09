-- 050: Intelligence foundry. Candidate updates (the asset contract in
-- src/domains/intelligence/asset.ts), their append-only review history,
-- and anonymous daily counts of knowledge gaps shown to clinicians.
-- Additive and safe to re-run. No existing table is touched.
--
-- Production never reads candidates: only an approved candidate published
-- through hp_live_revisions (migration 047) reaches the catalog.
-- hp_gap_encounters holds gap ids and counts only: no session, IP, user or
-- practice data.
--
-- Private: RLS on with no policies. Kept identical to
-- src/lib/foundry/schema-sql.ts.

begin;
create table if not exists public.hp_intelligence_candidates (
  id                text primary key check (id ~ '^cand_[a-z0-9-]{6,80}$'),
  domain            text not null,
  entity_slug       text not null,
  attribute         text not null,
  payload           jsonb not null,
  review_state      text not null check (review_state in ('candidate','validated','rejected','corrected','approved','published','rolled-back')),
  priority          integer not null default 0,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  reviewed_by       text,
  reviewed_at       timestamptz,
  live_revision_id  bigint
);
create index if not exists hp_intelligence_candidates_queue on public.hp_intelligence_candidates (review_state, priority desc, created_at);
create index if not exists hp_intelligence_candidates_entity on public.hp_intelligence_candidates (entity_slug, attribute);

create table if not exists public.hp_intelligence_events (
  id            bigserial primary key,
  candidate_id  text not null references public.hp_intelligence_candidates(id),
  at            timestamptz not null default now(),
  actor         text not null,
  action        text not null,
  from_state    text,
  to_state      text,
  note          text check (note is null or char_length(note) <= 2000)
);
create index if not exists hp_intelligence_events_candidate on public.hp_intelligence_events (candidate_id, id);

create table if not exists public.hp_gap_encounters (
  gap_id  text not null check (char_length(gap_id) between 3 and 160),
  day     date not null,
  count   integer not null default 0 check (count >= 0),
  primary key (gap_id, day)
);

alter table public.hp_intelligence_candidates enable row level security;
alter table public.hp_intelligence_events enable row level security;
alter table public.hp_gap_encounters enable row level security;
commit;
