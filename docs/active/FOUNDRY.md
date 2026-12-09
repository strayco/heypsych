# HeyPsych intelligence foundry

The foundry is where AI researches, and native software checks. Its output
reaches the product only as reviewed, versioned records published through
Admin live updates. The customer product never calls a language model
(D-017; `tests/unit/native-runtime.test.ts`).

Status (2026-12-09): first working loop, verified locally on Postgres. Not run
against production.

## The loop

1. **Gaps** (`src/domains/intelligence/gaps.ts`, native and pure). The
   optimizer runs on five fictional practice shapes, with no customer data.
   Every missing or stale fact that affects those decisions becomes a
   `KnowledgeGap` with a stable id, such as `pricing-unknown:mentalyc`. Kinds:
   - unknown price, or quote only
   - stale or never-checked price
   - setup fee unknown
   - unknown integration between the record system and a tool that
     exchanges data with it, when both appear on frontiers
   - capability map unreviewed for recommended products
   - duplicate records

   Priority is a weighted sum of explicit factors, each shown with its
   value: decision impact 30, affected capabilities 20, financial 20,
   freshness 10, source availability 10, risk 5, encounters 5. The weights
   are a heuristic, documented here, not a model.
2. **Encounters** (`POST /api/intelligence/gaps-seen`). The product reports
   gap ids it showed. Only daily counts per gap id are stored, with no
   session, IP, user or practice data. They raise priority through the
   encounters factor. The client helper is `reportGapsSeen(ids)` in
   `src/domains/intelligence/client.ts`; gap ids for a setup come from
   `gapIdFor` in `ids.ts`.
3. **Research** (AI agent or person). The researcher reads the vendor's own
   public page and writes notes: entity, attribute, proposed value, exact
   quotes, URL and read time. `scripts/foundry/draft.ts` turns notes into
   `CandidateUpdate` records (`src/domains/intelligence/asset.ts`). It builds
   the full overlay from the reviewed record, so no field is dropped.
4. **Validation** (`scripts/foundry/validate.ts`, `src/lib/foundry/validate.ts`).
   For each candidate it:
   - re-fetches every cited page and requires the exact quote (visible text
     or vendor JSON-LD; spacing between elements ignored, characters not)
   - checks that only editable fields change and the overlay passes the V4
     schema
   - checks that the existing and proposed values agree with the record and
     overlay
   - checks plausibility (amount within range, the amount appears in a
     quote, no more than a 4× change)
   - classifies the change: no-change, new information, correction (never
     verified, so never called a vendor change) or real-world change
     (previously verified)
   - computes downstream impact: functions covered, frontier appearances,
     monthly delta at 1 and 3 clinicians, with an unknown price treated as
     unknown

   A page that blocks automated reading is left for a human and is never
   validated automatically.
5. **Queue** (`scripts/foundry/submit.ts`, migration 050). A candidate a
   reviewer has acted on is never overwritten.
6. **Review** (`/hp-ctrl-8k3m9x/review`, `src/lib/foundry/review.ts`). The
   page lists gaps first, then candidates with their evidence, failed checks,
   uncertainty, contradictions, impact and what approval each needs.
   Actions: approve, correct then approve, reject with a reason, mark a
   blocked source as checked by hand, and roll back. Rules:
   - AI agreement is never proof: approval needs a matched quote or a
     written override.
   - Clinical-tier candidates need a named reviewer from
     `data/editorial/reviewers/medical-review-board.json`.
   - Setup fees cannot be published until the V4 schema has a field for them.
7. **Publication.** Approval publishes a live tool revision, merged with
   whatever is already live for that tool. It sets `pricing.last_verified`
   to the date the source was read, and invalidates the live-tools cache from
   the Admin route. Current calculations read the change on their next
   request; purchased Blueprints keep their snapshots
   (`snapshot-integrity.test.ts`). The evidence is exported to
   `data/intelligence/evidence/<slug>/<id>.json` outside production.

## First operation (2026-12-09)

- Queue: `npx tsx scripts/foundry/opportunities.ts` gives 34 products, 67
  gaps, 132 ms. Optimizer per shape: 693–2,276 setups, 24–46 on the
  frontier, 9–58 ms, none truncated. Run output:
  `data/intelligence/runs/2026-12-08-opportunities.json`.
- Notes: `data/intelligence/research/2026-12-09-pricing-notes.json` (AI agent,
  vendor pages read in a browser). Candidates and validation:
  `…-pricing-candidates.json`, `…-pricing-candidates.validated.json`.

| Candidate | Change | Source | Verdict |
|---|---|---|---|
| Mentalyc starting price | none → $19.99 (correction: the record held it under an unread key, `starting_price`) | mentalyc.com/pricing, JSON-LD "Mini Plan (Monthly)" | Validated. **Approved; live revision 1** in the local foundry DB |
| Upheal price display | "Free or $1/session (capped at $69/mo)" → "Free plan; AI Notes $39/month" (vendor change; checked 2026-09-15) | upheal.io/pricing "$39/ month", "Flat monthly fee, unlimited sessions" | Validated (quote matched ignoring spacing) |
| TherapyDen Premium | $30 → $45 (correction: never verified) | therapyden.com/premium-benefits "Pay only $45 per month." | Validated |
| TheraPlatform starting price | $39 re-verified | theraplatform.com/pricing "Basic $ 39", "no setup fee, cancel anytime" | Validated |
| GoodTherapy Basic | $30.95 re-verified | goodtherapy.org membership page | **Needs a human**: the site returned HTTP 403 to automated reading on this run |
| GoodTherapy pricing URL | …-membership.html (404) → …-membership | the new URL | Validated |
| Zoom for Healthcare price | none → $16 | zoom.com/en/industry/healthcare | **Rejected**: quote not on the page (the claim restated our own unsourced display text) |
| Mentalyc ↔ Valant integration | slug `valant` (retired) → `valant-ehr-suite` | mentalyc.com/pricing "Works alongside the EHR you already use" | Validated (decision-support tier) |

The loop is shown end to end in `src/lib/foundry/__tests__/review-db.test.ts`.
On a fresh database, approving Mentalyc makes `loadArchitectCatalog()` return
`minPriceCents = 1999` and `priceVerifiedOn = 2026-12-09`; the same test
covers merge, rollback, refusals and the clinical gate.

## Findings for the product (not fixed here)

- The cost engine prices a per-clinician product with no recorded price at
  **$0/month**, not unknown (Mentalyc and Zoom for Healthcare before this
  run). Unknown must not be zero; fix in
  `src/domains/architect/engines/cost-engine.ts`.
- Freemium tools with a free tier are priced at $0 even when the free tier
  is not what a practice would use (TherapyDen's free profile is not shown in
  search). Worth an explicit assumption.
- V4 records with `starting_price` instead of `starting_price_cents`
  (Mentalyc, Upheal, Zoom) are silently dropped by the schema. A validator
  rule would catch the next one.

## Running it

```bash
npx tsx scripts/foundry/opportunities.ts --top 20 --json out.json
npx tsx scripts/foundry/draft.ts notes.json candidates.json
npx tsx scripts/foundry/validate.ts candidates.json
DATABASE_URL=postgres://<user>@localhost/<db> DATABASE_SSL=disable npx tsx scripts/foundry/submit.ts candidates.validated.json
DATABASE_URL=… npx tsx scripts/foundry/approve.ts <id> --by <name>   # or use /hp-ctrl-8k3m9x/review
```

Cost: validation is one HTTPS GET per source. Research cost is the agent
session. There are no runtime costs.

Not covered yet: scheduled re-checks, capability and plan-limit extraction
(the contract supports them), and a setup-fee schema field. The
gap-encounter reporter is exported but not yet called from the product.
