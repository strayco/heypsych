/**
 * Commerce tables. Identical to supabase/migrations/049_commerce.sql (a
 * test checks they match). Additive only; RLS on with no public policies,
 * so only the server's direct connection can read or write them.
 */

export const COMMERCE_SCHEMA_SQL = `
create extension if not exists pgcrypto;

create table if not exists public.hp_orders (
  id                          uuid primary key default gen_random_uuid(),
  product_id                  text not null check (char_length(product_id) between 1 and 80),
  status                      text not null check (status in ('pending', 'paid', 'fulfilled', 'refunded', 'failed', 'expired')),
  amount_cents                integer not null check (amount_cents >= 0),
  currency                    text not null check (char_length(currency) = 3),
  stripe_checkout_session_id  text unique,
  stripe_payment_intent_id    text,
  customer_email              text,
  input_snapshot              jsonb not null,
  created_at                  timestamptz not null default now(),
  paid_at                     timestamptz,
  fulfilled_at                timestamptz,
  refunded_at                 timestamptz,
  expired_at                  timestamptz,
  fulfillment_attempts        integer not null default 0,
  last_error                  text check (last_error is null or char_length(last_error) <= 1000)
);
create index if not exists hp_orders_payment_intent on public.hp_orders (stripe_payment_intent_id);
create index if not exists hp_orders_customer_email on public.hp_orders (lower(customer_email));
create index if not exists hp_orders_created on public.hp_orders (created_at desc);

create table if not exists public.hp_stripe_events (
  id            text primary key,
  type          text not null,
  received_at   timestamptz not null default now(),
  processed_at  timestamptz,
  attempts      integer not null default 1,
  error         text check (error is null or char_length(error) <= 1000)
);

create table if not exists public.hp_entitlements (
  id               bigserial primary key,
  order_id         uuid not null references public.hp_orders(id),
  entitlement_key  text not null check (char_length(entitlement_key) between 1 and 80),
  granted_at       timestamptz not null default now(),
  revoked_at       timestamptz,
  source           text not null check (source in ('purchase', 'admin-grant')),
  unique (order_id, entitlement_key)
);

create table if not exists public.hp_reports (
  id                   bigserial primary key,
  order_id             uuid not null unique references public.hp_orders(id),
  document             jsonb not null,
  methodology_version  text,
  catalog_version      text,
  generated_at         timestamptz not null default now()
);

-- Refunds that arrive before the order knows its payment intent (events can
-- be delivered out of order). A later completion checks this table, so a
-- refunded payment is never granted access.
create table if not exists public.hp_refunded_payments (
  payment_intent_id  text primary key,
  event_id           text,
  refunded_at        timestamptz not null default now()
);

alter table public.hp_orders enable row level security;
alter table public.hp_stripe_events enable row level security;
alter table public.hp_entitlements enable row level security;
alter table public.hp_reports enable row level security;
alter table public.hp_refunded_payments enable row level security;
`;
