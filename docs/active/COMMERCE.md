# HeyPsych commerce — Practice Launch Blueprint

Status 2026-12-08: built and verified end to end against a local Stripe
stand-in. **Not live.** Checkout stays off (HTTP 503, "Checkout is not open
yet") until the founder completes the activation steps below.

## What a customer gets

| Offering | Price | State |
|---|---|---|
| Public intelligence (site, Practice Architect tools and numbers) | Free | Live |
| Practice Launch Blueprint | $49 one time | Built; off until activation |
| HeyPsych Professional (unlimited saved practices, scenarios, current analyses) | $39/mo or $390/yr (hypothesis) | Lifecycle built and tested; `available: false` until activation (see "Subscription") |
| HeyPsych Practice (organizations) | $149/mo (hypothesis) | `available: false`: no organization features |

Registry: `src/lib/commerce/products.ts`. Changing a price there changes the
checkout amount and the order's expected amount together.

## How a purchase works

1. Practice Architect → **Your numbers** → "Get my Blueprint · $49".
   `POST /api/blueprint/checkout` validates the practice snapshot
   (`BlueprintInputZ`: business configuration only, with no field that can hold
   client information), creates a `pending` order holding it, and creates a Stripe
   Checkout Session (`price_data`, `client_reference_id` = order id).
2. The customer pays on Stripe's hosted page.
3. Payment is confirmed in one of two ways, never from the browser:
   - the signed `checkout.session.completed` webhook (`/api/stripe/webhook`), or
   - a server-side Checkout Session lookup when the customer returns first
     (`reconcileOrderWithStripe`).

   Before granting, the order's amount, currency and session id are
   cross-checked.
4. Fulfillment (`fulfillOrder`) runs the same composer and catalog as the
   public sample (`generateBlueprintDocument`). It stores the document with
   its methodology, model, evaluator and catalog versions in `hp_reports`,
   grants `blueprint.report`, and emails the private link if email is
   configured.
5. The report lives at `/blueprint/r/<order>?key=<HMAC>` (noindex,
   robots-disallowed). Paid but not yet built? The page builds it on the
   spot. A refund revokes access, and a later replayed completion cannot
   re-grant it.
6. Recovery: `/blueprint/recover` sends the link to the purchase email. The
   response is identical whether or not the email matches, and the lookup runs
   after the response. A customer is never charged twice for a report they
   have bought.

Tables (migration `supabase/migrations/049_commerce.sql`, RLS on and no
policies): `hp_orders`, `hp_stripe_events`, `hp_entitlements`, `hp_reports`,
`hp_refunded_payments`.

Admin: `/hp-ctrl-8k3m9x/orders` (recent orders, last error, "Retry report").

## Switches (V1 ships with all of these off)

Set in Vercel → Project → Settings → Environment Variables (Production),
then redeploy. `NEXT_PUBLIC_*` values are fixed at build time.

| To open | Set | Also needs |
|---|---|---|
| Blueprint checkout | `COMMERCE_ENABLED=true` and `NEXT_PUBLIC_COMMERCE_ENABLED=true` | Steps 1–7 below; migration 049 |
| Accounts, sync, scenarios, analyses | `NEXT_PUBLIC_ACCOUNTS_ENABLED=true` | Migration 050; `RESEND_API_KEY`, `ACCOUNT_FROM_EMAIL`; Upstash for rate limits |
| Professional subscription | `COMMERCE_SUBSCRIPTIONS_ENABLED=true` and `available: true` for `heypsych-professional` in `src/lib/commerce/products.ts` | Accounts and checkout open; Stripe Billing Portal configured with cancel at period end |
| Anonymous knowledge-gap counts | `NEXT_PUBLIC_GAP_SIGNALS_ENABLED=true` | Migration 051 |

While a switch is off, its endpoints return 404 from `src/proxy.ts` before
any route code or database bootstrap runs, and the interface hides the
feature (`src/lib/config/launch.ts`).

## Activation (founder)

1. **Stripe account for HeyPsych.** The Stripe CLI on the founder's Mac is
   logged in to a different business. Do not use it for HeyPsych.
2. **Approve the terms.** Refund: "Full refund within 14 days if it isn't
   useful." Access: a private link that does not expire. Then set
   `TERMS_REQUIRE_FOUNDER_APPROVAL = false` in `products.ts`. Add purchase and
   payment-processor language to `/terms` and `/privacy` (legal review).
3. **Decide on sales tax** (Stripe Tax is not enabled).
4. **Apply migration 049** to the production database.
5. **Webhook endpoint** in Stripe: `https://heypsych.com/api/stripe/webhook`
   (canonical, non-www: Stripe does not follow redirects on POST). Events:
   - `checkout.session.completed`
   - `checkout.session.async_payment_succeeded`
   - `checkout.session.async_payment_failed`
   - `checkout.session.expired`
   - `charge.refunded`
6. **Vercel environment variables:**
   - `COMMERCE_ENABLED=true`
   - `STRIPE_SECRET_KEY`: a restricted key with Checkout Sessions write and
     read.
   - `STRIPE_WEBHOOK_SECRET`
   - `COMMERCE_LINK_SECRET`: 32+ random characters. Rotating it invalidates
     every report link.
   - `COMMERCE_FROM_EMAIL`: a verified Resend sender.
   - `COMMERCE_ALLOW_LIVE=true`, only when you switch to live keys. Live keys
     are refused without it.

   Rate limiting needs Upstash; see `RAPID_UPDATES.md`.
7. **First test-mode purchase** on a preview deploy with Stripe's test card,
   then one live $49 purchase and refund. The first real call also confirms
   that Stripe accepts the `integration_identifier` parameter. If it does not,
   delete that one line in `src/app/api/blueprint/checkout/route.ts`.

## Local end-to-end test (no real Stripe)

`.claude/launch.json` has `stripe-mock` (`scripts/dev/stripe-mock.mjs`, port
12111) and `web-commerce-local` (port 3100, local Postgres
`heypsych_e2e`). Start both, open `/architect`, finish onboarding, open
**Your numbers**, and buy. The mock's `/pay/<id>?webhook=0` tests the path
where the customer returns before the webhook. `/mock/refund/<id>` and
`/mock/resend/<id>` test refunds and duplicate deliveries.

DB-backed tests: `COMMERCE_TEST_DB=postgres://<user>@localhost/<db> npx vitest run src/lib/commerce`
(localhost only).

## Subscription (HeyPsych Professional)

Built and tested end to end with signed events (local database and a Stripe
stand-in). **Not sellable:** checkout answers 503 until all three hold:
- `getCommerceStatus()` is enabled;
- `COMMERCE_SUBSCRIPTIONS_ENABLED=true`;
- `heypsych-professional` is flipped to `available: true` in
  `src/lib/commerce/products.ts`. That is a code change the founder approves.

How it works:
1. `POST /api/billing/checkout {interval}` (signed in) opens a Stripe
   Checkout in `mode=subscription`. The price comes from the registry ($39/mo
   or $390/yr, recurring `price_data`). It sends `client_reference_id`, plus
   `subscription_data.metadata.account_id`, set to the account id. An account
   that already has a live subscription gets 409.
2. Webhook events set `hp_subscriptions`:
   - `customer.subscription.created`, `customer.subscription.updated`,
     `customer.subscription.deleted`;
   - `invoice.paid`, `invoice.payment_failed` (latest invoice status);
   - `checkout.session.completed` with mode=subscription (links the customer).

   Updates are applied in Stripe's `created` order per subscription, so a
   late older event or a replay never overwrites newer state. Duplicates are
   no-ops.
3. Entitlements derive from the stored status: active or trialing; past_due
   until the paid period ends.
4. `POST /api/billing/portal` opens Stripe's Billing Portal for the account's
   own customer, where the clinician updates their card or cancels.
   Configure the portal to cancel at period end. Access then continues until
   `customer.subscription.deleted`.

Activation adds to the steps above:
- Create the Billing Portal configuration (cancel at period end).
- Subscribe the webhook endpoint to the five subscription and invoice events.
- Decide tax for recurring charges.
- Approve the recurring terms (renewal, cancellation, refunds).
- Apply migration 050.

Local mock: `scripts/dev/stripe-mock.mjs` supports subscription Checkout
(`/pay/<id>` sends subscription.created, invoice.paid and
checkout.session.completed), `/v1/billing_portal/sessions` with a cancel link,
and `POST /mock/subscription/<sub>/(past_due|renew|delete)`.

