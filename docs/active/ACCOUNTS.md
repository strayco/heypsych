# HeyPsych accounts and the professional workspace

Status 2026-12-08: built and tested against local Postgres. Not deployed.
Sign-in email needs Resend and a verified sender; subscriptions stay
unsellable until activation (`docs/active/COMMERCE.md`).

## Decision text for the brief

- **D-019 (2026-12-08, supersedes D-012 for authenticated professional
  business information only):** A clinician may sign in with an emailed
  single-use link (no password). For signed-in accounts HeyPsych stores, in
  its own Postgres: the account email; hashed sign-in and session secrets;
  saved practices (the validated `PracticeProjectZ` JSON) with the last 20
  revisions; named scenarios (a practice snapshot plus an optional decision
  artifact); current analyses generated in the workspace; entitlement grants;
  Stripe subscription state; and an audit log of account, entitlement and
  billing events. Retention: until the clinician deletes it; sign-in links
  expire after 15 minutes, sessions after 30 days. Export: `GET
  /api/account/export` returns everything as JSON. Deletion: `DELETE
  /api/account` (typed email confirmation) hard-deletes the account and all
  of the above except the audit entry recording the deletion; Blueprint
  orders are kept for accounting and were never linked to the account.
  Guests stay anonymous and local, exactly as before. No patient data: no
  schema has a column for it, and practice JSON is validated before storage.
  Nothing in an account is sent to an external AI system.

## How it works

| Piece | Where |
|---|---|
| Tables (migration 050, RLS on, no policies) | `supabase/migrations/050_accounts_workspace.sql`, bootstrap `src/lib/account/schema-sql.ts` |
| Accounts, tokens, sessions, audit | `src/lib/account/{store,tokens,session,email}.ts` |
| Practices, revisions, scenarios, analyses, export | `src/lib/workspace/store.ts`, shapes in `src/lib/workspace/types.ts` |
| Entitlements (one place) | `src/lib/commerce/entitlements.ts` |
| Subscriptions | `src/lib/commerce/subscriptions.ts`, webhook cases in `src/lib/commerce/webhook.ts` |
| Sync rules (pure) | `src/domains/architect/persistence/sync.ts` |
| Sync in Architect | `src/app/architect/_components/world/usePracticeProject.ts` |
| Browser client and components | `src/lib/workspace/client.ts`, `src/components/workspace/*` |
| Pages | `/account`, `/account/reports/[id]`, `/account/verify` |
| Admin | `/hp-ctrl-8k3m9x/accounts` (grant or revoke Professional; audited) |

Sign-in: `POST /api/account/sign-in {email, next}` always answers 202 with
the same body. The link `/account/verify?token=` works once, sets
`hp_session` (httpOnly, SameSite=Lax, secure in production) and a readable
`hp_signed_in=1` hint that lets guests skip the account request; the hint
grants nothing. Every mutating route refuses a cross-site Origin and
requires JSON.

Ownership: every query filters on the account id, so another account's
practice, scenario, revision or analysis answers 404.

Sync: a guest's project is local only and makes no account request. Signed
in, the hook links the local project to one server practice
(`hp:practice-link`) and saves each change with the revision it was based
on. If the practice changed on another device and here too, the server
answers 409 and the hook shows both; "Keep this device's version" saves it on
top of the server's revision, "Use the other version" takes the server's.
The other version always remains in the revision history. Offline, local
saving continues and the account catches up when the browser reconnects.
"Start over" while signed in starts over on every device (the previous
version stays in history).

## Entitlements

| Key | Granted by | Gives |
|---|---|---|
| `account.sync` | any signed-in account | one practice synced across devices |
| `professional.workspace` | active/trialing subscription, past_due within the paid period, admin grant | unlimited practices, saved scenarios and setup alternatives |
| `professional.analysis` | same | on-demand current analyses and report history |
| `blueprint.report` | each purchased Blueprint order | that report (unchanged) |

Subscription keys are derived from `hp_subscriptions` on every request, never
copied, so a Stripe update cannot leave a stale grant.

## Local testing

- Accounts and workspace: `ACCOUNTS_TEST_DB=postgres://<user>@localhost/heypsych_accounts_test npx vitest run src/lib/account src/lib/workspace src/lib/commerce/__tests__/subscriptions-db.test.ts`
  (localhost only; unset `SUPABASE_DB_URL` and `DATABASE_URL`).
- In the browser: run the app with `ACCOUNT_DEV_LOGIN_LINKS=true`. The sign-in
  response then includes the link, so no email is needed. It is ignored in
  production.

## Known limits

- Sign-in shares the strict email rate limiter with Blueprint link recovery
  (5 per hour per IP); a dedicated limiter needs an export from
  `src/lib/rate-limit.ts`.
- Production sign-in needs `RESEND_API_KEY` and `ACCOUNT_FROM_EMAIL` (or
  `COMMERCE_FROM_EMAIL`).
