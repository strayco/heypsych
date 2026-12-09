-- 049: Professional accounts and workspace (D-019). Accounts with email
-- magic-link sign-in, sessions, saved practices with revision history,
-- scenarios, entitlements, subscriptions, workspace analyses and an audit log.
-- Additive and safe to re-run. No existing table is touched.
--
-- Data boundary: practice configuration and business assumptions only; the
-- practice JSON is validated against PracticeProjectZ before it is stored.
-- No clinical or patient information.
--
-- Private: RLS on with no policies. The app uses the direct Postgres
-- connection (db-pool.ts). Kept identical to src/lib/account/schema-sql.ts.

begin;
create extension if not exists pgcrypto;

create table if not exists public.hp_accounts (
  id          uuid primary key default gen_random_uuid(),
  email       text not null unique check (email = lower(email) and char_length(email) between 3 and 320),
  created_at  timestamptz not null default now()
);

create table if not exists public.hp_login_tokens (
  token_hash  text primary key,
  email       text not null check (email = lower(email)),
  next_path   text check (next_path is null or char_length(next_path) <= 200),
  expires_at  timestamptz not null,
  used_at     timestamptz,
  created_at  timestamptz not null default now()
);
create index if not exists hp_login_tokens_email on public.hp_login_tokens (email, created_at desc);

create table if not exists public.hp_sessions (
  id_hash       text primary key,
  account_id    uuid not null references public.hp_accounts(id) on delete cascade,
  created_at    timestamptz not null default now(),
  expires_at    timestamptz not null,
  last_seen_at  timestamptz not null default now()
);
create index if not exists hp_sessions_account on public.hp_sessions (account_id);

create table if not exists public.hp_practices (
  id               uuid primary key default gen_random_uuid(),
  account_id       uuid not null references public.hp_accounts(id) on delete cascade,
  name             text not null check (char_length(name) between 1 and 200),
  project          jsonb not null,
  revision         integer not null default 1 check (revision >= 1),
  catalog_version  text,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);
create index if not exists hp_practices_account on public.hp_practices (account_id, updated_at desc);

create table if not exists public.hp_practice_revisions (
  practice_id  uuid not null references public.hp_practices(id) on delete cascade,
  revision     integer not null,
  project      jsonb not null,
  saved_at     timestamptz not null default now(),
  primary key (practice_id, revision)
);

create table if not exists public.hp_scenarios (
  id               uuid primary key default gen_random_uuid(),
  account_id       uuid not null references public.hp_accounts(id) on delete cascade,
  practice_id      uuid not null references public.hp_practices(id) on delete cascade,
  kind             text not null check (kind in ('architecture', 'economics', 'combined')),
  name             text not null check (char_length(name) between 1 and 120),
  project          jsonb not null,
  decision         jsonb,
  catalog_version  text,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);
create index if not exists hp_scenarios_account on public.hp_scenarios (account_id, practice_id, updated_at desc);

create table if not exists public.hp_account_entitlements (
  id               bigserial primary key,
  account_id       uuid not null references public.hp_accounts(id) on delete cascade,
  entitlement_key  text not null check (char_length(entitlement_key) between 1 and 80),
  source           text not null check (source in ('subscription', 'purchase', 'admin-grant')),
  source_ref       text,
  granted_at       timestamptz not null default now(),
  revoked_at       timestamptz,
  granted_by       text not null,
  note             text check (note is null or char_length(note) <= 500)
);
create index if not exists hp_account_entitlements_account on public.hp_account_entitlements (account_id);

create table if not exists public.hp_subscriptions (
  id                      uuid primary key default gen_random_uuid(),
  account_id              uuid references public.hp_accounts(id) on delete set null,
  stripe_customer_id      text,
  stripe_subscription_id  text not null unique,
  status                  text not null,
  interval                text check (interval is null or interval in ('month', 'year')),
  current_period_end      timestamptz,
  cancel_at_period_end    boolean not null default false,
  latest_invoice_status   text,
  last_event_at           timestamptz,
  updated_at              timestamptz not null default now()
);
create index if not exists hp_subscriptions_account on public.hp_subscriptions (account_id);
create index if not exists hp_subscriptions_customer on public.hp_subscriptions (stripe_customer_id);

create table if not exists public.hp_workspace_reports (
  id                   uuid primary key default gen_random_uuid(),
  account_id           uuid not null references public.hp_accounts(id) on delete cascade,
  practice_id          uuid references public.hp_practices(id) on delete set null,
  document             jsonb not null,
  methodology_version  text,
  catalog_version      text,
  generated_at         timestamptz not null default now()
);
create index if not exists hp_workspace_reports_account on public.hp_workspace_reports (account_id, generated_at desc);

create table if not exists public.hp_audit_log (
  id          bigserial primary key,
  account_id  uuid,
  actor       text not null,
  action      text not null check (char_length(action) between 1 and 80),
  detail      jsonb,
  at          timestamptz not null default now()
);
create index if not exists hp_audit_log_account on public.hp_audit_log (account_id, at desc);

alter table public.hp_accounts enable row level security;
alter table public.hp_login_tokens enable row level security;
alter table public.hp_sessions enable row level security;
alter table public.hp_practices enable row level security;
alter table public.hp_practice_revisions enable row level security;
alter table public.hp_scenarios enable row level security;
alter table public.hp_account_entitlements enable row level security;
alter table public.hp_subscriptions enable row level security;
alter table public.hp_workspace_reports enable row level security;
alter table public.hp_audit_log enable row level security;
commit;
