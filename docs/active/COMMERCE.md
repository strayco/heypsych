# HeyPsych commerce — Practice Launch Blueprint

Status 2026-12-08: built and verified end to end against a local Stripe
stand-in. **Not live.** Checkout stays off (HTTP 503, "Checkout is not open
yet") until the founder completes the activation steps below.

## What a customer gets

| Offering | Price | State |
|---|---|---|
| Public intelligence (site, Practice Architect tools and numbers) | Free | Live |
| Practice Launch Blueprint | $49 one time | Built; off until activation |
| HeyPsych Professional (saved scenarios across devices, price monitoring) | $39/mo or $390/yr (hypothesis) | `available: false`: the recurring value does not exist yet |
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

Tables (migration `supabase/migrations/048_commerce.sql`, RLS on and no
policies): `hp_orders`, `hp_stripe_events`, `hp_entitlements`, `hp_reports`,
`hp_refunded_payments`.

Admin: `/hp-ctrl-8k3m9x/orders` (recent orders, last error, "Retry report").

## Activation (founder)

1. **Stripe account for HeyPsych.** The Stripe CLI on the founder's Mac is
   logged in to a different business. Do not use it for HeyPsych.
2. **Approve the terms.** Refund: "Full refund within 14 days if it isn't
   useful." Access: a private link that does not expire. Then set
   `TERMS_REQUIRE_FOUNDER_APPROVAL = false` in `products.ts`. Add purchase and
   payment-processor language to `/terms` and `/privacy` (legal review).
3. **Decide on sales tax** (Stripe Tax is not enabled).
4. **Apply migration 048** to the production database.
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
