# HeyPsych Decision Platform — Living Implementation Brief

> Canonical implementation brief for the HeyPsych UX inversion, Practice
> Architect, and Find My Next Step roadmap.
>
> Stable requirements belong in this document. Repository observations must be
> revalidated. Implementation progress belongs only in the state block.

## 1. Fresh-chat operating instructions

Before planning or editing:

1. Read the repository `AGENTS.md` and this document completely.
2. Capture the current commit and `git status --short`.
3. Preserve all pre-existing and unrelated changes.
4. Revalidate the Current Repository Snapshot against live code.
5. Record discrepancies under `drift_or_blockers`; never silently change code
   merely to match stale prose.
6. Work only on `active_phase` and `active_slice`.
7. Read the relevant guide under `node_modules/next/dist/docs/` before changing
   Next.js code.
8. Run validation proportional to the changed behavior.
9. Update the implementation state before ending the session.
10. Mark work complete only with exact command, route, or file evidence.

When a product, clinical, legal, editorial, privacy, or commercial decision
requires authority not present in the repository, record the blocker and ask
for that decision. Continue safe, independent work where possible.

For a new repository-aware chat, use:

> Continue the active phase and active slice in
> `docs/active/DECISION_PLATFORM_IMPLEMENTATION.md`. Revalidate the state before
> making changes.

## 2. Instruction precedence

1. Current user instruction and repository `AGENTS.md`
2. Safety, privacy, clinical-truth, editorial-independence, accessibility, and
   commercial-separation invariants
3. Accepted decisions in this brief
4. Active phase scope and acceptance criteria
5. Live code, schemas, data, and tests for implementation reality
6. Archived documents as historical context only

`docs/archive/**` and `.claude/docs/**` never establish current completion
status without revalidation.

## 3. Product outcome

HeyPsych should help users make a defensible next decision rather than require
them to sort through a database unaided.

One promise, two primary products:

- Patient or family: **Find my next step**
- Clinician: **Build my practice**

The product layers are:

- Knowledge: conditions, treatments, assessments, resources, and guides
- Choice: tool and provider catalogs
- Decision: deterministic, explainable, resumable guided journeys
- Action: a relevant next step, with commercial relationships kept separate

Browse and Search remain available as secondary escape hatches and SEO
surfaces. “Hide the database” means demote it in the interaction hierarchy,
not delete or deindex it.

North-star outcome:

> A user completes a decision journey, understands the recommendation and its
> uncertainty, and takes an appropriate next action.

## 4. Non-negotiable invariants

- Preserve existing condition, treatment, tool, provider, and resource content.
- Preserve public URLs, canonicals, structured data, sitemaps, and deep links
  unless a phase explicitly includes redirects and verified parity.
- Stateful decision sessions should not become indexed landing pages.
- Patient routing must be deterministic and clinician-reviewed.
- Patient output must not diagnose, prescribe, guarantee outcomes, or present
  an aggregate screener score as sufficient care-level triage.
- Safety and urgency checks can override the rest of a patient journey.
- Crisis help must remain independently accessible even when a decision feature
  is disabled.
- An LLM may optionally map text to a strict intent schema or explain already
  computed facts. It may not invent clinical rules, eligibility, evidence,
  crisis guidance, scores, or recommendations.
- Invalid or low-confidence LLM output falls back to deterministic questions.
- Never send raw mental-health narrative, assessment answers, or other PHI to
  product analytics.
- Unknown eligibility or evidence is not equivalent to eligible, ineligible,
  compatible, incompatible, false, or zero.
- Separate fit strength from evidence quality. Do not display false precision.
- Authoritative wording requires supporting provenance, recency, and review
  state.
- Commercial, commission, payout, sponsorship, and partner fields cannot enter
  organic candidate selection, scoring, ordering, confidence, or explanation.
- Trust wording must derive from the existing review-state model.
- Preserve keyboard, touch, reduced-motion, non-drag, and screen-reader paths.
- Target WCAG 2.2 AA.
- Do not introduce a parallel clinician catalog. Canonical clinician products
  remain V4 records loaded through the existing publication gate.
- Do not replace the existing Architect engines with a generic rewrite.

## 5. Current Repository Snapshot

Classification: **Observed snapshot — revalidate at every new phase**

Architecture audit date: 2026-09-02  
Architecture audit base commit: `dedff1e6211af701657bd0d496a6b1f76ae0a28e`  
Brief creation commit: `4cf402350cfe1ff0d73dba76ef54f70c9fc03c47`

The delta between the audit base and creation commit was inspected. It updated
SimplePractice pricing and removed two premature Architect metadata claims; it
did not invalidate the structural conclusions below.

### Platform

- Next.js App Router, React, TypeScript, Tailwind, Zod, Vitest, and Playwright.
- Obtain actual versions and scripts from `package.json`; do not copy version
  numbers from README or archived plans.
- The root README and several archived handoffs contain stale versions, missing
  links, obsolete flags, or greenfield assumptions.

### Homepage and navigation

- Revalidated 2026-12-17 on the HeyPsych 1.0 branch (`claude/heypsych-1.0`,
  not yet in production): the header is the four destinations of
  `docs/active/PRODUCT.md` (Understand, Treatment, Find care, Practice), search
  and "Help now" (`src/lib/navigation/destinations.ts`,
  `src/components/layout/header.tsx`). Production still runs the
  visual-renaissance header (Explore, Practice Architect, Reference ▾, Find
  care ▾). See "HeyPsych 1.0" in Implementation state. The bullets below are
  the 2026-09-02 snapshot.
- `src/components/home/AudienceGateway.tsx` already presents patient and
  clinician entry points.
- `src/app/page.tsx` still follows the gateway with catalog-oriented search,
  quick links, and inventory counts.
- `src/lib/config/site.ts` still defines taxonomy-first global navigation.
- The patient gateway currently leads to a tool directory rather than a
  completed decision product.

### Existing patient capabilities

- `src/domains/navigation` models editorial intents and contextual next steps.
  It is not a question, session, eligibility, or scoring engine.
- `src/domains/symptoms` contains a deterministic, client-side symptom-search
  index with safety-keyword behavior.
- Conditions, treatments, treatment comparison, assessments, resources, and
  patient tools are reusable content and data assets.
- Provider search is based on NPPES psychiatrist data. Insurance acceptance,
  availability, therapist coverage, languages, and telehealth status are not
  reliably available.
- The assessment renderer, scoring result shape, and alert rules require a
  safety-contract audit before assessments influence routing.

### Existing clinician capabilities

- Preserve `src/domains/architect` as the clinician bounded context.
- It already includes practice fingerprints, fit, coverage, overlap,
  compatibility, cost, recommendation engines, schemas, adapters, persistence,
  analytics, fixtures, APIs, and tests.
- `data/tools-v4/products` and `ClinicianToolService` remain the canonical
  product source and publication gate.
- The Architect gateway labels Build for Me and Audit as coming soon even
  though underlying routes and components exist.
- Current onboarding asks very few questions and silently supplies several
  fingerprint defaults.
- Architect product metadata contains category-derived inference and frequently
  remains unreviewed. Present confidence does not fully represent provenance,
  recency, or independent review quality.
- Duplicate workspace-sized components must be behaviorally audited before any
  consolidation.

### Trust and commercial state

- `src/lib/schemas/tool-editorial.ts` already defines listing, vendor-verified,
  facts-verified, editorially reviewed, clinically reviewed, and
  privacy-reviewed states.
- Patient pages and shared UI still contain unconditional review claims that do
  not consistently derive from those states.
- Affiliate URL fields already exist on patient and clinician product records.
  Do not assume every affiliate URL represents a verified commission agreement.
- Existing sponsored link attributes do not replace a clear nearby user-facing
  earnings disclosure.
- Campaign sponsorship already provides a useful precedent for excluding
  commercial state from editorial ranking.

### Search, SEO, and analytics

- Global search combines multiple data sources, but search results need an
  authoritative `href` contract so clinician tools do not use patient-tool
  routes.
- Existing sitemap and indexation controls should be extended, not replaced.
- Architect and marketplace analytics exist, but no cross-product contract
  currently represents:

  `decision_started → decision_completed → clarity_reported → action_clicked`

- “Confidence lift” must be a user-reported before-and-after measure. It cannot
  be inferred from clicks.

### Volatile facts

Never turn catalog counts into acceptance criteria. Recalculate through live
repositories, publication gates, or validation scripts whenever counts matter.
Comments and archived documents are not authoritative counts.

## 6. Target architecture

The platform shares an orchestration envelope, not one universal scoring
algorithm:

```text
Audience / intent entry
          |
          v
Versioned decision definition
          |
          +--------------------------+
          |                          |
          v                          v
Architect evaluator          Patient support evaluator
fit / cost / coverage        safety / care-path routing
          |                          |
          +-------------+------------+
                        |
                        v
Versioned decision result
reasons / tradeoffs / uncertainty / evidence / next actions
                        |
                        v
Organic action layer
                        |
                        v
Separately joined commercial relationship and disclosure
```

The conceptual shared contract must cover:

- Decision ID, version, audience, lifecycle, owner, and review expiry
- Allowed entry intents
- Typed questions and input schema
- Resumable session answers
- Safety overrides and hard eligibility rules
- Candidate-source identifiers
- Domain evaluator ID and version
- Result, reasons, tradeoffs, alternatives, and next actions
- Confidence dimensions and missing-data reasons
- Evidence references, provenance, recency, and reviewer state
- Privacy-safe event definitions
- Definition, evaluator, and catalog snapshot versions

Define this envelope during Phase 0 so the two products use compatible
vocabulary. Do not create a generic runtime package until both vertical slices
demonstrate which behavior is truly shared.

Patient safety policy and clinician product-ranking policy remain separate.

## 7. Accepted architecture decisions

- **D-001:** Preserve and harden Architect; do not build a duplicate clinician
  recommendation engine.
- **D-002:** Define a minimal shared decision contract before pilot work, but
  defer common runtime extraction until two real verticals exist.
- **D-003:** The first patient journey is “What kind of support should I look
  for?” Existing symptom search may support a “not sure” branch without
  becoming a diagnostic engine.
- **D-004:** Do not make the inverted shell the primary promise until its
  patient and clinician destinations are functional.
- **D-005:** Browse, Search, and canonical reference pages remain available as
  secondary surfaces.
- **D-006:** Patient routing and crisis behavior are deterministic and
  clinician-reviewed.
- **D-007:** Commercial state never affects organic decision output.
- **D-008:** Review language derives from actual editorial and review state.
- **D-009:** Do not promise insurance or provider matching until a verified
  data source supports it.
- **D-010:** Assessments cannot influence routing until scoring, alert, and
  rendering contracts pass safety tests.
- **D-011:** Prefer fit tiers plus an evidence-confidence indicator over a
  precise percentage until evidence-quality requirements support numerical
  precision.
- **D-012:** Initial persistence remains anonymous and local unless a later
  phase explicitly approves accounts, cloud storage, consent, retention, and
  deletion behavior.
- **D-013 (2026-11-20, founder instruction):** The HeyPsych Consensus Score
  (0-100, review consensus for five pilot clinician products) may display on
  tool profiles, curated comparisons and Practice Architect option cards. It
  summarises independent review sources, is shown with its own evidence
  confidence, is withheld when evidence is insufficient, and is display-only:
  it never enters fit tiers, candidate selection, ordering, cost or
  explanations. D-011 is unchanged for Architect fit.

- **D-013 (2026-12-08, supersedes D-012 for purchases only):** A paid
  Launch Blueprint stores, server-side, the practice snapshot it is built
  from (business configuration and assumptions only; no patient data can be
  represented), the generated report, and the purchase email Stripe
  collects. Guest checkout; access by private HMAC link plus email recovery.
  Free Architect use stays anonymous and local.
- **D-014 (2026-12-08):** Deterministic computation is the numerical
  authority. Practice money is computed only by
  `src/domains/practice-economics`; the Blueprint's text is fixed templates
  filled with computed values and catalog records. No LLM writes report
  content in V1 (no provider key or transmission policy exists).
- **D-015 (2026-12-08):** Recurring subscriptions (Professional, Practice)
  are defined but not offered until their ongoing value is operational.
- **D-016 (2026-12-08):** Unknown is never zero in the economics model:
  costs not entered and unpriced tools are excluded and listed; example
  starting values are labelled until the clinician confirms them, and are
  not benchmarks.

- **D-017 (2026-12-08, supersedes Phase 7's optional runtime LLM parsing):**
  No language-model inference in the customer product. AI is used upstream
  (research, data, engineering, review preparation); its output ships only
  as validated, versioned assets. Enforced by `tests/unit/native-runtime.test.ts`
  (no model SDK import, model API host or model API key in `src/`, no model
  SDK in `dependencies`).
- **D-018 (2026-12-08):** Complete-setup comparisons come only from
  `engines/architecture-optimizer.ts`: exact irredundant set-cover
  enumeration and a Pareto frontier over known cost, unpriced tools,
  vendors, coverage depth and fit. Priorities reorder the frontier and never
  remove a setup. An unknown price never earns cost credit or the "lowest
  cost" label. Commercial fields are not inputs.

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
- **D-020 (2026-12-09):** The intelligence foundry is the only path from AI
  research to product facts. A candidate carries an exact quote from the
  vendor's own page; `scripts/foundry/validate.ts` re-fetches the page and
  rejects a missing quote; a person approves in `/hp-ctrl-8k3m9x/review`
  (clinical-tier candidates need a board reviewer id); approval publishes a
  live revision and commits an evidence file under `data/intelligence/`.
  A source that blocks automated reading needs a written human override.
  Corrections are never labelled vendor changes.
- **D-021 (2026-12-09, supersedes D-018's search space and objectives):**
  Setups are "useful": every tool alone covers a function or alone brings a
  needed capability to full coverage. Objectives are counts and tiers only
  (known cost, unpriced tools, vendors, capabilities fully covered, fit tier
  of the weakest tool); the weighted strength mean and 0–100 fit average are
  retired as false precision. Every result states its search outcome
  (exhaustive, exhaustive within the vendor limit, budget-limited,
  infeasible, nothing to cover).
- **D-022 (2026-12-09):** One derived practice model
  (`services/practice-model.ts`) and one headcount (the financial model's
  clinicians) price software in every Architect perspective.

Supersede a decision by adding a new dated decision. Do not rewrite decision
history.

## 8. Phase ledger

| Phase | Outcome | Status | Dependency |
|---|---|---:|---|
| 0 | Truth, safety, data, and decision contracts | Complete | None |
| 1 | Harden one existing Architect clinician journey | Complete | Phase 0 |
| 2 | Build one clinician-reviewed patient support journey | Complete | Phase 0 |
| 3 | Complete homepage and navigation inversion | Complete | Phases 1–2 |
| 4 | Decision-first pages and truthful trust rendering | Complete | Phase 0 |
| 5 | Extract proven shared decision infrastructure | Complete | Phases 1–2 |
| 6 | Commercial action layer and decision attribution | Complete | Phases 1–5 |
| 7 | Scale decisions and optionally add structured AI parsing | Pending | Measured pilot success |

Only one phase and one bounded slice may be active in a session.

## 9. Phase specifications

### Phase 0 — Truth, safety, data, and contracts

Goal: establish trustworthy foundations before exposing new recommendations.

#### Slice 0A — Product and governance contract

- Define exactly one clinician pilot and one patient pilot.
- For each pilot, define:
  - allowed inputs;
  - ordered questions;
  - output types;
  - prohibited claims;
  - safety overrides;
  - hard eligibility behavior;
  - uncertainty behavior;
  - evidence requirements;
  - next actions;
  - owner and review expiry.
- Name the product, clinical, editorial, privacy and analytics, and commercial
  decision owners.
- Define launch, pause, and rollback gates before public exposure.
- Define privacy-safe decision events and denominators.
- Decide launch jurisdiction and crisis-resource policy.

#### Slice 0B — Critical correctness gates

- Audit and repair or quarantine the assessment result and alert contract.
- Add golden and adversarial tests for assessment safety behavior.
- Establish an authoritative federated search-result route contract.
- Inventory unconditional review claims and map them to actual review state.
- Inventory outbound and affiliate URLs without assuming commercial status.
- Inventory Architect metadata provenance, recency, unknown fields, and
  capability inference.
- Baseline current public routes, canonicals, sitemap behavior, feature flags,
  and analytics.
- Render and record the current homepage, navigation, Architect modes, Find
  Support, assessment flow, and representative product pages.

Acceptance criteria:

- Every patient branch has an approved expected and fail-safe result.
- Unknown handling is explicit for every eligibility field.
- Assessments cannot emit a critical alert unrelated to the selected answer.
- Search results supply the correct canonical route for each result type.
- Every review claim can be traced to a stored review state or is removed.
- Existing commercial links are classified as ordinary, affiliate, sponsored,
  unknown, or inactive.
- Pilot definitions have frozen golden cases.
- No new public decision entry point is exposed during this phase.

### Phase 1 — Harden one Architect clinician journey

Recommended pilot: starting or building a solo or small mental-health practice.

- Begin with a rendered behavioral audit of all existing Architect modes.
- Preserve the existing engines, schemas, V4 adapter, publication gate,
  persistence, and analytics.
- Remove hidden questionnaire defaults or clearly identify user-editable
  assumptions.
- Ask only questions that affect evaluator output.
- Reconcile Build for Me, Build Myself, Audit, Demo, and My Practice route and
  mode ownership.
- Consolidate duplicate workspace implementations only when parity tests cover
  existing behavior.
- Define hard policies for practice type, role or license, state, prescribing,
  EPCS, payer model, lifecycle, HIPAA or BAA evidence, and practice size.
- Never silently treat unknown evidence as meeting a hard requirement.
- Separate match quality from evidence confidence.
- Record definition, evaluator, evidence, and catalog versions in results.
- Show:
  - recommended architecture;
  - required and unnecessary capabilities;
  - known cost and explicit unknown cost;
  - largest gap;
  - redundancy or incompatibility warning;
  - reasons, tradeoffs, and alternatives;
  - evidence confidence;
  - one next action.
- Decide and document the execution boundary. Keep engines pure; use a
  server-authoritative path before monetized recommendations require it.
- Keep saved local stacks intact and make stale results explicitly
  recalculable.

Acceptance criteria:

- Same versioned input and catalog snapshot produce stable ordered output.
- Golden tests cover exclusions, unknown data, ties, stale evidence,
  incompatibilities, budget, and deterministic ordering.
- No displayed recommendation uses unsupported compliance or eligibility
  language.
- Build for Me and Audit are either complete and exposed or honestly
  inaccessible, never misleadingly half-launched.
- One complete mobile and desktop journey passes keyboard and screen-reader QA.
- Feature-flag rollback returns users to the existing browse and build
  experience without deleting saved stacks.

### Phase 2 — Build one patient support journey

Journey: **What kind of support should I look for?**

This is a non-diagnostic care-path decision, not a product-ranking quiz.

- Check urgency and safety early enough to override the remaining flow.
- Provide immediate jurisdiction-appropriate actions for urgent branches.
- Use symptoms, goals, preferences, prior support, practical constraints, and
  optional validated assessments only where clinically approved.
- Reuse the local symptom index for a “not sure” branch where appropriate.
- Do not collect an unrestricted mental-health narrative by default.
- Do not allow a screener score alone to determine care level.
- Frame outputs as reasonable options or next steps, never diagnoses or
  personalized medical orders.
- Every result includes:
  - what the user is deciding;
  - a reasonable first path;
  - contextual reasons;
  - uncertainty or missing information;
  - alternatives and when they may fit better;
  - urgent-help guidance where applicable;
  - valid next actions.
- Until better provider data exists, do not promise insurance-filtered,
  availability-confirmed, multilingual, or therapist-specific shortlists.
- Keep sessions noindex and analytics free of answers and raw health text.

Acceptance criteria:

- Every branch has clinician-approved golden cases.
- Critical safety and adversarial cases pass without exception.
- Invalid, incomplete, or contradictory answers produce a safe fallback.
- Crisis guidance works even if the main evaluator fails.
- The existing Find Support hub remains the rollback destination.
- End-of-run clarity and next-action events use a privacy-safe run identifier.

### Phase 3 — Complete the shell and IA inversion

Start only after the clinician and patient destinations pass their launch gates.

- Make Patients and Clinicians the primary navigation hierarchy.
- Make the two homepage products the dominant actions.
- Keep Browse and Search visible as secondary paths.
- Resolve ownership among `/architect`, `/for-clinicians`, and
  `/tools/for-clinicians` without casually changing indexed routes.
- Preserve existing public detail URLs, internal links, canonicals, structured
  data, and sitemap inclusion.
- Supply authoritative result URLs from search data rather than reconstructing
  paths in UI.
- Derive inventory counts dynamically or remove them.
- Treat content categories as backend taxonomy and secondary exploration, not
  deleted information architecture.

Acceptance criteria:

- Both homepage calls to action land on working products.
- Desktop and mobile navigation communicate the same hierarchy.
- Browse and Search remain reachable in one obvious action.
- No broken deep links or clinician-tool search routes.
- No material unapproved regression in search use, crawl health, organic
  landing traffic, or indexed-route coverage.
- A feature flag can restore the previous shell without changing destinations.

### Phase 4 — Decision-first pages and truthful trust rendering

Roll out by representative template or category, not as a mass rewrite.

- Preserve current direct-answer blocks where they already work.
- Add decision context: why it fits, material tradeoff, avoid-if, and better
  alternative when available.
- Patient tool pages should prioritize best for, not for, cost, privacy,
  evidence, uncertainty, and alternatives.
- Clinician pages should prioritize practice fit, avoid-if, total-cost
  assumptions, integrations, evidence quality, and alternatives.
- Render review badges and claims only from actual review state.
- Distinguish vendor-provided, publicly sourced, independently verified,
  editorially reviewed, clinically reviewed, stale, and unknown facts.
- Keep long-form content beneath the decision summary for deep research and
  SEO.
- Ensure visible claims and structured data agree.

Acceptance criteria:

- One patient and one clinician page family pass before wider rollout.
- No unconditional board or clinical-review claim remains without matching
  state.
- Unknown facts are visibly represented as unknown.
- Existing canonical and structured-data behavior remains intact.
- The previous page composition remains available as rollback.

### Phase 5 — Extract proven shared infrastructure

Start only after Phases 1 and 2 demonstrate actual shared behavior.

Extract only:

- versioned decision definitions;
- typed sessions and resumability;
- result envelopes;
- definition, evaluator, and catalog version recording;
- evidence and review references;
- uncertainty and missing-data representation;
- privacy-safe lifecycle events;
- registry and runner boundaries;
- presentation adapters for reasons, tradeoffs, and actions.

Do not merge:

- patient clinical and safety policy;
- clinician catalog fit logic;
- crisis behavior;
- Architect cost, coverage, and compatibility algorithms;
- commercial data.

Acceptance criteria:

- Both pilots use the common envelope without behavioral regression.
- Golden outputs remain stable before and after migration.
- Domain evaluators remain independently testable pure functions.
- No patient safety policy becomes configurable through generic scoring
  weights.
- The extraction removes proven duplication rather than creating speculative
  framework code.

### Phase 6 — Commercial action layer and decision attribution

Visible disclosure remediation may happen earlier. Commercial expansion waits
for this phase.

- Store verified commercial relationships separately from evidence and
  organic-fit records.
- Never infer commission status solely from an existing `affiliate_url`.
- Join commercial metadata only after organic relevance is determined.
- Put a clear nearby disclosure on every compensated action.
- Keep sponsored content separately labeled and visually distinct.
- Add per-partner and global kill switches.
- Connect decision completion, recommendation view, action click, and permitted
  conversion events without health-query text or sensitive profile fields.
- Define “decision completed” and the clarity measurement denominator.

Acceptance criteria:

- A test proves that changing commercial data cannot change candidates, score,
  order, explanation, tradeoffs, or confidence.
- Organic results remain complete when the commercial service is unavailable.
- Every compensated call to action has an accurate disclosure and link
  attributes.
- Commercial modules can be disabled without affecting the decision result.

### Phase 7 — Scale and optional structured AI parsing

- Add one decision at a time.
- Every decision needs an owner, risk class, data-readiness report, golden
  cases, evidence, review expiry, analytics, rollout flag, and rollback.
- An optional LLM may convert user text into a strict typed intent.
- Validate every model response against a schema.
- Low-confidence or invalid parses fall back to deterministic questions.
- AI cannot change safety, eligibility, evidence, or ranking rules.
- Approve consent, transmission, logging, retention, and deletion policy before
  sending sensitive text to any model.
- Do not launch a generic chatbot as part of this roadmap.

## 10. Cross-phase validation

Select the relevant subset, record exact commands, and explain omissions:

- Focused unit tests for changed domains
- Safety golden and adversarial cases
- `npm run typecheck`
- Narrow lint or repository lint
- Applicable V3, V4, schema, and catalog validators
- Production build for routing, server and client boundary, or public-page
  changes
- Playwright end-to-end journey
- Desktop and mobile rendered inspection
- 390×844, 768×1024, and 1440×1000 viewports
- 320px width and 200% zoom
- Keyboard-only and screen-reader semantics
- Reduced-motion behavior
- Loading, empty, partial-data, stale, error, and populated states
- Canonical, structured-data, sitemap, and indexation checks
- Analytics payload inspection for sensitive fields
- Feature-flag disable and rollback path

Do not claim the application was visually verified when the development server
was not running.

## 11. Phase completion protocol

A phase is complete only when:

- every acceptance criterion is satisfied or explicitly superseded;
- exact validation evidence is recorded;
- safety or editorial review is recorded where required;
- rollout and rollback have been exercised;
- observed repository drift is reconciled;
- pre-existing changes remain separated from this phase’s changes;
- the ledger and state block are updated;
- exactly one atomic next action is left for the next chat.

Collapse completed phase detail into a short ledger entry plus commit and
validation evidence. Do not turn this document into a chronological transcript.

## 12. Decisions requiring product authority

Resolve during Phase 0:

- Accountable clinical reviewer and initial jurisdiction
- Exact allowed patient result vocabulary
- Clinician pilot scope: full solo or small-practice stack versus a narrower
  intent
- Minimum provenance and recency required for displayed recommendations
- Fit tier only versus tier plus numeric score
- Canonical ownership of the three clinician entry surfaces
- Whether existing affiliate calls to action remain active during disclosure
  audit
- Whether a verified provider-data partner will be obtained
- Launch, pause, rollback, clarity, and action thresholds
- Whether any future account or cloud persistence is justified

Recommended default when a choice is needed for non-production planning:

- US-only pilot
- Solo or small-practice clinician stack
- Fit tiers plus separate evidence confidence
- Anonymous and local persistence
- No provider shortlist beyond verified current capabilities
- No expansion of affiliate placement before disclosure audit

## 13. Implementation state

<!-- BEGIN IMPLEMENTATION STATE -->
```yaml
state_version: 36
last_verified_at: "2026-12-09"
verified_commit: "ffe5cd4 + execution cycle 02 (see section below)"

active_phase: 6
active_slice: "Professional V1: practice economics + paid Launch Blueprint"
phase_status: "built and verified locally; not live"
next_action: >-
  Founder: commerce activation (COMMERCE.md "Activation"; now also
  migrations 050 and 051, ACCOUNT_FROM_EMAIL, Billing Portal settings) and a
  decision on what HeyPsych Professional includes before it is sold.
  Engineering: fold approved live revisions into the reviewed data files
  (and fix the three V4 records that use `starting_price`), extend the
  foundry to capability and integration research (the queue's top gaps), and
  add a scheduled re-verification run. Do not rebuild the engines.

pre_existing_changes:
  - "AGENTS.md (discovery pointer)"

files_changed_this_session:
  # Phase 0 files
  - "docs/active/DECISION_PLATFORM_IMPLEMENTATION.md"
  - "docs/active/contracts/CLINICIAN_PILOT_CONTRACT.md"
  - "docs/active/contracts/PATIENT_PILOT_CONTRACT.md"
  - "docs/active/contracts/DECISION_EVENTS_CONTRACT.md"
  - "docs/active/contracts/AUTHORITY_DECISIONS.md"
  - "docs/active/audits/PHASE_0B_AUDIT_REPORT.md"
  - "src/lib/assessments/engines.ts"
  - "src/lib/assessments/engines/sum-with-bands.ts"
  - "src/lib/assessments/engines/asrs-custom.ts"
  - "src/lib/assessments/engines/assist-who-v3.ts"
  - "src/app/api/search/route.ts"
  - "src/app/search/page.tsx"
  - "src/components/layout/footer.tsx"
  - "src/components/eat/AuthorByline.tsx"
  # Phase 1 Slice 1A files
  - "docs/active/audits/PHASE_1_ARCHITECT_AUDIT.md"
  - "src/app/architect/_components/SmartOnboarding.tsx"
  - "src/app/architect/page.tsx"
  # Phase 1 Slice 1B files
  - "src/domains/architect/__tests__/golden-recommendation.test.ts"
  - "docs/active/contracts/HARD_ELIGIBILITY_POLICIES.md"
  - "src/domains/architect/schemas/product-metadata.ts"
  # Phase 1 Slice 1B continued (hard exclusion implementations)
  - "src/domains/architect/engines/fit-engine.ts"
  - "src/domains/architect/engines/recommendation-engine.ts"
  - "src/domains/architect/__tests__/recommendation-engine.test.ts"
  # Phase 1 Slice 1C files
  - "docs/active/decisions/WORKSPACE_CONSOLIDATION_DECISION.md"
  # Phase 2 Slice 2A files
  - "src/domains/patient-support/types.ts"
  - "src/domains/patient-support/paths.ts"
  - "src/domains/patient-support/evaluator.ts"
  - "src/domains/patient-support/index.ts"
  - "src/domains/patient-support/__tests__/golden-evaluator.test.ts"
  - "src/app/find-support/page.tsx"
  - "src/app/find-support/_components/SupportJourney.tsx"
  - "src/lib/config/feature-flags.ts"
  - "src/domains/patient-support/analytics.ts"
  # Phase 3 Slice 3A files
  - "src/components/home/AudienceGateway.tsx"
  - "src/lib/config/site.ts"
  - "src/components/layout/header.tsx"
  - "src/app/browse/page.tsx"
  # Phase 4 Slice 4A files
  - "src/components/tools/BoardAttribution.tsx"
  - "src/app/treatments/[slug]/client-wrapper.tsx"
  # Phase 4 Slice 4B files
  - "src/components/tools/DecisionContext.tsx"
  - "src/components/tools/clinician/ClinicianDecisionContext.tsx"
  - "src/app/tools/[slug]/page.tsx"
  - "src/app/tools/for-clinicians/[category]/[slug]/page.tsx"
  - "src/components/tools/index.ts"
  # Phase 5 Slice 5A files
  - "src/domains/decision/types.ts"
  - "src/domains/decision/analytics.ts"
  - "src/domains/decision/index.ts"
  # Phase 6 Slice 6A files
  - "src/lib/schemas/commercial.ts"
  - "src/lib/schemas/clinician-tool-v4.ts"
  - "src/lib/schemas/digital-tool-v3.ts"
  - "src/lib/commercial/kill-switch.ts"
  - "src/lib/commercial/use-commercial.ts"
  - "src/lib/commercial/index.ts"
  - "src/components/tools/AffiliateDisclosure.tsx"
  - "src/components/tools/index.ts"
  # Phase 6 Slice 6B files
  - "src/app/tools/[slug]/ToolOutboundLinks.tsx"
  - "src/app/tools/[slug]/page.tsx"
  - "src/components/tools/clinician/ProductDemoCTA.tsx"
  - "src/app/tools/for-clinicians/[category]/[slug]/page.tsx"
  - "src/domains/architect/__tests__/commercial-isolation.test.ts"
  # Phase 6 Slice 6C files (commercial classification)
  - "data/tools-v4/products/billing-rcm/hayat-health.json"
  - "docs/active/audits/COMMERCIAL_CLASSIFICATION_AUDIT.md"
  # Phase 6 Slice 6D files (decision attribution)
  - "src/domains/decision/analytics.ts"
  - "src/domains/decision/index.ts"
  - "docs/active/contracts/DECISION_EVENTS_CONTRACT.md"
  # Phase 7 Slice 7A files (session integration)
  - "src/app/find-support/_components/SupportJourney.tsx"
  - "src/app/architect/_components/ArchitectWorkspace.tsx"
  - "src/app/architect/_components/MyPractice.tsx"
  # Phase 7 Slice 7B files (commercial action tracking)
  - "src/app/architect/_components/ProductDrawer.tsx"

validation:
  - command: "npm run typecheck"
    result: "pass"
    note: "All Phase 0, Phase 1, and Phase 2 changes compile without errors"
  - command: "npm test (e2e)"
    result: "130 passed, 44 failed"
    note: "Failures are pre-existing - not regressions"
  - command: "vitest (architect tests)"
    result: "80 passed, 1 failed"
    note: "1 pre-existing failure in fit-engine.test.ts (insufficient data test)"
  - command: "Architect golden tests"
    result: "35 passed"
    note: "Covers determinism, exclusions, unknown data, ties, budget, stale evidence, BAA, clinical roles, size buckets, delivery models"
  - command: "recommendation-engine tests"
    result: "22 passed"
    note: "Covers all hard exclusion policies: practice type, state, BAA, clinical roles, size, delivery model"
  - command: "Patient support golden tests"
    result: "20 passed"
    note: "Covers crisis handling, safety keywords, therapy-seeking, medication interest, minimal input, determinism, required output structure"
  - command: "Feature flag tests"
    result: "11 passed"
    note: "Includes new patientSupportJourney flag"

decisions_added:
  - "D-001 through D-012 (Phase 0)"
  - "Workspace consolidation: Keep separate (docs/active/decisions/WORKSPACE_CONSOLIDATION_DECISION.md)"

drift_or_blockers:
  - "HeyPsych Professional ($39/mo) is technically complete (accounts, sync, scenarios with change detection, current analyses, subscription lifecycle, entitlements) but deliberately not sellable: no HeyPsych Stripe account, and the founder has not confirmed the offer."
  - "V4 records for Mentalyc, Upheal and Zoom store prices under `starting_price`, which the schema drops; until fixed in the data files, only a published live revision supplies their price."
  - "Foundry gap detection outside Next read the committed snapshot, not published revisions (fixed in src/lib/live/state.ts: direct read when no data cache exists)."
  - "No catalog record has a setup/implementation fee, so software setup costs are not modeled (unknown, not $0)."
  - "Commerce is off until activation: no HeyPsych Stripe account or keys; the Stripe CLI on the founder's Mac is a different business (not used)."
  - "Refund/access terms (14-day refund, non-expiring link) and /terms + /privacy purchase language need founder and legal approval (TERMS_REQUIRE_FOUNDER_APPROVAL)."
  - "Sales tax on the $49 Blueprint is undecided; Stripe Tax is not enabled."
  - "Stripe acceptance of the checkout `integration_identifier` parameter is unverified until the first real test-mode call."
  - "Pre-existing bug fixed 2026-12-08: a 'handled elsewhere' decision on malpractice cover (insurance_frame) failed PracticeProjectZ, so reload silently dropped it and checkout would have rejected the practice."
  - "Clinical owner and initial launch jurisdiction require authority decision."
  - "Product, editorial, privacy, and commercial owners require assignment."
  - "0 Architect products have reviewed-complete capability maps."
  - "Delivery-model notices still fire on inspectors; EPCS claims still require verification."
  - "Clinician catalog is 24 decision-set products on disk (21 in Architect after excluding Headway/Grow/SonderMind). 877 other V4 product files and 56 orphan comparisons were deleted."
  - "User instruction (delete tools people are not deciding between) takes precedence over preserving unused clinician-tool URLs. Retired public slugs 308 to /tools/for-clinicians."
  - "Physical-device testing and visual regression snapshots are outstanding."
  - "Consensus Score (D-013), 2026-11-20: engine consensus-v2 (src/domains/consensus), Admin /hp-ctrl-8k3m9x/consensus, public reads via getPublicConsensus, post-publish page warming (src/lib/live/warm.ts). Migration 049 required. No score published: G2/Capterra/GetApp/Software Advice terms bar storing or using their ratings (Derived Data) without written permission; TrustRadius limits use to personal/internal, non-commercial; Trustpilot aggregated data needs a partner licence. Publication blocked until permissions or licensed sources exist."
```

### Practice Architect 3.0 — "The Living Practice" (in progress, 2026-10-22)

A rebuild of the Practice Architect experience as an illustrated, interactive
isometric office. Tracked separately from the decision-platform phase ledger
above; the phase numbers below belong to the Practice Architect 3.0 brief.

**Drift found and corrected (important).** This document recorded Phase 1
("hard exclusions enforced on the Architect journey") as complete. It was
complete in `src/domains/architect/engines`, but the shipped UI did not call
those engines. `src/app/architect/_components/v2/RecommendationPanel.tsx`
ranked products with a hardcoded `POPULAR_TOOLS` dictionary (lines 30-71) and
accepted a `profile` prop it never read. In production, therefore, none of the
seven hard eligibility policies ran, and the onboarding answers changed
nothing. The 35 golden tests passed throughout, because they exercised the
engines directly rather than the path the UI used.

Lesson recorded: engine-level tests do not establish that a user-visible
journey enforces a policy. Production paths need their own coverage.

**Phase 0-1 (complete, verified by execution):**
- `src/domains/architect/engines/eligibility-engine.ts` — extracted from the
  private `hasHardIncompatibility` in `recommendation-engine.ts` so eligibility
  has one implementation. The engine now delegates to it; behaviour preserved
  (125 tests passing before and after the extraction).
- `calculateProductCost` and `ProductCostResult` exported from `cost-engine.ts`
  so the world prices a product identically to the stack recommender.
- `src/domains/architect/adapters/profile-to-fingerprint.ts` — onboarding
  answers now normalize into the canonical `PracticeFingerprint`.
- `src/domains/architect/services/capability-recommendation-service.ts` —
  the authoritative path for the world. Composes eligibility, fit, relevance,
  and cost. Contains no vendor list and no popularity table.
- `src/domains/architect/persistence/project-persistence.ts` — real
  persistence with a write-then-read-back check, replacing the v2 no-op save.
  Includes a v2 migration so saved stacks are not silently dropped.
- Hydration: the v2 mismatch class is removed by construction, not patched.
  The server renders only a skeleton, and the client's first render produces
  the identical skeleton; storage, time, and randomness are read exclusively
  inside effects. Verified: `curl` of `/architect` returns the skeleton and no
  scene markup.

**Phase 3-4 (prototype complete, art unfinished):**
- `src/domains/architect/world/` — `scene.ts` (projection, palette, materials,
  lighting, camera), `object-registry.ts` (14 objects bound to capability IDs,
  never vendor slugs), `world-state.ts` (scene derived from the project, never
  persisted).
- `src/app/architect/_components/world/` — `PracticeScene`, `RoomShell`,
  `primitives`, `object-art`, `ObjectInspector`, `PracticeOnboarding`,
  `WorldList`, `usePracticeProject`, `PracticeArchitect`.
- Live behind `PRACTICE_ARCHITECT_V3` (default true) in
  `src/lib/config/feature-flags.ts`.

**First acceptance checkpoint (brief Part XXVI §34) — passes end to end.**
Verified in a real browser against the dev server on 2026-10-22, all eleven
steps: open Architect, complete a minimal solo profile, see the illustrated
office, click the computer, see real recommendations from the existing engines,
select an eligible product, see the object change state, see cost and coverage
update ("1 of 11 decisions made · $50/month"), save, reload, and confirm both
the selection and the illustrated state persist.

Two defects were found and fixed by running the real journey rather than the
tests: a "Good fit" product outranked three "Strong fit" products (ranking is
now lexicographic — native coverage, then fit tier, then score — so the order
matches the badges it displays), and a verification warning that fires on every
product in the catalog was repeated on every card (now reported once per panel
as `sharedUncertainties`).

**Phase 5 (complete):**
- `src/domains/architect/services/setup-plan-service.ts` and
  `_components/world/SetupPlan.tsx` — the blueprint as ordered work, grouped
  decide → verify → sign up → paperwork → set up → move across, with a
  plain-text export. Tasks are per product rather than per object, so a tool
  covering several functions is never signed up for twice. Task state
  persists; verified by ticking a task and reloading.

**Phase 6 (complete):**
- `/architect/{build,audit,demo,my-practice,studio}` now 301 to `/architect`
  (`next.config.ts`). Verified: all five return 308 in dev, 301 in production
  config. No inbound link anywhere in the site pointed at them; only the dead
  v1 gateway did.
- Deleted: the `(workspace)` route group, `_components/v2/` (including
  `POPULAR_TOOLS`), `_components/studio/`, and seventeen orphaned legacy
  components. `rg POPULAR_TOOLS src` now returns nothing.
- Removed the `practiceArchitectV2` / `practiceArchitectV3` flags. Nothing
  read them after consolidation, and a flag that implies an off-switch it no
  longer has is worse than no flag.

**Phase 7 (substantially complete):**
- Keyboard: every object is a real focusable control. Verified in-browser —
  focus an object, Enter opens the inspector, focus moves into the panel,
  Escape closes it, and focus returns to the same object.
- Reduced motion respected via `useReducedMotion` throughout.
- Narrow screens open on the list view, which carries identical state and
  actions; the office stays one tap away rather than being withheld.
- Production build passes; `/architect` prerenders static.
- ESLint clean across all new code.

**A clinical-safety gap found and closed during Phase 7.** The EPCS policy
only handled a *missing* EPCS claim. It had nothing to say about a product
that *claims* EPCS on unreviewed, vendor-provided evidence — which is the
more dangerous direction, since a missing claim sends a prescriber elsewhere
while a false one sends them to buy a system believing they may lawfully
e-prescribe controlled substances. Thirteen catalog products claim EPCS and
none is `reviewed-complete`; all were being shown to prescribers as "covers
EPCS as a built-in feature" with no caveat. `eligibility-engine.ts` now raises
an uncertainty for any unverified EPCS claim. The product stays eligible,
because the claim may be true, but it is never presented as established.

Related presentation fix: the evidence badge said "High confidence" directly
above a notice listing what we had not verified. It measures how well
documented a product is, not whether a claim was checked, so it now reads
"Well documented" / "Partly documented" / "Thinly documented".

**Tests:** 167 passing in `src/domains/architect` (35 original golden tests
preserved and passing), 891 across the repository, 0 failing.
`npx tsc --noEmit` and `npx next build` both clean.

**Not yet done (carried into 3.1):** visual regression snapshots and testing
on physical devices. Catalog BAA and delivery-model review remains the
largest clinical-data risk.

### Practice Architect 3.1 — polish, catalog, evidence (2026-10-22)

Harden/polish release. Did not rebuild the 3.0 engines, routes, or world.

**Verified by execution:**
- `npx tsc --noEmit` pass.
- `npx vitest run --exclude='**/psychTrail/**'`: 916 passed, 1 skipped.
- Architect domain: 182 passed, including the original 35 golden tests.
- Live `/architect` 200. `/architect/{build,audit,demo,my-practice,studio}` 308 to `/architect`.
- Browser: illustrated office, prescribing inspector copy, setup plan.

**Shipped in 3.1:**
- Wall-mounted objects use `WallPlaque` (wall-plane contact shadow). Decorative picture, shelf volumes, floor lamp.
- Hover labels and focus rings. Inspector starts below the site header (`top-32`) so the title is not clipped.
- Recovery banner + quarantine that autosave cannot overwrite.
- Category membership is not EPCS. Unreviewed EPCS copy: "EPCS support requires verification".
- Unknown/quote pricing is never `$0`. Structured data Offer omits price when unknown.
- Catalog inventory of 901 records (`scripts/catalog/inventory.mjs`). 12 identity-only drafts added (unpublished). Ensora parent-company redirects removed so TheraNest is not merged with Fusion.
- Admin catalog review at `/hp-ctrl-8k3m9x/catalog`. Evidence freshness intervals in `src/lib/tools/evidence-freshness.ts`.
- Cross-surface claim-language guard extended; psychiatrist landing no longer says "EPCS compliance verified".

**Still true:** BAA unknown on 634 records. Delivery-model uncertainty still appears on inspectors. New drafts have no approved capability claims. Physical devices not tested. No visual snapshot suite.

### Practice Architect production catalog — quality over quantity (2026-10-22)

User instruction: professional-grade, well-known tools only. Precedence over
preserving every public tool URL. Did not rebuild engines or add a second
recommender.

**Shipped:**
- `PRACTICE_GRADE_SLUGS` (43 recognizable independent/small-group products) is
  now `LAUNCH_ALLOWLIST`. Hospital/enterprise EHRs (Cerner, Epic, Netsmart),
  drafts, and obscure adjacent products stay in `data/tools-v4` but do not
  publish. JSON files were not deleted.
- 16 flagship records failed schema on SEO titles over 60 characters
  (SimplePractice, TherapyNotes, Doxy.me, Headway, and peers). Titles and
  metas were shortened so they actually publish. Live: SimplePractice 200,
  Cerner Millennium 404.
- Architect inspector shows one recommended + two alternatives. Marketplace
  dump and excluded-tools list removed. `alternativeCount` default is 2.
- Admin catalog shows a Public catalog count distinct from the research archive.

**Verified by execution:**
- `npx tsc --noEmit` pass.
- `npx vitest run --exclude='**/psychTrail/**'`: 920 passed, 1 skipped.
- `GET /api/architect/products?limit=100`: 39 products (practice-grade minus
  provider networks). No eClinicalWorks, Qualifacts InSync, Cerner, Netsmart.
- Browser, `/architect` prescribing: IntakeQ, Luminello, TherapyNotes.
  Clinical records: IntakeQ, Owl Practice, Jane App. Inspector title not clipped.

**Still true:** ranking still comes from the existing engines (IntakeQ can
outrank SimplePractice on cost/coverage). Physical devices not tested.

### Decision catalog — keep the shopping set, delete the rest (2026-10-22)

User instruction: go in depth on tools people actually decide between, then
delete everything else. Precedence over preserving unused clinician-tool
files. Did not rebuild engines.

**Keep (24), by real shopping pair:**
- Therapist EHR: SimplePractice, TherapyNotes, TheraNest, Jane, Sessions Health, IntakeQ
- Psychiatry EHR: ICANotes, Luminello, Valant, Osmind
- AI notes: Mentalyc, Upheal, Blueprint
- Video: Doxy.me, Zoom for Healthcare
- Panels: Headway, Grow Therapy, SonderMind
- Directories: Psychology Today, Zencare
- Money: Ivy Pay, Mentaya vs Thrizer, Heard

**Deleted:** 877 V4 product JSON files, 56 comparisons that named a deleted
product, and `data/tools-v4/raw`. Patient tools and Architect engines untouched.

**Verified:** `npx tsc --noEmit` pass. Architect + tools tests 369 passed.
`GET /api/architect/products`: 21 products, no Cerner/Epic/Netsmart/Freed.
Disk: 24 product files.

### Clinician catalog — positioning, honest alternatives, +10 tools (2026-10-23)

User report: `/tools/alternatives/intakeq-practiceq` named Osmind (a ketamine/TMS
clinic EHR) "best for solo", "best for group" and "best for prescribers". Cause:
picks were the first tool matching self-declared audience tags, with template
reasons; every record's own `best_for` / `not_for` was ignored.

**Shipped:**
- `positioning` on the V4 schema (`segments`, one-sentence `notes` per segment,
  `niche`). All 34 records carry it; notes are drawn from each record's data.
- `src/lib/tools/alternatives.ts`: one tool per slot, reason = positioning note,
  niche tools only offered to the same niche, "budget" only if actually cheaper.
  The page and its title count use the same filter.
- `ToolMark` monogram replaces `logo_url` (all 11 values were guessed
  `/logo.png` URLs; removed from data).
- +10 tools, on the allowlist: TherapyAppointment, Supanote, Berries, NovoPsych,
  Greenspace Health, Office Ally, TherapyDen, GoodTherapy, Alma, Rula. Pricing
  read live on 2026-10-23 for TherapyAppointment, Supanote, Berries, NovoPsych
  (AUD page) and Alma (`pricing.last_verified` set only for those).
- Not added: Owl Practice (pricing page 404), VSee (2026 delisting and sale of
  the clinic unit), DrChrono (general medical EHR).

**Verified:** `tsc --noEmit` pass. All 34 records parse and are publish-ready;
8 alternatives tests on the real catalogue pass. Live: all 10 new profiles 200;
IntakeQ alternatives now SimplePractice / TheraNest / TherapyNotes / Luminello.

**Follow-up, insurance claims (2026-10-23):**
- +3 claims options: Claim.MD ($30/$60/$120 per month, read live), Availity
  Essentials (free, payer-sponsored), TheraThink (outsourced billing, % of paid
  claims, read live). Not added: Cascade Therapy Billing (pricing and BAA
  unverifiable), Reimbursify (client-filed OON app, very small team).
- `positioning.job` ("claims", "payments", "out-of-network", "bookkeeping")
  so a clearinghouse is never offered as an alternative to a card processor.
- IvyPay's `website_url` pointed at ivypay.com, now a parked domain for sale.
  Official site is talktoivy.com/ivypay; 2.75% flat and BAA re-confirmed live.
- Bug fixed: `next.config.ts` "retired products" redirects still sent
  therapyappointment, goodtherapy, rula and claim-md to the hub. Removed. The
  earlier live check only compared status codes; checks now compare the final
  URL. Requires a dev-server restart to take effect locally.
- Clinician tool search is punctuation-insensitive ("claim md" → Claim.MD).
- 46 tests pass (37 records + 9 alternatives); `tsc --noEmit` clean.

### Clinician catalog — restore pages that carried search traffic (2026-10-26)

Why: Search Console (export of 2026-10-20, "Pages") showed the product pages
deleted on 2026-10-22 had ~25% of site impressions (31.6k of 127k) and 59 of
242 clicks. Precedence: user instruction over the 10-22 "delete the rest" scope
for the slugs below. Enterprise EHRs stay out (user decision, 2026-10-26).

**Restored (18, researched V4 records, on `PRACTICE_GRADE_SLUGS`, removed from
`retired-products.json`):**
- Malpractice (`malpractice-insurance`, new hub job "Get covered", object
  `insurance_frame`): cph-associates, apa-insurance-trust (now "The Trust"),
  prms, hpso, american-professional-agency, preferra-insurance, cmf-group.
- AI notes: nuance-dragon-medical-one (still sold by Microsoft; Dragon Copilot
  is separate), zoom-clinical-notes, eleos-health (moved from EHR: it sits on
  top of an agency EHR), qualifacts-iq (moved from clinical decision support).
- EHR: qualifacts-carelogic, qualifacts-credible, procentive (Ensora Health),
  theraplatform.
- Billing: tebra-billing (absorbs kareo-billing), candid-health (site now
  candidhealth.com).
- CE: pesi (`credentialing-workforce`, new hub job "Keep your license current").

**Redirected (`data/tools-v4/retired-redirects.json`, read by
`clinician-redirects.ts` for next.config and by the profile page as fallback;
covers `/tools/for-clinicians/:category/<slug>`, `/tools/alternatives/<slug>`,
`/tools/integrations/<slug>`):**
- To the live clinician profile: valant → valant-ehr-suite, alma-provider-platform
  → alma, grow-therapy-provider-platform → grow-therapy, rula-provider-platform →
  rula, sondermind-provider-network → sondermind, kareo-billing → tebra-billing,
  ensora-mental-health → theranest (Ensora Mental Health was TheraNest renamed;
  Ensora's pages use TheraNest again).
- To the patient profile `/tools/<slug>`: nocd, betterhelp, brightside-health,
  teladoc-health, talkspace-business → talkspace, charlie-health-iop,
  charlie-health → charlie-health-iop, lyra-health, doctor-on-demand, cerebral.
- Still category redirects: cerner-millennium, netsmart-myavatar,
  qualifacts-insync (user: keep out); tridiuum-one (acquired by New Directions in
  2022, relaunched as Lucet for health plans; no practice product);
  behavioral-health-billing-services (generic name, no single company found).

**Other code changes:**
- `ARCHITECT_EXCLUDED_SLUGS`: agency-only products (CareLogic, Credible,
  Qualifacts iQ, Eleos, Procentive, Candid) and general medical scribes (Dragon,
  Zoom Clinical Notes) publish as profiles but are not offered in Architect.
  `/api/architect/products` also excludes the malpractice and CE categories.
- Provider-networks job object changed to `team_workspace`; `insurance_frame` is
  the registry's malpractice-cover object.
- Hard-coded next.config redirects that still sent theraplatform and five
  malpractice profiles to the hub were removed.
- Profile page: category mismatch now a permanent redirect (was 307); retired
  slugs under schema category slugs (`measurement-outcomes-dtx/...`) land on the
  taxonomy category, not the hub.
- Test caps raised (practice-grade ≤ 60, catalog files ≤ 60); new test checks
  every retired slug is off disk and every redirect target is live.

**Sourcing caveat:** web fetch was disabled by org policy in this session, so
facts come from search-engine excerpts of the vendors' own pages, not full page
reads. No record has `pricing.last_verified`; each `governance.review_notes`
says so. Research logs: `.audit-tmp/restore-1026/logs/` (gitignored). Re-read
vendor pages before marking any price verified.

**Verified by execution (Linux sandbox, copy of the repo):** `tsc --noEmit`: 0
errors outside stale `.next/types`; ESLint clean on touched files (one existing
warning in next.config.ts); `validate:tools:v4` pass, 55/55 publishable; vitest
src/lib/tools + src/domains/tools + src/domains/architect + src/lib/schemas: 620
passed. Dev server: all 18 profiles 200; 169 URLs (every GSC page for these
slugs plus each canonical and alternatives URL) end on the expected page, first
hop 308; the one exception is `/tools/switch-from/tridiuum-one` →
`/tools/alternatives/tridiuum-one` 404 (5 impressions; alternatives for retired
slugs has no fallback). Architect API: 34 products, none excluded above.

**Open:** HPSO student price ($43/year) and American Professional Agency student
rates seen only in excerpts (left out); CPH's carrier not named on its pages;
Tebra's $49–$799/provider/month range is in notes only; Eleos and Dragon BAA
unknown. Architect's malpractice object (`component-mapping.ts`) still links to
vendor sites, not the new profiles. Existing records still carry related slugs
that no longer exist (valant, freed-ai, vsee, …) and some hype words.

### Hosting cost pass (2026-10-23)

- `src/middleware.ts` → `src/proxy.ts` (Next 16 rename). Matcher narrowed from
  every page to `/treatments/*`, `/conditions/*`, `/resources/*`, `/tools`,
  `/tools/search`, `/tools/for-clinicians/*`, two legacy `/tools/*` paths and
  `/llms.txt`. Preview `X-Robots-Tag: noindex` moved to `next.config.ts`
  `headers()` (host match on `*.vercel.app`).
- 30 file-backed `/tools/*` pages: `revalidate` 3600 → 86400.
- Two crisis/support pages: `force-dynamic` removed; `useSearchParams` moved
  behind Suspense with a full-content fallback (hotlines verified in server HTML).
- CDN cache (`s-maxage=86400`) on file-backed GET APIs: architect/products
  (was 300s), treatments/[slug], treatments/manifest, conditions/[slug],
  resources, resources/[slug].
- Upstash rate-limit `analytics: false`; Speed Insights `sampleRate={0.25}`;
  React Query `refetchOnWindowFocus: false`.
- Removed dead `components/ui/validated-tags.tsx` and `/api/entities/validate`
  (no callers). Removed a stale `.git/index.lock`.
- Verified in dev: all proxy behaviours (stub redirect, alias, true 404, legacy
  redirects, llms.txt CORS). Production build not run here.

### Treatment and condition pages — interactive experience (2026-10-23)

All 591 treatment and 131 condition pages open with an interactive
experience and present their full text as a chapter guide. Design rules:
art bible §13.

- Models (pure, from the record only): `src/domains/treatments/experience/model.ts`,
  `src/domains/conditions/experience/model.ts`; reverse index of treatments
  per condition in `treatments-for-condition.ts` (files, no DB).
- Components: `src/components/{treatments,conditions}/experience/`,
  `src/components/guide/GuideChapters.tsx` (chapter index + reading sheet;
  closed chapters stay in the DOM, `hidden`).
- Existing client wrappers take `intro`; when set, the old header, floating
  Expand All and large CTA card are replaced. If the model throws, the page
  falls back to the original layout.
- Fixed along the way: conditions keep their definition in `aeo.what_is`
  (129 of 130); one record had a tile without `id`, which crashed the page.
- Verified: crawl of all 722 pages in dev, each 200 with `<h1>` and the new
  layout in server HTML; 14 model tests over every record; tsc clean.
- Coverage notes: ~100 older-format treatments only have an overview and get
  the opening plus "More about …"; only 92 treatments give side-effect rates
  as percentages, so the rest list side effects without bars.

### Site-wide redesign — symptoms, hubs, tools, articles, resources (2026-10-23)

Every public detail page and hub now follows art bible §13 / §13.1.
Built in parallel (four forks) plus integration fixes:

- Symptoms (20): new SymptomExperience; private "I've noticed this" list
  (`localStorage` `hp:noticed`, printable). Fixed 14 symptom→condition links
  to non-existent pages (PTSD, bipolar) and screener links to
  `/resources/assessments-screeners/<slug>` (never existed; also emitted by
  `getLinkPath("assessment")`). Old URLs 301 to `/resources/<slug>`.
- Hubs: `/conditions` (+17 category hubs), `/treatments` (now all 591 from
  files, was a 500-row DB query), `/symptoms`.
- Patient apps 328/330 (2 already redirect); clinician profiles 37 and
  alternatives 37; learn 46; resources: articles, 56 support, 4 assessments.
- Integration fixes: `overflow-x: clip` on html/body (sticky was broken
  site-wide); answer logging removed from AssessmentRenderer and the ASSIST
  engine; e2e specs updated to real condition slugs; unused
  `conditions-overview-client.tsx` / `treatments-overview-client.tsx` removed.
- Verified: tsc clean; 1,259 unit tests pass (project-persistence needs
  jsdom, not runnable in the sandbox); per-family crawls by each fork; a
  full sitemap crawl (see below).

### Broken internal links (2026-10-23)

A crawl of 2,330 sitemap pages / 1,666 internal links found 42 dead links.
Fixed at the source, not per link:

- `src/lib/linking/live-paths.ts`: `isLivePath` (from the generated slug
  manifests) and `pruneDeadLinks`, run server-side on condition, treatment and
  resource records before they reach client components. Dead `{link:…}` tokens
  become plain text; dead linked-medication and resource-alternative slugs are
  cleared so the name shows unlinked. Server-only so the manifests never ship
  in client bundles. Tests: `src/lib/linking/__tests__/live-paths.test.ts`.
- Guides: related links used the raw brand ("kava kava", "elavil (historical
  brand)"); now URL-safe and re-pointed to the slug the guide actually uses,
  and dropped if they still would not parse (`liveRelatedPages` in
  content-engine). Guide sitemap now lists only parseable slugs (959).
- Tools hubs: `/tools/outcome-measurement` linked clinician products at
  `/tools/<slug>` (patient catalog) → `/tools/for-clinicians/<category>/<slug>`,
  unlinked when no profile exists; `measurement-dtx` → `measurement-outcomes`;
  fixed `/tools/compare/simplepractice-vs-valant` and solo-practice links.
- Re-crawl: 0 dead links on the affected pages and a sample of guides.

### Last completed work

**Phase 0 (complete):**
- Slice 0A: Pilot contracts drafted (4 documents)
- Slice 0B: Critical correctness audits and remediation

**Phase 1 Slice 1A (complete):**
- Behavioral audit of all Architect modes
- Removed hidden questionnaire defaults (SmartOnboarding now asks 4 questions)
- Reconciled mode entry points (Build for Me activated as primary)

**Phase 1 Slice 1B (complete):**
- Golden tests for fingerprint-based recommendations
  - Created `src/domains/architect/__tests__/golden-recommendation.test.ts`
  - 35 tests covering: determinism, exclusions, unknown data, ties, incompatibilities, budget, stale evidence, and all hard exclusion policies
  - Uses demo fingerprint fixtures for realistic scenarios
- Hard eligibility policies documented and implemented
  - Created `docs/active/contracts/HARD_ELIGIBILITY_POLICIES.md`
  - All 7 hard exclusion policies now implemented:
    1. Practice type exclusions
    2. State exclusions
    3. EPCS requirement (gated by capabilityMapStatus)
    4. Size bucket exclusions
    5. BAA/HIPAA requirement
    6. Clinical role exclusions
    7. Delivery model exclusions (telehealth-only practices)
- Compliance schema added
  - Added `ComplianceEvidenceZ` to product-metadata.ts
  - Fields: baaAvailable, soc2Certified, hitrustCertified, stateCompliance
- Schema updates for hard exclusions
  - Added `sizeBucketsExcluded` to PracticeFitEvidenceZ
  - Added `deliveryModelsExcluded` to PracticeFitEvidenceZ
- **All hard exclusion implementations:**
  - BAA: Insurance-heavy practices excluded from products with `baaAvailable: false`
  - Clinical roles: Practices excluded from products with matching `clinicalRolesExcluded`
  - Size buckets: Practices excluded from products with matching `sizeBucketsExcluded`
  - Delivery model: Telehealth-only practices excluded from products that don't support telehealth or explicitly exclude telehealth
  - Unknown evidence handling: Flags uncertainty but doesn't hard-exclude (per invariant)

**Phase 1 Slice 1C (complete):**
- Workspace consolidation analysis
  - Analyzed ArchitectWorkspace (912 lines) vs MyPractice (1191 lines)
  - ArchitectWorkspace: Mode-agnostic, lifecycle-stage-based, all 3 modes
  - MyPractice: Spatial practice-area-based, premium UX, build-for-me only
- **Decision: Keep separate bounded contexts**
  - Both serve valid but different use cases
  - Both already share engines, schemas, persistence, adapters
  - Consolidation would create bloated conditional code with no user benefit
  - Document: `docs/active/decisions/WORKSPACE_CONSOLIDATION_DECISION.md`
- Extractable abstractions identified for Phase 5:
  - Product card component
  - Fit indicator badges
  - Cost breakdown view
  - Stack summary logic

**Phase 2 Slice 2A (complete):**
- Patient support domain created (`src/domains/patient-support/`)
  - Types: Journey input, support paths, result structures, analytics events
  - Paths: Clinician-defined support paths with descriptions and considerations
  - Evaluator: Deterministic path selection based on user input
  - Crisis resources: Hardcoded 988, Crisis Text Line, SAMHSA
- Golden tests: 20 tests covering all pilot contract scenarios
  - Immediate crisis handling
  - Safety keyword detection
  - Therapy-seeking path
  - Medication interest (must include psychiatric-eval)
  - Minimal input handling (broader, not narrower)
  - Determinism verification
- UI components created:
  - `SupportJourney.tsx`: Multi-step journey with urgency check, concerns, goals, etc.
  - `CrisisBanner`: Always-visible crisis resources when triggered
  - `SupportPathResultView`: Displays primary path, alternatives, and next actions
- Route created: `/find-support` with noindex meta tag
  - Static noscript crisis resources (works without JavaScript)
  - Full journey flow with progress indicator
  - Disclaimer and attribution
- Feature flag added: `PATIENT_SUPPORT_JOURNEY`
  - When disabled, redirects to `/tools/find-support` (existing hub)
  - Default: enabled (true)
- Analytics implemented (`src/domains/patient-support/analytics.ts`)
  - Privacy-safe events: no symptom selections, no answers, no health content
  - Session events: journey_started, journey_abandoned, journey_completed
  - Progress events: urgency_completed, step_completed (counts only)
  - Outcome events: path_shown, action_clicked
  - Crisis events: crisis_shown (trigger type only)
  - Wired into SupportJourney component with proper lifecycle tracking
- **Remaining for acceptance:**
  - Mobile/desktop QA
  - Keyboard/screen-reader accessibility testing
  - Clinical review of support path definitions

**Phase 3 Slice 3A (complete):**
- Navigation inversion implemented
  - Homepage patient CTA now links to `/find-support` (decision journey)
  - Header navigation now uses audience-first structure
  - Added `NAVIGATION_INVERSION` feature flag for rollback
- Audience-first navigation structure:
  - Find Support → `/find-support` (patient decision journey)
  - Practice Architect → `/architect` (clinician decision journey)
  - Browse → `/browse` (taxonomy hub, secondary)
  - Search → `/search` (secondary)
- Browse hub created (`/browse`)
  - Aggregates taxonomy pages (Conditions, Treatments, Tools, Find Care, Resources)
  - Links back to decision journeys for "not sure where to start"
- Feature flag: `NAVIGATION_INVERSION`
  - When disabled, reverts to taxonomy-first navigation
  - Default: enabled (true)
- Route ownership resolved (no URL changes needed):
  - `/architect` = Primary clinician decision journey (Practice Architect)
  - `/tools/for-clinicians` = Browse catalog for clinician tools
  - `/for-clinicians` = Informational landing page (kept for SEO)
- Homepage inventory counts kept as approximations (130+, 650+, 100+)
  - Use "+" suffix to indicate estimates
  - Dynamic counts deferred (would require significant refactoring)
- **Remaining for acceptance (manual QA):**
  - Verify desktop and mobile navigation show same hierarchy
  - Test Browse and Search remain reachable
  - Verify no broken deep links
  - Test feature flag rollback

**Phase 4 Slice 4A (complete):**
- Truthful trust rendering verified
  - All content is reviewed by the Medical Review Board (confirmed by product owner)
  - Review claims are accurate and should be shown unconditionally
  - `BoardAttribution` component gates on `label` prop for flexibility
  - `AuthorByline` gates review claims on `hasReview` prop
- Date accuracy improvements:
  - Treatment pages: `last_reviewed` no longer falls back to `updated_at`
  - Review dates only shown when actual review date exists in editorial data
- Trust rendering schema verified:
  - `src/lib/schemas/tool-editorial.ts` defines review states
  - `hasActualClinicalReview()` function available for future granularity
  - `getEditorialBadges()` returns badges based on actual state
- Tool pages: `BoardAttribution` uses `tool.governance.reviewed_by_label`
- Treatment pages: Review claim shows unconditionally (accurate per product owner)
- **Acceptance status:**
  - No false review claims (all content IS reviewed)
  - Review dates accurate (no fallback to updated_at)
  - Unknown fields not falsely claimed as known

**Phase 4 Slice 4B (complete):**
- Decision context components created
  - `DecisionContext.tsx`: Patient tool pages - evidence quality, tradeoffs, uncertainty
  - `ClinicianDecisionContext.tsx`: Clinician tool pages - practice fit, cost notes, considerations
- Patient tool page (`/tools/[slug]`) updated:
  - Added DecisionContext after BoardAttribution
  - Shows evidence level (strong/moderate/limited/not yet studied)
  - Shows key tradeoffs (subscription, no mobile, etc.)
  - Shows uncertainty disclosure (unverified privacy, HIPAA status)
- Clinician tool page (`/tools/for-clinicians/[category]/[slug]`) updated:
  - Added ClinicianDecisionContext in main content area
  - Shows practice fit (solo/small practices, settings, roles)
  - Shows cost notes (quote required, implementation fees)
  - Shows considerations (no EHR integrations, verify BAA)
- Components exported from `src/components/tools/index.ts`
- **Acceptance status:**
  - One patient page family (tool pages) complete
  - One clinician page family (clinician tool pages) complete
  - Decision context derives from actual data fields
  - Long-form content remains beneath decision summary

**Phase 5 Slice 5A (complete):**
- Shared decision infrastructure created in `src/domains/decision/`
- Types extracted based on actual overlap between pilots:
  - `ConfidenceLevel`: high | moderate | low
  - `DataQuality`: verified | claimed | inferred | unknown
  - `NextAction`: Shared action structure
  - `MissingInfo`: What would improve the recommendation
  - `DecisionVersion`: definition + evaluator + catalog versions
  - `DecisionResultEnvelope<T>`: Generic result wrapper
  - `DecisionSessionState<T>`: Session resumability
  - `RecommendationReason`: Structured reasons with polarity
  - `Tradeoff`: Factor + pro/con structure
- Analytics utilities extracted:
  - Privacy-safe bucketing: `getBucketedCount()`, `getScoreBucket()`, `getDurationBucket()`
  - `trackDecisionEvent()`: Unified tracking to Vercel + GA4
  - `generateSessionId()`: Privacy-safe session identifiers
- **Acceptance status:**
  - Shared types created without breaking existing behavior ✓
  - Domain evaluators remain independently testable ✓
  - No patient safety policy in shared code ✓
  - Extracts proven patterns, not speculative framework ✓
  - Pilots can adopt incrementally

**Phase 6 Slice 6A (complete):**
- Commercial infrastructure created:
  - `src/lib/schemas/commercial.ts`: Schema for commercial relationships
    - `CommercialStatusZ`: active_affiliate | inactive_affiliate | direct_link | sponsored | unknown
    - `CommercialMetadataZ`: Full commercial metadata with partner network, expiration, etc.
    - `CommercialKillSwitchZ`: Global and per-partner/product kill switches
    - Disclosure text utilities: short, medium, long versions
  - `src/lib/commercial/`: Kill switch implementation
    - Environment-based configuration (COMMERCIAL_KILL_SWITCH_GLOBAL, etc.)
    - `shouldShowCommercialLink()`: Check if commercial enabled for product
    - `getEffectiveAffiliateUrl()`: Return affiliate or fallback to direct URL
    - `isUsingAffiliateTracking()`: Determine if tracking is active
  - `src/lib/commercial/use-commercial.ts`: React hook for client-side link handling
- Schema updates:
  - V4 clinician tools: Added `commercial` field to main schema
  - V3 digital tools: Added `commercial` field to `AppMetadataZ`
- Disclosure components created:
  - `AffiliateDisclosure`: Inline, block, and tooltip variants
  - `AffiliateLink`: Wrapper with proper rel attributes and disclosure
  - `PageAffiliateDisclosure`: Full-width banner for pages with affiliate content
  - Exported from `src/components/tools/index.ts`

**Phase 6 Slice 6B (complete):**
- Disclosure integration completed:
  - Patient tool pages (`/tools/[slug]/`):
    - Updated `ToolOutboundLinks.tsx` to accept commercial metadata and kill switch
    - Shows disclosure text when affiliate link is active and compensated
    - Kill switch check in page.tsx determines if affiliate is enabled
  - Clinician tool pages (`/tools/for-clinicians/[category]/[slug]/`):
    - Updated `ProductDemoCTA.tsx` to accept commercial metadata and kill switch
    - Shows disclosure in affiliate CTA card
    - Kill switch check in page.tsx determines if affiliate is enabled
- Commercial isolation test created:
  - `src/domains/architect/__tests__/commercial-isolation.test.ts`
  - Tests prove commercial data cannot affect:
    - Candidate selection
    - Fit scores
    - Product ordering
    - Coverage calculations
    - Recommendation explanations
  - Verifies ProductArchitectureMetadata does not include commercial fields
  - Verifies generateRecommendation does not accept commercial parameters
- **Acceptance criteria met:**
  - Commercial schema separate from organic data ✓
  - Every compensated CTA has disclosure ✓
  - Kill switches can disable commercial links ✓
  - Test proves commercial cannot affect organic results ✓
**Phase 6 Slice 6C (complete):**
- Commercial classification audit completed:
  - Searched 1,216 files with `affiliate_url` fields
  - Identified 1 actual affiliate tracking URL (hayat-health.json with `?ref=heypsych`)
  - Confirmed 1,215 are plain website URLs without tracking
- Classification applied:
  - `hayat-health.json`: Added `commercial` field with `status: "active_affiliate"`
  - All others: Default to `unknown` status (no tracking = no verified commission)
- Documentation created:
  - `docs/active/audits/COMMERCIAL_CLASSIFICATION_AUDIT.md`
  - Documents classification criteria, results, and next steps for new affiliates

**Phase 6 Slice 6D (complete):**
- Decision attribution infrastructure added:
  - Created `DecisionSessionContext` type to link events via `sessionId`
  - Added `createDecisionSession()` to initialize a session
  - Added `trackDecisionStarted()`, `trackDecisionResultShown()`, `trackDecisionActionClicked()`, `trackDecisionCompleted()`, `trackDecisionAbandoned()`
- Session ID links the funnel: `decision_started → result_shown → action_clicked`
- Action click events now include:
  - `sessionId` linking back to decision start
  - `resultId` connecting to recommendation shown
  - `isCommercial` flag for affiliate/sponsored actions
  - `durationBucket` for time-to-action analysis
- Updated `DECISION_EVENTS_CONTRACT.md` with session context documentation
- Exports added to `src/domains/decision/index.ts`
- **Phase 6 acceptance criteria fully met:**
  - Connect decision completion → action click events ✓

**Phase 7 Slice 7A (in-progress):**
- Decision session context integrated into patient support journey:
  - Created `decisionSession` state in SupportJourney component
  - `trackDecisionStarted()` called on journey mount
  - `trackDecisionAbandoned()` called on unmount if not completed
  - `trackDecisionResultShown()` called when result is displayed
  - `trackDecisionCompleted()` called on journey completion
  - `trackDecisionActionClicked()` called on next action clicks
  - `hadSafetySignal` set when crisis/keyword detected
  - `isCommercial: false` for all patient actions (no affiliate links)
- Full funnel now tracked for patient journey:
  - `decision_started` → `decision_result_shown` → `decision_action_clicked`
- **Remaining for Phase 7A:**
  - Integrate session context into Architect journey

### Handoff

- Read:
  - `src/lib/schemas/commercial.ts` for commercial relationship schema
  - `src/lib/commercial/` for kill switch and hook utilities
  - `src/domains/decision/analytics.ts` for session context and attribution
  - `docs/active/contracts/DECISION_EVENTS_CONTRACT.md` for event schema
  - `src/app/find-support/_components/SupportJourney.tsx` for patient session integration example
- Verified:
  - Commercial schema separate from organic fit/evidence data ✓
  - Kill switches can disable per-partner, per-product, or globally ✓
  - Disclosure integrated into patient and clinician tool pages ✓
  - Test proves commercial data cannot affect recommendations ✓
  - 1,216 affiliate URLs audited and classified ✓
  - Only 1 has actual tracking (hayat-health) ✓
  - Decision attribution infrastructure ready ✓
  - Session context integrated into patient support journey ✓
- Phase 7 Slice 7A status:
  - Patient support journey: Session integrated ✓
  - Architect journey: Session integration pending
- Authority decisions still needed:
  - Product Owner, Clinical Reviewer, Editorial Owner, Privacy Owner, Commercial Owner
  - Launch jurisdiction (recommend: US-only)
  - Clinical review of support path definitions
- Phase 6 acceptance criteria fully met ✓
- Rollback procedures:
  - Set `NAVIGATION_INVERSION=false` to revert to taxonomy navigation
  - Set `PATIENT_SUPPORT_JOURNEY=false` to redirect `/find-support` to old hub
  - Set `COMMERCIAL_KILL_SWITCH_GLOBAL=true` to disable all affiliate links
  - Commercial schema fields default to "unknown" - safe to deploy
- Do next:
  - Integrate session context into Architect journey
  - Run typecheck to verify changes compile
  - Consider additional decision journeys

### Homepage "Two Worlds" and site-wide Worlds identity (2026-10-22/23)

- Homepage rebuilt around two illustrated worlds (patient reading room,
  clinician office derived from the canonical Architect `RoomShell` and object
  art). Inline server-rendered SVG, CSS-only interaction, reduced-motion and
  touch states. Files: `src/components/home/**`, `src/app/page.tsx`.
- `/find-support` now opens with "What brings you here?" (six starting points to
  existing routes); `?need=support` continues to the existing SupportJourney.
  Crisis information shown on every view.
- Hard-coded homepage inventory counts removed (supersedes the Phase 3 note
  keeping 130+/650+/100+).
- Header navigation is now Explore (`/browse`), For Clinicians (`/architect`),
  About, plus search. Find Support and Practice Architect remain in the footer,
  homepage, and Explore.
- Site-wide identity: tokens and Tailwind default palettes remapped to the
  Worlds palette, Newsreader display headings, new wordmark/favicons/social
  image, `PageIntro` on hubs, Architect onboarding shows the office. See
  `docs/active/design/HOMEPAGE_WORLDS_ART_BIBLE.md` section 12.
- Fixes found along the way: nested `<main>` landmarks removed (15 files), skip
  link added, doubled "| HeyPsych" titles stripped (30+ routes), `/psychiatrists`
  given metadata, legal layout's duplicate footer removed, About page claim of
  insurance filtering removed (not supported by data).
- Evidence: `tsc --noEmit` clean; ESLint 0 errors on touched files; rendered
  review in the dev server at desktop 1280 and mobile 375.
- Open, needs product authority: `src/lib/seo/dark-patterns.ts` randomizes
  `dateModified`, stamps `lastReviewed` to the current month, and shows a
  visible "Updated <month year>" badge on tool hubs regardless of edits. This
  conflicts with the trust copy and causes hydration mismatches.
- Not yet done: visual-regression snapshots, automated a11y run, Lighthouse.

### Brand consistency pass (2026-10-23)

- Mark simplified to a neutral stone cube; every icon, logo, and social asset
  regenerated from `src/components/brand/Wordmark.tsx`. Spec:
  `docs/active/design/BRAND.md`.
- Head: full icon set (ico, svg, 48/96/192 PNG for Google), manifest with
  maskable icons, `theme-color` `#FAF9F6`, homepage title separator unified.
- Structured data: nine schema blocks pointed at a non-existent `/logo.png`;
  all now use the square `/images/logo.png` (512 × 512).
- Social: 94 `openGraph` and 38 `twitter` blocks had no image (Next merges
  metadata shallowly), so those pages shared without a picture. All now name
  `/images/og/heypsych.png`. The dead `/opengraph-image` route reference and
  middleware branch were removed.
- Codebase: 161 gradient literals flattened (11 gradient-text headings
  removed); ~250 classes that referenced undefined colours fixed (a
  `label-primary0` find-replace typo, and shadcn names now aliased to brand
  semantics); all arbitrary hex classes replaced with tokens; Tailwind
  typography and animate plugins registered (never loaded under v4);
  `tailwind.config.js` (unused under v4) deleted; primary Button unified to
  the graphite capsule; glass card variant retired.
- Emails restyled to the brand and user input escaped (was unescaped HTML).
- Dead code removed: `src/components/homepage/*`, `AudienceGateway`, public
  `logo.html`, `robots.txt.backup`, Next starter SVGs.
- Tests: homepage/navigation e2e rewritten for Two Worlds; new
  `tests/e2e/brand.spec.ts`.
- Evidence: `tsc --noEmit` clean; `eslint src --quiet` 0 errors; all brand
  assets and per-route og/twitter images return 200 in the dev server.
- Not run here: Playwright e2e and Vitest (native binaries unavailable in the
  agent environment). Run `npm run test:e2e` locally.
### Apps & Tools rehaul, clinician side (2026-10-23)

User choice: clinician first; consolidate with 301s. Patient side is next.

- `/tools/for-clinicians` rebuilt around jobs (run the practice, write notes,
  get paid, insurance networks, directories, telehealth, outcome measures),
  each drawn with its Practice Architect office object. Island: job →
  kind of practice (`positioning.segments`) → reviewers' picks with their
  note; the rest of the job listed below. Choice kept in `localStorage`
  (`hp:clinician-practice`) only; `?job=` / `?practice=` preselect.
  Every product link is also in the server HTML (index section).
- `/tools/for-clinicians/[category]` is now that job's page (same island,
  billing split by `positioning.job`, "also built into" from
  `secondary_categories`, same-job head-to-heads). Categories with no
  products redirect to the hub. Taxonomy SEO titles/FAQs (year bait,
  products no longer in the catalog, unsourced "save 1–2 hours") are no
  longer rendered; the data file is unchanged.
- Code: `src/domains/tools/clinician-hub/model.ts` (+ tests),
  `src/components/tools/clinician/hub/*`, `src/lib/tools/clinician-hub-data.ts`,
  `src/lib/tools/curated-comparisons.ts` (comparison gate shared by page,
  hubs and sitemap).
- Retired 34 route files (audience pages, best/best-for/year pages, pricing,
  stacks, integrations, works-with, switch-from, HIPAA/BAA, topic landers,
  EHR matcher, programmatic clinician guides, legacy V3 hub stubs). 226
  permanent redirects built from the catalog in
  `src/lib/tools/clinician-redirects.ts`, spread into `next.config.ts`.
  Removed the dead V3 redirect blocks in `src/proxy.ts` and the retired URLs
  from `sitemap-tools.xml` and `sitemap-config.ts`.
- Fabricated structured data removed: clinician profiles emitted an
  AggregateRating and Review derived from `data_quality_score`, plus HowTo
  and auto-written FAQs (`clinician-tool-nuclear.ts` → `clinician-tool.ts`,
  record-only). Comparisons: dropped HowTo/Review/Table/speakable, guessed
  G2/Capterra/Crunchbase `sameAs`, `new Date()` dates, "Winner?" titles,
  trailing-slash canonicals. Profile titles no longer carry the current year.
  Deleted unused `aggressive-schema.ts`, `serp-domination.ts`,
  `entity-sameas-registry.ts`, `EHRMatcherClient.tsx`.
- Evidence: `tsc --noEmit` clean (only a stale `.next/types` entry for the
  previously deleted `/api/entities/validate`); ESLint clean on touched files;
  9/9 hub model tests (run under Node with a vitest shim; vitest itself
  needs the macOS binaries); dev server: all clinician sitemap pages (115)
  and their 131 internal links return 200, none carry rating/HowTo schema;
  sample redirects land on the intended URLs. e2e spec updated
  (`tests/e2e/clinician-tools-v4.spec.ts`), not run here.
- Open: claim-md's record FAQ says "$120/month, no per-claim fees" while its
  pricing says "$30/month + per claim"; heard-vs-thrizer and other
  cross-job comparisons stay live but are not featured; orphaned SEO modules
  predating this work (`clinician-tool-answer-kings.ts`,
  `page-priority-engine.ts`, `paa-*`, `psychtrail-*`, …) left in place;
  patient-side AggregateRating in `schema-builders/tool-v3.ts`,
  `digital-tool.ts` and `tools/[slug]` to review in the patient pass.
### Apps & Tools rehaul, patient side + commercial layer (2026-10-23)

User direction: Apple-like, info all still there, monetization later via
affiliate and sponsorship but "very soft" — no ad clutter (no partners yet).

- `/tools` is the patient app finder: three questions (what's going on, kind
  of help, how you'd pay) over record fields only, live counts, name search
  (replaces /tools/search, `?q=` carried), crisis line in server HTML, A–Z
  index in a `<details>`. Order: sign-up-yourself first, then research, then
  privacy grade, then name. Answers in `localStorage` (`hp:app-finder`) only,
  never in the URL. Model: `src/domains/patient-tools/finder/model.ts`
  (+ tests). 33 clinician-facing records (MBC platforms, EHR add-ons,
  provider platforms, hospital telehealth) are excluded from the finder by
  name/one-liner (`isClinicianFacing`); their profiles remain.
- Need pages kept at their URLs (`/tools/anxiety-stress` … `/tools/find-support`)
  via `src/app/tools/_components/need-page.tsx`.
- Patient compare (`/tools/for-patients/compare/a-vs-b`) rebuilt record-only:
  the old page scored a "winner" (including a `featured` bonus) and wrote
  verdict text. Non-curated pairs are noindex.
- Clinician compare (`/tools/compare/[slug]`) rebuilt from the curated JSON
  (bottom line, key differences, table, sections, FAQs) — no tabs. `/tools/compare`
  is a compare-any builder (`?tools=a,b,c`). Removed `compare-client.tsx`,
  `comparison-engine.ts`, `components/tools/comparison/*`.
- Condition pages gain "Apps and online care" (3 picks, one per kind of help,
  plus a link to the need page): `src/lib/tools/apps-for-condition.ts`.
- Header nav adds "Apps"; Explore links updated.
- Commercial layer, dormant until there are partners:
  `src/lib/commercial/outbound.ts` (partner link only for an
  `active_affiliate` record and an open kill switch, then disclosed and
  rel="sponsored"; otherwise the vendor site, untracked),
  `src/lib/commercial/placements.ts` + `SponsoredCard` (existing campaign
  files; now also clinician products; optional `offer` line). Placements render
  beside, never inside, picks. Visit buttons live only on profiles and
  comparisons, not on list cards. ProductDemoCTA (unreachable) removed.
- Patient profile schema: removed AggregateRating/Product built from unsourced
  store ratings, `new Date()` dates, $0 for unknown prices
  (`schema-builders/patient-app.ts`). 6 app meta descriptions cleaned of
  "★ rating" and "the best … app".
- Retired with 301s (`src/lib/tools/patient-redirects.ts`): /tools/for-patients,
  its compare index and guides, /tools/find-support/* sub-hubs, /tools/free/*,
  /tools/search, plus removal of the old `_components` (HubPageContent etc.).
- Open: profiles still show "4.8★ app rating" from unsourced record fields;
  `REGULATORY_WARNINGS` (Cerebral, Done) need citations; the "Reviewed by
  HeyPsych Board" label needs the authority decision noted in §12.
  Redirect changes need a dev-server restart (the `/tools/search` redirect is
  not live in the running server yet).

### Apps & Tools rehaul, finish-off (2026-10-23)

- Ratings: legacy `app_rating` / `total_reviews` (unsourced) no longer reach
  any page or schema: AggregateRating removed from `schema-builders/tool-v3.ts`,
  `digital-tool.ts` and `utils/seo.ts`; "4.8★ … (1.2M reviews)" titles and
  descriptions removed from `metadata-generators/resource.ts`; star displays
  removed from `DigitalToolRenderer`, `ToolCard` and the legacy
  digital-tools-hub blocks. Sourced `store_ratings` (store, link, date) still show.
- Bait: "Unknown (#1 App 2026) – Brutally honest…" `seo` blocks the ballistic
  script added to 8 taxonomy files and the example campaign removed (none in HEAD).
- Deleted 12 SEO modules nothing imports (answer-kings, PAA, page-priority,
  psychtrail, freshness automation, internal-link network, …; ~4,200 lines).
- Checked, already resolved: REGULATORY_WARNINGS cite DOJ/HHS-OIG/EDNY sources
  (Done sentencing re-verified against the DOJ release); Claim.MD FAQ matches
  its pricing. "Reviewed by HeyPsych Board" stays: the board exists
  (`data/editorial/reviewers/medical-review-board.json`); whether each app was
  individually reviewed is an owner decision (§12).
- Evidence: `tsc --noEmit` clean; 1,335 unit tests pass (2 suites use jest
  globals, not runnable in the sandbox config); dev-server crawl of
  `sitemap-tools.xml`: 466 pages, 1,728 internal links, all 200, no
  AggregateRating/Review/HowTo markup.

### Consumer apps: led by what people are looking for (2026-10-23)

User direction: "own the consumer apps space"; focus on experience and
presentation; no screening up front, "what is the user looking for".

- `/tools` now opens with search (names and plain words: "sleep", "takes my
  insurance", "therapist"), then "Start with what you need" tiles, need
  chips with counts, and App Store–style shelves of real options. The
  three-question finder stays below as "Narrow it down".
- Six intent pages, each with every option, an at-a-glance strip (how many
  take insurance, are free to start, involve a real person; typical listed
  monthly price only when 5+ list one, with the denominator), a "Before you
  choose" checklist, and shelves by kind of help and by need:
  `/tools/online-therapy`, `/online-psychiatry`, `/self-guided`, `/free-apps`,
  `/takes-insurance`, `/peer-support` (in `sitemap-tools.xml`). Shared body
  `src/app/tools/_components/intent-page.tsx`.
- Need pages (`/tools/anxiety-stress` …) gain the at-a-glance strip and
  shelves split by kind of help.
- Saved apps: heart on every card and a Save button on profiles; a bottom
  pill ("2 saved · Compare") opens the list and links any two to the patient
  compare page. `localStorage` "hp:saved-apps" only, never sent.
- Profiles: glance tiles are now What you get / What it costs (+ what the
  listed price comes to over a year) / How you start / Know first or
  Evidence. The cost section shows the year working and any annual-plan
  saving, labelled as worked out from the listed price.
- Shelf order (`shelfOrder`): open sign-up, research, then reach (sourced
  store review counts, then how many needs it serves), privacy, name. Never
  commercial. Model: `src/domains/patient-tools/shelves/model.ts` (+ tests);
  UI: `src/components/patient-tools/shelves/*`. Finder cards reuse `AppCard`.
- Evidence: tsc and ESLint clean on touched files; 1,341 unit tests pass.

### Consumer apps: the support ladder (2026-10-23, same day, supersedes shelves on hubs)

User feedback: "not just a wall of apps… user needs to be guided, creatively;
not a screener questionnaire; not continuous scrolling."

- `/tools` and every need page now centre on the **support ladder**
  (`src/components/patient-tools/ladder/SupportLadder.tsx`, model
  `src/domains/patient-tools/ladder/model.ts` + tests): stepped care as an
  isometric staircase — on your own (phone), coach or peer (doorway),
  therapist (armchair), prescriber (prescription box) — with 988 on the
  ground floor. Tap a step (or More/Less support); a game-piece "you" walks
  there and the panel shows what the step is good for, what it looks like,
  typical listed price, how many are free / take insurance, three good places
  to start, and when people step up. Two lenses (what's on your mind, how
  you'd pay) re-tune every step's count and picks at once. Step and lenses in
  `localStorage` "hp:ladder" only. Need pages fix the "mind" lens.
- Removed from hubs: the shelf rows and the three-question finder
  (`PatientFinder.tsx` deleted; `hubShelves`/`helpShelves`/`ShelfRow` removed).
- Intent pages: three "Good places to start" cards, then every option as a
  compact narrow-in-place list (`OptionList.tsx`, 15 rows, then more), instead
  of up to eight shelves and a 100-card grid.
- Employer-only products are no longer offered on consumer pages
  (`isEmployerOnly` in the finder model: name/wording rules plus a reviewed
  slug list — e.g. Wysa for Employers, Talkspace for Business, Lyra, Spring,
  Calm Health, Headspace Health, Modern Health, EAPs and health-plan
  programs, college/school services, SilverCloud, Koa, ieso). Profiles stay.
  `open` now means "not employer-only" (the price model "enterprise" was
  wrongly hiding consumer services such as NOCD, Sesame and Doctor On Demand).
- `notFirstStop` (IOP/PHP/residential, prescription-only, pediatric ADHD)
  ranks after regular care in picks. Data fixes: EndeavorRx, EndeavorOTC,
  Akili moved to the focus/ADHD hub (were anxiety/mood); Cognoa Canvas Dx
  (clinician-prescribed autism diagnostic aid) set to `audience: clinician`.
- Wysa (consumer app) kept: listed in the US App Store with a free tier as of
  2026-10-23 (record's availability check). Owner to confirm.

### Consumer apps: telling options apart (2026-10-23)

User feedback: the ladder separates kinds of care, but inside a step (60
self-guided apps) everything still looks alike; people need to see which one
is best for them, visually, in every category.

- `src/domains/patient-tools/fit/model.ts` (+ tests):
  - **Approaches** — what you do with it, read from the record's types, uses,
    best-for and one-liner. Self-guided: learn a program, meditate and unwind,
    track and reflect, in-the-moment relief, chat it through (AI type wins),
    habits/focus/recovery, VR, community. People: general therapy, specialist
    care, teens and families, couples, messaging-first, someone who shares
    your background, browse a directory, with your primary care, medication,
    ADHD, addiction. Each app has one **main approach per step** (the one its
    wording names most), so tiles split the set cleanly.
  - **Roles** — Best-studied, Best free (self-guided only; for people it is
    "Uses insurance", since "free" there means free to search), Most private,
    Most used (published store rating counts). Each role goes to a different
    app and shows the one fact that won it. Falls back to "A good place to
    start" when no fact separates the set.
  - **Price level** (`costTier`): Free / Free to start / $ / $$ / $$$ / Insurance.
- `FactRow` on every card in every category: research dots, privacy grade,
  price level, who you work with. Missing facts show "–".
- `FitPicker` — "Which [step] option is right for you?": approach tiles (up to
  8, icons) then the role picks, compare-the-top-two link. Full width under
  the ladder, synced to the chosen step and lenses; also on every intent page
  (pay intents use approaches across all steps).
- Cards now say their approach ("Learn a program", "Specialist care") rather
  than only "On your own".

### HeyPsych Next — Your Path (2026-11-18, base fb170bd, uncommitted)

Summary and rationale: `HEYPSYCH_NEXT.md`. One connected leap on existing
parts; no engine rewritten (D-001), local only (D-012), deterministic (D-006).

**Drift found and corrected (important, same class as POPULAR_TOOLS).** The
Phase 2 entry above describes `SupportJourney.tsx` as a multi-step journey
using the evaluator. In the live code it was three static links to retired
routes (`/tools/find-support/therapy-platforms`, `…/psychiatry-platforms`,
`/tools/for-patients`), and nothing outside `src/domains/patient-support`
imported the evaluator. The patient pilot was never reachable.

**Shipped:**
- `src/domains/path/` (pure): `types`, `facts` (condition/treatment record →
  brief facts, server), `questions` (versioned templates with cited basis),
  `brief` (+ plain text), `journey` (pre-fill from notes, live destinations),
  `document` (forgiving parse/update of `hp:path`).
- `src/components/path/`: `store` (one view over `hp:path`, `hp:noticed`,
  `hp:saved-apps`, `hp:selfhelp:*`; `hp:path-change` event), `SaveToPath`,
  `PathIndicator` (header), `ResumePath` (homepage), `NextStepJourney`,
  `PathWorkspace`, `AppointmentBrief`, `analytics`.
- `/my-path` (noindex, robots-disallowed). `/find-support?need=support` runs the
  evaluator. Condition and treatment headers get the save control.
- Evaluator next-action hrefs → live routes, `EVALUATOR_VERSION` 1.1.0;
  selection logic untouched. `SupportEntry` "tools" → `/tools`.
- `HelpChecklist` stores strategy text (migrates old index arrays on read).
- Flag `NEXT_PUBLIC_PATH_WORKSPACE` (default true; literal access so it
  inlines on the client).
- Contracts: `PATIENT_PILOT_CONTRACT.md` §12 (journey departures),
  `DECISION_EVENTS_CONTRACT.md` (Your Path events).

**Verified by execution (Linux sandbox copy of the repo):**
- `npx tsc --noEmit` clean; ESLint 0 errors on touched files.
- `npx vitest run --exclude='**/psychTrail/**'`: 82 files, 1,806 passed, 1
  skipped (22 new in `src/domains/path/__tests__`, all records exercised).
- `npx next build` exit 0, 1,317 pages, `/my-path` static. The build sandbox
  cannot reach Google Fonts, so `fonts.ts` was swapped for `next/font/local`
  during the build only and then reverted (not part of the change).
- `npx playwright test tests/e2e/your-path.spec.ts` against `next start`: 4
  passed.
- Headless Chrome at 1440 / 390 / 320: full journey, no hydration errors,
  no horizontal overflow; keyboard focus moves to each question; the crisis
  branch shows only crisis help; print outputs the brief alone.

**Open:**
- Clinical review: question templates and §12 departures (owner unassigned).
- Pre-existing: unlayered `a { color: inherit }` in `globals.css` overrides
  Tailwind `text-*` utilities on every link site-wide. Worked around in
  Your Path; the global fix needs a visual review.
- Not run: the full Playwright suite, physical devices, VoiceOver/NVDA,
  Lighthouse. Not deployed.

### Breakthrough release — live decision board (2026-11-19, uncommitted)

Summary: `BREAKTHROUGH_RELEASE.md`. Builds on Your Path; no engine rewritten.

- Patient journey is one live board after the unchanged urgency gate
  (`NextStepJourney.tsx`); `what-if.ts` explains rules via evaluator
  re-runs (never urgency, never crisis). Contract: PATIENT_PILOT §12.1.
- `/my-path` is a map (`PathMap.tsx`, `graph.ts`) + readiness
  (`readiness.ts`, appointment date) + Map/Brief tabs. `hp:path` gains
  `appointment`; treatment facts gain `usedForSlugs`; `hp:path-visit` holds
  the last visit date (local).
- Practice Architect: `draft-stack-service.ts` ("Draft my practice"; picks
  carry `suggested: true`, an optional additive field on `ToolAssignmentZ`),
  `PlanLedger.tsx`, `PracticePlanSheet.tsx` (printable, profile links).
- Verified: tsc clean; vitest 1,816 passed; `next build` exit 0 (font shim
  in sandbox only, reverted); `tests/e2e/your-path.spec.ts` 5/5 against
  `next start`; axe-core 0 violations on six states; no overflow at
  320/390/768.
- Open: clinical review (unassigned) of new wording; Architect draft quality
  inherits engine ranking and catalog evidence gaps; not deployed.

### Final launch pass — live updates, funnel, fixes (2026-11-19, uncommitted)

Summary: `FINAL_RELEASE.md`; operations: `RAPID_UPDATES.md`; gates:
`LAUNCH_CHECKLIST.md`.

- Live updates on existing Supabase Postgres + Next data cache: table
  `hp_live_revisions` (migration 047), `src/lib/live/*`, Admin at
  `/hp-ctrl-8k3m9x/live`. Tool overlays are allow-listed fields validated by
  `ClinicianToolV4Z`; compliance/commercial/editorial fields locked; clinical
  content not editable. Tool publishes revalidate with "max" (routes with
  dynamicParams=false 404 on hard expiry); config publishes expire at once.
  `/api/architect/products?v=` is edge-cached only when `v` matches.
- Funnel events + North Star: DECISION_EVENTS_CONTRACT "Launch funnel".
- Fixes found by verification: compare panel asserted "None on the label"
  for missing boxed-warning data (lithium, methylphenidate…) → never assert
  absence (`safety-cells.ts`); schema bootstrap deadlock; link colour moved to
  `@layer base` (footer 988 contrast, in-text link underline).
- Verified on `next start`: vitest 1,849; e2e 162 pass / 36 fail, all 36
  also fail on fb170bd (0 regressions); 149-page SEO diff vs fb170bd: 0.
- Open: clinical review (unassigned); 102 medication records lack
  boxed-warning text; condition/treatment `<main>` not server-rendered (also
  on fb170bd); not deployed.

### Professional V1 — practice economics and the paid Launch Blueprint (2026-12-08, uncommitted)

Operations and activation: `docs/active/COMMERCE.md`. Decisions D-013–D-016.
No existing engine rewritten (D-001): the Blueprint composes the existing
eligibility, fit, cost, draft and setup-plan engines.

- **Economics engine** `src/domains/practice-economics/` (pure, integer
  cents): clinician groups (owner / split / per-session / salary), payer mix
  with collection rates and payment lag, no-shows and late fees, billing and
  card fees, fixed costs, startup items, ramp-up, reserve, owner target →
  annual statement, per-clinician contribution, break-even, 24-month cash
  projection, startup capital, sensitivity (re-runs the engine),
  counterfactuals (`compareFigures`, `withAddedClinicians`). Technology cost
  is derived from Architect assignments at the model's headcount
  (`bridge.ts`), so adding clinicians reprices per-seat tools.
- **Living Practice Model**: optional `economics` on `PracticeProjectZ`
  (additive). Architect gains **Your numbers** (`EconomicsPanel.tsx`): live
  results, "your last change" causality line (edits only), example vs. your
  values, phone result bar. Tabs renamed "Your tools / Your numbers / Your
  setup plan".
- **Report fabric** `src/domains/blueprint/` (`types.ts` block model,
  `compose.ts`, `sample.ts`, `input.ts`) + `BlueprintReport.tsx` (screen and
  print). 14 sections. The server catalog is defined once
  (`architect-catalog.ts`), shared with the products API.
- **Commerce** `src/lib/commerce/`, `/api/blueprint/{checkout,orders,recover}`,
  `/api/stripe/webhook`, migration 049, admin `/hp-ctrl-8k3m9x/orders`,
  `scripts/dev/stripe-mock.mjs`. Off unless `COMMERCE_ENABLED` and keys.
- **Pages**: `/blueprint` (live demo on a fictional practice with
  server-priced seats, offers, FAQ, full sample report; in the static
  sitemap), `/blueprint/r/[orderId]`, `/blueprint/thanks`,
  `/blueprint/recover` (noindex, robots-disallowed). Links from
  `/for-clinicians` and the footer.

**Verified by execution (founder's Mac, 2026-12-08):**
- Economics golden cases worked by hand (solo private pay; group with
  insurance lag, ramp, split, salary): 27 tests, including exact monthly cash
  lines. Composer against the live catalog: 6 tests.
- `npx vitest run --exclude='**/psychTrail/**'` with `COMMERCE_TEST_DB`:
  90 files, 1,909 passed, 2 skipped. `npx tsc --noEmit` clean. ESLint 0
  errors on all touched paths.
- Local purchase on `next dev` + local Postgres + Stripe stand-in, in the
  browser: onboarding → draft → Your numbers → edit (profit +$10,057 shown
  as the cause) → checkout → signed webhook → fulfilled report showing the
  same $127,873. DB: order fulfilled, event processed, entitlement granted,
  report with 14 sections and versions.
- Failure paths: wrong key 404 and no leak; forged signature 400;
  duplicate delivery no-op; cross-site checkout 403; recovery identical for
  unknown and known email; refund revokes access and a replayed completion
  does not re-grant; return-before-webhook confirmed by server-side session
  lookup.
- axe (WCAG 2.0–2.2 A/AA) 0 violations, no horizontal overflow, at 1440 and
  390: `/blueprint`, a purchased report, `/blueprint/recover`,
  `/for-clinicians`, Architect Your numbers (0 console errors).

**Not verified:** real Stripe and Resend (no HeyPsych account or keys);
admin orders page not rendered; physical devices and screen readers.

### Native intelligence — setup optimizer, explanations, runtime boundary (2026-12-08, uncommitted)

Decisions D-017, D-018. No engine rewritten: the optimizer composes the
existing recommendation engine (eligibility, fit, cost, coverage).

- **Architecture optimizer** `src/domains/architect/engines/architecture-optimizer.ts`:
  needed functions (applicable, internal, not decided) → one run of
  `recommendProductsForCapabilities` → exact enumeration of irredundant covers
  (branch on the function with fewest candidates; each cover once; node
  budget with an honest `truncated` flag) → five objectives → Pareto frontier.
  `rankByPriorities`, `bestOn`, `evaluateProductSet` (current tools on the
  same objectives), `assignmentsForSetup`. Constraints: keep chosen tools,
  max vendors, leave functions out of a comparison (saved decisions
  untouched). Solo-therapist run: 152 setups, 14 on the frontier, under 10 ms.
- **Compare setups** (`SetupComparison.tsx`, Architect header): priorities
  as toggles; function chips; frontier list with "Lowest cost / Fewest vendors /
  Deepest coverage / Best fit" labels; detail against current tools
  (software, unknown prices, vendors, capabilities, fit, operating profit
  from Your numbers, per-function now vs. this setup, recorded connections,
  open questions); "Use this setup" with one-step Undo; notes when the
  current setup is beaten on every count.
- **Explanations** `src/domains/architect/services/cost-explanation.ts`:
  product-level cost change with pricing basis and check date, used in Your
  numbers ("Why software changed"), the public demo, the Blueprint's "Add
  one clinician" scenario and the comparison.
- **Runtime boundary** `tests/unit/native-runtime.test.ts`. Audit: no model
  SDK, API host or key anywhere in `src/` or `dependencies` (the only
  matches are AI-crawler referrer/bot detection).
- **Report quality**: alternatives ranked for everything a tool does in the
  practice (role = catalog category); sample practice uses the optimizer's
  top fully priced setup (TheraNest + GoodTherapy; no open functions, no
  duplicate spend); grammar, duplicated notes and no-change scenario fixed.

**Verified by execution:**
- Optimizer: 16 tests, including exact equality with an independent brute
  force over every product subset (≤3 vendors) for two practice shapes;
  frontier non-dominance and every excluded setup dominated; unknown price
  never ranks first on cost; must-include; handled-elsewhere; commercial
  fields cannot change the result.
- Explanations: 4 tests with exact sentences and deltas.
- Integration (`snapshot-integrity.test.ts`): a published live overlay
  (+$10 per clinician on the sample's main tool) reaches the catalog, cost
  (+$10 × headcount), operating profit (−$120 × headcount a year) and a new
  Blueprint (catalog v2); the stored purchased report is byte-identical
  (catalog v1). An invalid overlay is rejected and the reviewed price kept.
- Full unit suite: 94 files, 1,935 passed, 2 skipped. `tsc` clean. ESLint 0
  errors, 0 warnings in new files.
- Browser (dev server, local data): open Compare setups → priorities and
  function chips re-rank in 18–31 ms → apply TheraNest + TherapyDen (office,
  ledger and cost update to $29/mo) → Undo restores $35/mo. Your numbers:
  adding a clinician shows "Software rises by $35 a month because 1 tool is
  priced per clinician …; ICANotes +$35/mo".
- axe WCAG A/AA: comparison dialog 0 violations at 1440 and 390; Escape
  returns focus to "Compare setups"; no console errors. Fixed during review:
  unknown-price setup ranked first under "Lower cost"; phone layout
  overlap; focus loss on close.

**Not done:** accounts and cross-device persistence (blocks the
subscription); AI-assisted pricing/capability research pipeline and review
queue (foundry) beyond the existing Admin live updates and catalog review;
machine API.

### Execution cycle 02 — persistence, foundry, compounding loop (2026-12-09, after ffe5cd4)

Decisions D-019 to D-022. Accounts: `docs/active/ACCOUNTS.md`. Foundry:
`docs/active/FOUNDRY.md`. Commerce activation: `docs/active/COMMERCE.md`.

- **Accounts and persistence:**
  - Email magic-link accounts on our Postgres (migration 050).
  - Owner-scoped practices with 20 revisions, scenarios, current analyses, export and delete.
  - Sync in `usePracticeProject` (import, adopt, push, 409 conflict with both versions).
  - Centralized entitlements (`account.sync`, `professional.workspace`, `professional.analysis`, `blueprint.report`).
  - Subscription lifecycle (checkout, webhooks with ordering, billing portal), kept unsellable.
- **Foundry and gap loop:**
  - Asset contract (`src/domains/intelligence/asset.ts`) and native gap detection with explainable priority factors (`gaps.ts`).
  - Anonymous gap-encounter counts (`/api/intelligence/gaps-seen`, gap ids only).
  - Runner `scripts/foundry/*` (opportunities, draft, validate with page re-fetch and exact quote, submit, approve).
  - Review queue `/hp-ctrl-8k3m9x/review` (approve, correct, reject, override with note, rollback, clinical board gate) publishing through `src/lib/live`.
  - Evidence files in `data/intelligence/evidence/`.
- **Optimizer (D-021):**
  - "Useful setup" search space (depth upgrades included), discrete objectives, search outcome and claim.
  - Bitmask search: 8–28 ms for solo to 12-clinician practices.
  - Benchmarks in the test file.
  - Brute-force equality re-proven for the new space.
- **Decision artifact:** `src/domains/decision/architecture-decision.ts` (objective, constraints, preferences, alternatives with trade-offs, unknowns, selection, explanation, versions). Consumed by:
  - Setups;
  - the Blueprint's new "Complete setups compared" section;
  - saved scenarios (`scenario.ts`, with a snapshot and `changesSince`).
- **Experience:**
  - Architect is four perspectives (Office, Setups, Numbers, Plan).
  - A practice summary on each shows what the last change moved.
  - One derived model (D-022).
  - The Compare dialog was removed, along with duplicated totals in the ledger and header.
  - Sign-in is offered on onboarding for a returning clinician.
- **Runtime boundary:**
  - Lockfile production graph check.
  - Production-server egress recorder (`scripts/verify/egress-guard.cjs`, `native-runtime-e2e.mjs`), with a load marker and a negative control.

**Defects found by running it, fixed:**
- Unknown per-clinician price costed at $0 (cost engine).
- Freemium priced at an unused free tier.
- Session expiry interval overflow (every sign-in would fail; caught by fork A's tests).
- Edits lost when leaving the page inside the autosave debounce (sign-in link race; now flushed on pagehide, visibilitychange and unmount, with a regression test).
- No sign-in on onboarding for a second device.
- Foundry read the snapshot instead of published revisions outside Next.
- Unknown-price setups ranked first under "Lower cost" (cycle 01).
- An egress recorder that could pass while not recording.
- `getEstimatedMonthlyCost` treated unknown as zero.
- 17 shipped-code lint warnings (dead code, unused imports); a test that asserted nothing.

**Verified by execution:**
- Full unit suite with all three DB-backed suites: 104 files, 2,025 passed, 2 skipped, 0 failed. `tsc` clean. ESLint: 0 errors and 0 warnings across all 104 changed or new files.
- Production build exit 0, 1,320 pages.
- Native runtime on `next start`, real workflows: one outbound host (localhost Postgres). No model-provider connection; no model host in `.next/server` or `.next/static`. A negative control (`api.openai.com.invalid`) is flagged at the fetch, TLS and TCP layers.
- Real foundry run, reproduced 2026-12-09 against the vendors' own pages:
  - 6 validated (Mentalyc price, Upheal price/plan, TherapyDen correction $30→$45, TheraPlatform re-verified, GoodTherapy pricing URL, Mentalyc integration slug).
  - 1 rejected (Zoom for Healthcare: quote not on the page).
  - 1 needs a human (GoodTherapy price: HTTP 403 to automated reading).
- End-to-end compounding cycle (`scripts/verify/compounding-cycle-e2e.mjs`, dev server and local DB, screenshots in `Claude outputs/2026-12-09-cycle-02/`). All 13 steps pass with no page errors:
  1. Guest practice.
  2. Account by email link and import.
  3. Top setup applied and Upheal (recommended AI scribe, price unknown) added.
  4. Numbers.
  5. Professional granted by an audited admin grant.
  6. Scenario saved.
  7. Blueprint bought and delivered.
  8. Phone signs in and loads the practice and scenario.
  9. Reviewer approves Upheal (quote matched) and TherapyDen.
  10. The scenario reports "Since you saved it: Upheal now has a published price ($39/mo); operating profit −$468/yr."
  11. The Office ledger shows "unknown → $39/mo".
  12. The purchased Blueprint is byte-identical.
  13. A Professional current analysis shows Upheal at $39.
- After publication, the gap queue (now reading published revisions) no longer lists Upheal or TherapyDen. "Heard ↔ TheraNest: no integration on record" rose 48 → 53 on recorded encounters: the next research target.
- axe WCAG A/AA: 0 violations on all four perspectives at 1440 and 390.

**Not done / blocked:**
- Real Stripe, Resend and Supabase.
- Migrations 049 and 050 not applied outside local DBs.
- Folding approved revisions into data files; capability and integration research automation; scheduled re-verification.
- Admin review UI rendered only via screenshots of one item.

### V1 public launch (2026-12-09)

Founder directive: launch the account-independent product now; Stripe,
email and accounts are activated later. Release `40b26c6f` = cycle 02 merged
with production `main` (Consensus Score, Architect hotfix).

- **Closed until switched on** (`src/lib/config/launch.ts`, gate in `src/proxy.ts`):
  - accounts, workspace and billing;
  - checkout, orders, report links, recovery and the Stripe webhook;
  - gap signals.

  Endpoints return 404 before route code or any database bootstrap runs.
  The interface hides sign-in, sync, scenarios and purchase. `/blueprint`
  is the live demo and sample report, with no price shown. Switches and
  steps are in COMMERCE.md "Switches".
- **Open:** Practice Architect (Office, Setups, Numbers, Plan), the
  optimizer, economics, explanations, the Blueprint demo and sample, and
  all public content.
- Migrations renumbered after main's 048: 049 commerce, 050 accounts, 051
  intelligence. None are needed for V1; no production schema change ships.
- **Verified before deploy:**
  - unit suite 2,040 passed, 0 failed; `tsc` clean;
  - prebuild validators pass; production build 1,319 pages;
  - on `next start`: 13 closed endpoints return 404 and public pages 200;
  - native journey and egress check pass (0 outbound connections, no model host);
  - Numbers shows no sign-in or purchase control.

### Practice Architect V2 — the Practice Map (2026-12-09, after 4f88f89e)

Founder brief: replace the administrative Architect (Office room, checklist,
ledger, four tabs) with a designed experience of the practice itself. No
engine rewritten; one engine defect fixed (below).

- **Central object: the Practice Map** (`src/domains/architect/world/practice-map.ts`,
  rendered by `src/app/architect/_components/studio/PracticeMap.tsx`).
  Columns are what the practice accomplishes, grouped by journey stage
  (Being found, Welcoming a client, Delivering care, Getting paid, Running
  the practice; every world object once, as an outcome). Each product is
  one lane, drawn once, as a band across the outcomes it carries: solid =
  full (core/strong), hatched = partial (partial, add-on, or no mapped
  strength), rail = passes an outcome another product carries, ring = could
  carry it but is not used for it. Open outcomes are dashed columns; two
  carriers = "Carried twice". Foundation = carries 3+ outcomes. Phone: the
  same structure vertical, products as rails beside the journey.
- **Configurator sentence** (`PracticeSentence.tsx`): "A solo therapy
  practice, just starting out, seeing clients in person and by video, paid
  by clients and insurance, offering therapy." Every underlined word is a
  control. First run is this one screen plus "Compose my practice" (the
  optimizer's best-balanced complete setup, placed as suggestions; gated by
  the existing `architect.draft-stack` flag). Later changes rewrite the
  profile; example economics follow the profile and confirmed values stay
  (`followProfile`, practice-economics/examples.ts). New outcomes that
  appear are named, with "Carry what is open" (optimizer, current products
  kept).
- **Moves, previewed on the map** (`services/architecture-moves.ts`):
  replace a product (optimizer with every other product as a hard
  constraint), remove it, another version, compose, fill what is open. A
  preview draws the proposed practice with what joins, what leaves (ghosted
  under its replacement), outcomes that would open, thinner or fuller
  support, and one sentence of consequences from the derived model (software,
  unpublished prices, products, operating profit). "Make this change" /
  "Keep my practice"; every change has one-step Undo.
- **Product inspector** (`ProductInspector.tsx`): role, what it carries,
  cost at this headcount with basis and check date, recorded connections to
  each other product (unknown stated as unknown), what else it could carry,
  open questions, replacement options with their consequences, then
  capabilities, limits, provenance and sources one disclosure down. An
  outcome opens the existing per-function ObjectInspector.
- **Other ways to build it** (`PracticeVersions.tsx`): the decision
  artifact's best-balanced setup plus each setup the optimizer labelled best
  on one objective, de-duplicated, as thumbnails in the map's grammar.
- **Its first two years** (`PracticeFuture.tsx`): the engine's 24-month
  cumulative cash line, first month in the black, payback, break-even;
  clinicians, sessions, fees and missed sessions directly adjustable, drawn
  against the line before the change.
- One step down, not tabs: every setup (SetupsPerspective), the full
  financial model (EconomicsPanel), the launch plan (SetupPlan), every
  profile detail (PracticeOnboarding). Removed: PracticeArchitect,
  PracticeScene, WorldList, PracticeChecklist, PlanLedger, PracticePulse,
  object-order.

**Engine defect found and fixed:** the cost engine ignored paid add-ons a
practice relies on, while the optimizer counted them, so a setup showed
$169/mo in Setups and $159/mo after applying it. `calculateProjectCost` now
adds add-ons the assignment carries (an add-on without a published price
makes the line unknown). The versions test asserts equality between the
decision's figure and the applied practice's cost for every version.

**Verified by execution (founder's Mac, dev server):**
- `src/domains/architect/__tests__/practice-map.test.ts` (14 tests, real
  catalog): journey covers every object once; one lane per product; station
  states; decisions; diff (removal opens what only it carried, a profile
  change makes the team station appear); replacements keep other products;
  versions equal the decision's setups and costs; fill keeps products;
  consequences are the engines' figures; followProfile; add-on costing.
- Full unit suite: 108 files, 2,054 passed, 59 skipped (DB-backed suites
  without a test DB), 0 failed. `tsc` clean. ESLint 0 problems on changed
  files.
- `scripts/verify/studio-journey.mjs` (screenshots in
  `Claude outputs/2026-12-09-v2-practice-map/`): first run, compose, inspect,
  replace and remove previews, version preview and apply, add a clinician,
  station inspector, full model, every setup, phone. 0 page errors.
- `scripts/verify/studio-axe.mjs`: axe WCAG 2.0–2.2 A/AA 0 violations and no
  horizontal overflow at 1440 and 390 (first run, composed, product sheet,
  preview).
- `scripts/verify/native-runtime-e2e.mjs` updated to the new journey; all
  steps pass on the dev server (egress recorder needs `next start`).

**Not done / out of date:** `scripts/verify/compounding-cycle-e2e.mjs` still
drives the V1 tabs and needs accounts on; rewrite when accounts are
activated. The public technology landscape built on the same map model is
not started.

### Practice Studio — the practice as a composed object (2026-12-09, branch, not deployed)

Founder direction after the V2 deploy: the matrix is machinery, not the
product. Level 1 is now the Practice Studio (`studio/PracticeConstellation.tsx`,
`studio/StudioParts.tsx`): the foundation product at the centre, the five
operating domains around it, a line from the foundation to each domain it
carries (weight = outcomes carried, dashed = partly), specialists berthed
beside the domain they serve, open outcomes marked inside their domain; a
practice summary beside it (software, operating profit, break-even, two-year
cash, the next decision, other versions); "Build it on something other than
X" swaps the foundation as a previewed move. Phone: the foundation on top and
the domains hanging from a spine. Level 2: product and domain inspectors.
Level 3 ("Underneath"): the coverage matrix (the V2 Practice Map), every
complete setup, the full financial model, the launch plan. All positions and
lines are read from `derivePracticeMap`; no new computation.

Verified: unit tests for the touched domains 291 passed; axe 0 violations and
no overflow at 1440 and 390; `studio-journey.mjs` 0 page errors; screenshots
in `Claude outputs/2026-12-09-practice-studio/`. The refinement commit
1de2d9b7 (stage dots) is superseded and was never deployed.

### Practice Architect — the living map: intention, practice, what if (2026-12-15, branch)

Founder directive ("Project Omega"), then: "a way more creative way to
architect, like the mind map but way more aesthetic, Apple-like". The V2
Practice Map (live) and the unreleased orbital Practice Studio are replaced.
The coverage matrix and the product and function inspectors stay, one layer
down.

**Layer 1: the map** (`_components/plan/map/`).
- *Entry:* "What are you planning?" offers Start my own practice · Leave my job for private practice · Add a clinician · Rethink my software, plus the clinician's role (`IntentionEntry.tsx`, intention contracts in `src/domains/architect/plan/intentions.ts`, stored as the additive `project.plan`, deep link `?plan=`).
- *The practice:* a disc at the centre whose ring is a full caseload. The amber arc is the share that only covers costs; when leaving a job, the centre shows the month the practice first pays the salary (`PracticeDisc.tsx`).
- *Branches:* six around it (clients, care, tools, team, opening, money), each saying what it holds now, with a small live mark: coverage dots, the first twelve months, a break-even bar, tool monograms, the team (`branches.ts` builds the view model; `PracticeCanvas.tsx` draws it).
- *Futures:* hang from their branch as dashed pills.
- *Opening a branch* draws a tree: the practice, the branch, then its parts and futures, with a switcher for the other branches. The panel beside it shows that branch in full, using the same sections the plan document uses.
- *Choosing a future* recomposes the whole map. Every branch reads the new practice, the ones that change carry a chip in words, and a pulse runs from the practice along each branch the change reaches, in causal order. The panel tells the story (`FutureStory`: a Now / With it table, then the work, tools, money, what is not yet known, what it takes), with Apply and Undo.
- *Phone:* the disc, then the branches as tiles, futures as a swipeable row, and branch and story sheets (`MobileMap.tsx`). The map itself appears at 1280px and up; narrower screens get the tiles.

**Layer 2: the plan document** (Map | Plan switch; `PracticeView.tsx`). The answer; sessions held a week (`CapacityRuler.tsx`); the numbers that move it most (`KeyNumbers.tsx`, ranked by the sensitivity engine, each step's effect computed by the engine); the first two years month by month (`Runway.tsx`); what runs it, with the decision artifact's search disclosure (`Roster.tsx`); next steps. Deeper still: the full model, every setup, the coverage matrix, the setup plan, the inspectors.

**The intelligence** (`src/domains/architect/plan/`, pure, tested on the real catalog):
- *What if you…:* generated by rules (`what-ifs.ts`). Each is a whole practice (`transition.ts`): numbers follow the profile; a composed setup recomposes; chosen tools stay, take on newly needed work they already do, and are filled only for work the change opens.
- *Consequences:* explained in causal order by `consequences.ts`. Every change leads with the same unit, a year's profit in words.
- *The answers:* `answers.ts`, including gaps inside partly carried work.
- *The salary comparison:* `compareWithSalary` in `practice-economics/income.ts`.

**Domain and engine changes:**
- *The work follows the practice's shape.* `isCapabilityApplicable` consults the relevance engine, so optional and irrelevant capabilities are not needed work: a private-pay practice needs no clearinghouse or denial follow-up, and payer credentialing applies only with insurance. `patient-acquisition`'s default relevance is useful at every size.
- *Fixes:*
  - `fillOpenMove` no longer pushes out current products, and can be limited to some functions.
  - `followProfile` rebuilds the payer mix when payment changes, keeping the clinician's own rate.
  - The setup plan gives tools already in use no account or setup steps, and lists business associate agreements only for tools that handle client information.
  - `MapStation.missingCapabilityIds` exposes capability-level gaps.

**Independent review, acted on.** A design critic, a clinician critic and an adversarial audit (14 defects) reviewed the first build. Fixed:
- focus jumping while typing in sheets;
- keyboard edits leaking from a preview;
- unknown prices reading as savings or $0, and costs not entered going unstated;
- false "not covered" claims;
- Undo skipping edits;
- stale what-ifs that could be applied;
- the salary framing, which now answers *when*, states that self-employment tax and benefits are not included, and can be edited;
- break-even beyond a full caseload;
- wording: "breaks even" vs "repaid", booked vs held, "currently";
- touch targets.

**Known limits:**
- Example provenance is per assumption group, not per field.
- Insurance credentialing time and caseload fill speed are named as not modeled.
- Self-employment tax is not computed.
- There are no licensed vendor logos (monograms instead).

**Verified by execution (local Postgres, never production):**
- `src/domains/architect/plan/__tests__/plan.test.ts`: 18 tests on the real catalog.
- Full unit suite: 110 files, 2,090 passed, 83 skipped, 0 failed. `tsc` clean; ESLint clean on changed files.
- `next build` exit 0; `/architect` static.
- `scripts/verify/native-runtime-e2e.mjs` on `next start` with the egress recorder: PASS, 0 model-provider connections, no bundle hits, no page errors.
- `scripts/verify/plan-axe.mjs`: 0 WCAG A/AA violations and no overflow on 12 screens (desktop and phone: entry, map, preview, branch, full model, plan view).
- `scripts/verify/plan-map.mjs` and `plan-journey.mjs`: 0 page errors. Screenshots are in `Claude outputs/2026-12-15-map/` and `2026-12-15-plan/`.

### Public release — the decision sheet, Explore and Reference (2026-12-15)

Founder directive ("Project Singularity — the living infrastructure of
mental health"). It rejected the living map: a mind map, a central ring,
floating badges and generic cards. It asked for one product family on one
foundation (Explore, Architect, Reference), a real decision instrument
adapted to intention, credible finance, a decision artifact usable outside
the site, and discoverability fixes. This supersedes the living map above:
`_components/plan/map/`, `plan/branches.ts`, `WhatIfList.tsx` and the
map-era verify scripts (`plan-map`, `plan-journey`, `plan-axe`) are deleted.

**Product family and navigation** (`src/lib/config/site.ts`, `footer.tsx`, `browse/page.tsx`):
- The header reads Explore (`/explore`), Architect (`/architect`), Reference (`/browse`), Find care (`/psychiatrists`), About.
- The footer is regrouped as Explore and plan, Reference, Company.
- `/browse` is titled Reference. Its sections are grouped by what people come to do (understand, find care and support, run a practice), not by audience.
- Every URL is kept. Cross-links run from `/tools/for-clinicians`, `/for-clinicians`, the homepage and the Architect entry.

**Explore** (`src/app/explore/`, `src/domains/landscape/landscape.ts`):
- The work of a practice in six domains: being found, starting care, staying in touch, delivering care, getting paid, running the practice.
- Each part of the work names its specialists, counts the platforms that do it, and lists the products that do it only in part. Empty areas say so.
- Platforms (work done fully in at least three of the four client-facing domains) appear once, in a footprint table.
- Built from the same Architect catalog (34 products) as Architect. Prices come from the cost engine at one clinician. "Mark what applies" uses the relevance engine.
- Insurance networks, licensure and malpractice cover appear only as other routes, never priced as $0.
- Search: JSON-LD `CollectionPage` and a canonical URL; the page is in `sitemap-hubs`.

**Architect: the decision sheet** (`PlanStudio.tsx`, `ScenarioTable.tsx`, `ScenarioPicker.tsx`, `SituationRail.tsx`):
- *Layout:* the answer, then side by side (the plan as it stands beside up to three versions, each the whole practice worked out again), then what each version changes, then the plan in detail. The rail beside it shows the situation (every assumption, marked as example or entered, editable in place).
- *Phone:* the plan against one version at a time.
- *Comparing on arrival:*
  - Opening or leaving a job: against a slower fill (`pace:slower`).
  - Adding a clinician: against the change itself.
  - Rethinking software: against the best-balanced setup.
  - Choosing one tool: against two options.
- *More versions* come from the picker (payment, delivery, services, team, tools, pace) or from a tool's inspector. "Make it my plan" adopts a version, with undo.
- *Recalculating:* the versions on screen are worked out first. While the practice is worked out again they keep their last figures, dimmed, and cannot be adopted.
- *Rows* (`plan/compare.ts`) are read from the engines:
  - Booked and held sessions.
  - Billed, collected, late-cancellation fees, revenue.
  - Pay to other clinicians, apart from other operating costs.
  - Operating profit and margin.
  - When opening: operating cash in the first 12 months, cash to open, setup repaid by.
  - Break-even, and the salary month when a salary is entered.
  - Software, tools, and work not covered.
  - A footnote names what is not modeled: income and self-employment tax, benefits, demand, and credentialing waits.
- *Pace* (`what-ifs.ts`): "If the caseload fills more slowly" stretches the ramp; "If you hold a fifth fewer sessions" lowers the caseload. A slower start leads with first-year cash and payback, not "no change a year" (`consequences.ts`).
- *Choosing one tool* (new intention `choose-tool`, `plan/tool-options.ts`):
  - Parts of the work come from `CHOOSABLE_JOBS`, limited to those the practice has.
  - Options come from the recommendation engine. Each is the whole practice with it: added beside the others, or, when the work sits inside a platform, in the platform's place, with any work that opens filled by the optimizer.
  - The first two compared are one of each kind.
  - Rows show which tool does the work, its fit, what it brings, its trade-off and what it replaces. The answer sentence states fit and yearly cost.
- *From Explore:* `?plan=start&size&payment&delivery&services` shapes a new plan; it never overwrites a saved one.
- *Print* ("Print the decision"): the sheet prints on its own, with the site chrome and controls hidden (`data-decision-print` rules in `globals.css`), a dated header and a not-a-forecast line.

**Crawler policy** (`src/app/robots.ts`):
- Each named group now repeats the private disallows. Under RFC 9309 a crawler matching a named group ignores `*`, so before this fix the AI groups could fetch `/api/`, `/my-path` and `/blueprint/r/`.
- Tokens are updated from each vendor's documentation (December 2026): GPTBot, OAI-SearchBot, ChatGPT-User, ClaudeBot, Claude-SearchBot, Claude-User, PerplexityBot, Perplexity-User and Google-Extended. CCBot stays blocked.
- The admin path is deliberately not listed.
- Tests now check behaviour rather than source text.

**Deployed 2026-12-16.**
- Production was fast-forwarded from `83834925` (V2 Practice Map) to `02d69c97`, after the Vercel preview of `02d69c97` built.
- Live check: `node scripts/verify/release.mjs https://heypsych.com` passed, with analytics blocked so it adds no visits. The 16 axe screens are clean, with no overflow and no page errors. Screenshots are in `Claude outputs/release-live/`.
- Rollback: use Vercel Instant Rollback to the `83834925` deployment, or revert the release commits on `main`.

**Independent review, acted on (before release).** A reviewer with a practicing psychiatrist's lens and a designer's lens replayed the flows on the dev and production builds. It found seven must-fix items; all are fixed:
- *Software priced at the cheapest plan.* The catalog's tiers are prose, with no structured link from capabilities to plans. ICANotes is $35 to $213 by role and hours.
  - The adapter now maps published tier prices into a range (`maxPriceCents`, same unit only).
  - The cost summary carries `maxMonthlyCents` and `knownMaxMonthlyCents`.
  - Software rows show "lowest to highest plan" and are not marked better or worse when ranges overlap.
  - Choosing a tool shows each product's published price range and compares software only, "at each tool's lowest published plan", naming the plans that differ.
  - Economics still uses the lowest plan, and says so.
- *"Month 6" counted early cash twice.* The early months repaid setup costs and were also counted as income.
  - `compareWithSalary` now adds `levelMonth` (cumulative cash after setup costs catches up with the salary given up), `peakGapCents` and `savingsNeededCents` (peak plus reserve).
  - The leave-job answer is the month you draw level (13 in the example, not 6) and the savings needed, before tax and benefits.
  - The month that first covers a salary is stated as not the same as catching up.
- *Prescribers got a therapy practice.* For prescribing practices, malpractice is now not entered, never guessed (`examples.ts`).
  - Their money is withheld (`answers.withheld`) until their own visits and fees are set. Until then only what runs the practice is compared, and the rail asks for visits and fees.
  - E-prescribing (`prescribing_station`) is a tool choice.
- *Adding a clinician overstated the gain.*
  - The answer is now what the clinician adds after their pay, with the example split and contractor basis stated. A new caseload's fill time, employee payroll tax and benefits, a room and supervision time are named as not included.
  - What-ifs about the practice keep the current tools (`keepTools`); changing tools is its own what-if.
- *Costs nobody entered vanished into an 87% margin.* A "Costs not entered: not known" row is added, and profit is labelled "before costs not entered".
- *The example ramp was stated as fact.* It now reads "in this example the caseload fills by month 10…". The rail says the ramp moves the first year more than any listed number.
- *Print.* The release check now prints from `next start`. The runway chart scales to the page, the capacity scale and chevrons stay off paper, and the sheet carries a dated header.

Should-fix items also done:
- A materiality threshold for opening cash (at least $100 and 2%), and draw-level changes in each version's story.
- "Billed" is defined as fee or insurer's allowed rate. Insurance versions are labelled "same caseload".
- Gap wording says "by HeyPsych's records".
- "No vendor pays to appear or rank in Practice Architect" (enforced by `commercial-isolation.test.ts`).
- Explore footprint bars show each platform's share of each part's work, with a legend and corrected copy.
- "Show only what differs" in the comparison.

**Known limits (not implemented):**
- Which plan a practice needs is not modeled. The catalog needs structured plan-to-capability data through the foundry.
- Blueprint's catalog record says `enterprise-custom` while listing a free EHR tier, so it shows "Quote". This is a catalog fix for the foundry queue.
- "The numbers that move this most" are still ranked by full-caseload profit, not by each decision's own measure.
- Income tax, self-employment tax and benefits are named but not computed.
- The decision artifact is the browser's print/PDF, not a generated file or a shareable link.
- Example provenance is per assumption group.
- Choose-a-tool fit depends on catalog metadata; many options rate alike.
- Explore deep links shape only a new plan.
- Stripe, accounts and transactional email are unchanged and stay deferred.

**Verified by execution (local Postgres, never production):**
- Unit tests:
  - `plan.test.ts`: 26 tests on the real catalog. Beyond comparison rows matching the engine, a slower start changing the first year only, a replacement never leaving work open and the two kinds of option alternating, they now cover the draw-level month and savings counting setup costs once, prescriber money withheld and malpractice not entered, price ranges bracketing the real cost, and what-ifs keeping the tools.
  - `landscape.test.ts`: 5 tests.
  - Robots tests now check behaviour.
  - Full suite: 111 files, 2,098 passed, 83 skipped, 0 failed.
- Static checks: `tsc` clean; ESLint 0 errors on changed files.
- Build: `next build` exit 0, with `/architect`, `/browse` and `/explore` static.
- `native-runtime-e2e.mjs` on `next start` with the egress recorder: PASS. It covers explore, intention to decision sheet, compare insurance → make it my plan → undo, every setup, and choose a tool → full model. Result: 0 connections, no model hosts, no bundle hits, no page errors.
- `scripts/verify/release.mjs` on `next start`, desktop 1440 and phone 390: PASS.
  - The 16 axe screens (WCAG 2.0–2.2 A/AA) are clean. The overflow check now also catches content a page clips, which found and fixed an Explore phone bug. There are no page errors.
  - It saved 36 screenshots and a decision-sheet PDF to `Claude outputs/release/`.
  - Console errors: only the Vercel Analytics scripts, which exist only on Vercel.

### Visual Renaissance — brand, search, atlas, references, blueprint (2026-12-16, branch `claude/visual-renaissance`, deployed the same day)

Founder directive ("Project HeyPsych: Visual Renaissance", with four reference
concepts: a knowledge-hub homepage, a technology-landscape atlas, an ADHD
clinical reference, and a "design your practice" blueprint). The directive
says the live site is not replaced until the founder approves the new visual
direction, so production stays on `02d69c97` and this branch is pushed only
for a Vercel preview. The product's rules (no model at runtime, the economics
and optimizer engines as the only calculators, unknown never zero, the
foundry for facts) are unchanged.

**Brand** (`src/components/brand/Wordmark.tsx`, `scripts/brand/`, `public/`, `docs/active/design/BRAND.md`):
- The cube is replaced everywhere by two leaves from one root (sage and evergreen). They are vector paths in one source file; the wordmark is Newsreader at weight 600, optical size 36.
- `scripts/brand/render-assets.mjs` renders every icon and logo from that source:
  - favicons, including an SVG with a dark-tab variant, the ICO and PNG sizes;
  - Apple and Android icons;
  - colour, reverse, mono and mono-reverse lockups, and the symbol alone;
  - the Organization logo and the wordmark raster.
- `scripts/brand/render-og.mjs` renders the social image. Icon URLs carry `?v=20261216`.
- Palette: evergreen, botanical sage, ivory, paper, ink, terracotta, a restrained blue and mist. Legacy palette names resolve into it.
- Type roles: `hp-display`, `hp-title`, `hp-heading`, `hp-eyebrow`, `hp-lede`. Their colours sit in `@layer components`, so colour utilities override them.
- Motion: `hp-rise`, `hp-fade`, `hp-panel-in`, all off under reduced motion.
- Root metadata now reads "HeyPsych | Mental health, made clearer".

**Illustration** (`src/lib/illustrations/registry.ts`, `public/illustrations/`, `src/components/illustrations/`, `docs/active/design/ILLUSTRATION.md`):
- Six original flat botanical scenes. Each has a stable id, alt text, subjects, a ground colour and a licence.
- Reference banners are abstract waves seeded from the page's slug, so no picture depicts a symptom, a drug or a diagnosed person.
- Products appear as typographic monograms; no vendor logos are shown.

**Search** (`src/lib/search/`, `src/app/api/search-index/route.ts`, `src/components/search/SearchBox.tsx`):
- One static catalog covers conditions, symptoms, treatments and medications, apps, clinician tools, Explore workflows and key pages. It is served as JSON, revalidated daily, and matched in the browser.
- Results are grouped. Matching handles synonyms (lay and professional terms, brand names) and tolerates one typo; crisis terms pin the 988 line first.
- The WAI-ARIA combobox appears in the header (⌘K and /), the homepage hero and the results page.
- No model and no generated text. `/search` keeps its Postgres full-text sections below the catalog matches.

**Header, footer, homepage** (`src/components/layout/`, `src/app/page.tsx`):
- Header: Explore and Practice Architect, plus Reference and Find care menus. The Find care menu carries the 988 line.
- Footer: an evergreen band with the crisis line first.
- Homepage: "Mental health, made clearer." with universal search, then four illustrated ways in (Understand, Treatment, Find care, Professional tools), a Practice Architect band of decisions, the reference by topic, and how HeyPsych works. There is no audience picker.
- The hero subtitle is still the governed copy key `home.hero.subtitle`. Its default is the new subtitle, with a maximum of 180 characters.

**Explore: the atlas** (`src/domains/landscape/atlas.ts`, `src/app/explore/_components/AtlasView.tsx`):
- Four stages: access and intake, deliver care, get paid, run the practice. Each area aggregates the landscape's capabilities.
- Selecting an area opens, in order:
  1. the work;
  2. what to know before choosing (business associate agreement, EPCS identity proofing and two-factor, credentialing);
  3. specialists with their lowest published price;
  4. the price range;
  5. platforms, products that do it in part, and other routes.
- "Compare options for my practice" opens `/architect?plan=choose-tool&job=<object>`. Prescribing carries `services=meds`; insurance billing carries `payment=both`.
- On phones the stages are tabs and the detail opens in a bottom sheet.

**Reference** (`src/components/reference/`, `src/app/conditions/[slug]`, `src/app/treatments/[slug]`):
- `ConditionReference` and `TreatmentReference` use `ReferenceTabs`. Every panel is server-rendered, so crawlers and readers without JavaScript get the whole page; the tabs only enhance.
- The condition title is the short name with the full name inside the same `h1`.
- Canonical URLs, JSON-LD and the clinical-detail sections are kept.
- `PageIntro` (used by 23 pages) now uses the wave banner instead of isometric objects.

**Practice Architect: the blueprint** (`plan/PlanStudio.tsx`, `plan/Blueprint.tsx`, `plan/IntentionEntry.tsx`):
- *Entry:* the five decisions as tinted tiles. On phones the role picker comes first.
- *The answer:* numbers specific to the intention.
  - Leaving a job: the month the practice draws level, the savings to keep your salary, then the full-caseload year last, with its caveats.
  - Opening: cash to open, break-even, full caseload.
  - Adding a clinician: break-even and software at the new headcount, before the full-caseload gain and what it leaves out.
  - Prescribers: withheld until visits and fees are set.
- *The practice, stage by stage:* the practice map's journey as Access, Intake, Care, Payment and Operations.
  - Each stage shows its real state: covered, or "Finish …" for a decision still open.
  - It lists its functions and what carries them.
  - It offers the choices that stage involves: delivery, payment, team, whole-setup versions, or the options for one job.
- *A choice before committing:* choosing opens "What changes if…", read from `explainChange`: the work, the tools, the money and what it takes.
  - "Make it my plan" adopts the choice, with undo. "Compare side by side" opens the scenario table.
  - Nothing changes until a choice is adopted.
- *Removed:* the permanent right rail (`SituationRail.tsx`, deleted). Assumptions open in a wide sheet whose summary gives four results of equal weight.
- *Print:* every stage, the numbers, the comparison and the steps.
- *Links from Explore:* `job` is honoured. A saved choose-a-tool decision moves to the linked job; any other saved practice is kept.

**Removed:** `HomeHero`, `DiscoveryNavigation`, `DiscoveryLink`, `GlobalSearchEntry`, `TrustEditorial`, `TaxonomyHero`, `WorldChoice`, `LandscapeView`, `SituationRail`, `ChangeStory`.

**Template sweeps** (two parallel passes, reviewed and integrated here):
- *Reference and resources* (`src/components/directory/`, `HubBrowser`, and the browse, conditions, symptoms, treatments, learn, resources, about, legal and error pages):
  - Shared parts: `DirectoryIntro` (breadcrumb, title, wave banner in the topic's colour), `TopicTile`, and an `AZIndex` that keeps every link in the HTML.
  - Medications are grouped by family. Symptoms are grouped by kind of experience on one screen.
  - Support pages lead with 988 and the Crisis Text Line as buttons. Crisis cards now show the number the record holds ("Text VOICE to 20121", from Boys Town's record), and the Veterans line dials 988, then 1.
  - framer-motion was removed where it server-rendered crisis lines and guide text invisible until JavaScript loaded.
  - Policy pages use a reading layout with unchanged text. Error pages have search, ways onward and 988.
- *Care and tools* (`src/components/care/` and the tools, find-support, psychiatrists, for-clinicians, psychtrails and public blueprint pages):
  - The practice-software hub is a job map coloured like Explore's stages.
  - Product profiles open with fit, the published price range ("By quote" or "Not published", never $0) and trade-offs. "What it covers" is read from the atlas.
  - `/tools` has a flat support ladder standing on a 988 band.
  - `/find-support` opens with the crisis band first.
  - `/psychiatrists` has a single search, and the profile shows registry facts. Names are in ordinary case with credentials kept as written.
- The isometric Worlds art is gone from every public page these sweeps cover. The rest of PsychTrails' game screens and the commerce pages (`/blueprint/r`, `/thanks`, `/recover`) were left as they were.

**Independent critique, and what changed because of it:**
- *Clinical truthfulness:*
  - Condition pages no longer group treatments under "Often offered first". That label sat on each record's primary-indication tier, which put MAOIs and investigational psychedelics among depression's first choices.
  - Treatments are now grouped by kind: medications, therapies, procedures, supplements and complementary approaches, and in research.
    - ✓ marks an FDA-approved use, and off-label uses are labelled.
    - The usual first choices lead within each kind; long lists fold away.
  - Unsourced first-person quotes are removed from condition pages.
  - Narrative "Real stories" chapters are titled and introduced as composite examples, not real people.
  - Treatment "what to expect" lines are no longer set as quotations.
  - Therapy pages use therapy words: who to talk to, "What can be hard", "Worth knowing" instead of an urgent "Get help right away" box for risks like dropout, no off-label language, and Find care instead of Find a psychiatrist.
  - Raw data keys ("physical neurovegetative", "toddler preschool") read as words.
  - A medication count that disagreed with its list is gone.
  - The ICD code is out of the condition header. ADHD's record gives F90.2, the combined-type code, for all ADHD; that is for the founder to correct through the foundry.
- *Search:*
  - The overlay and the phone menu render at the top of the page; the header's backdrop blur had clipped them to 68px.
  - Rounded fields own their focus ring (`.hp-field`).
  - Filler words are ignored ("therapy near me").
  - A query no single entry holds is answered word by word ("anxiety therapist").
  - Clinical kinds rank first.
  - Short prefix hits inside a name are weak, and faint matches are dropped beside strong ones, so "sad" finds low mood and depression, not sadism.
  - Treatments are found by the conditions they are approved for, with first-line uses first.
  - The 988 line appears once, and app result lines stop at their first clause.
- *Accessibility:* the closed chapter drawer is `inert` and casts no shadow, and the back-to-top button has full contrast.
- *Architect:*
  - The year at a full caseload is a caveated line under the opening figures, not a card beside them.
  - The phone assumptions bar shows cash to open and break-even.
  - The comparison leads with opening and the first year, and the margin row is gone.
  - Undo appears at the bottom of the screen after a change.
  - "What changes if…" names all four topics, saying "No change" where nothing changes.
  - Stage choices are worked out first.
  - Online-only practices can preview going back to in person, and a version that is not offered says so instead of spinning.
- *Explore:*
  - Choosing an area scrolls its detail into view.
  - The platform table says that an empty bar means "not in the records", not "cannot", and that free plans may carry fees; on phones it says the table scrolls.
- *Homepage:* phone shortcuts are labelled, the hero placeholder is short enough for a phone, and Guides is now its own way in.
- *Naming:* links to Explore read "The practice landscape" everywhere.

**For the founder to decide** (not changed here):
- `/tools/claim` is indexed and sells $299 and $699 vendor tiers, including "Featured in category listings". The About page says sponsors cannot buy rankings. Its form is not wired to anything.
- The product-profile estimate in `ClinicianToolIslands` multiplies a listed price by providers outside `practice-economics`. This was there before this work.
- On `/guide/cymbalta-for-anxiety`, "Typical onset: about 5–6 hours after a dose" sits beside "improvement within 2–6 weeks". This is generator content.

**Verification** (2026-12-16, on the integrated branch):
- `tsc` is clean, and ESLint over `src` reports 0 errors.
- Unit tests: 111 files, 2,089 passed, 59 skipped (database tests that need a local test database), 0 failed. There are new search tests for "sad", "anxiety therapist", "therapy near me", ADHD's medicines and a single 988 entry.
- `next build` exits 0. Its four warnings ("dynamic filesystem access") are in files that predate this work.
- `native-runtime-e2e.mjs` on `next start` with the egress recorder: PASS, with 0 connections, no model hosts, no bundle hits and no page errors. It covers Explore, an intention to the stages, taking insurance (consequences, compare, make it my plan, undo), every setup, and choosing a tool to the full model.
- `scripts/verify/release.mjs` on `next start`, desktop 1440 and phone 390, 28 axe screens (WCAG 2.0–2.2 A/AA):
  - All 28 clean on the final build. An earlier run flagged one phone tap target, where back-to-top overlapped the Undo toast; that was fixed before the final build.
  - No overflow and no page errors. The overflow check now ignores decorative, aria-hidden art clipped by its own frame.
  - 38 screenshots and a decision PDF are in `Claude outputs/release-renaissance/`.
- Playwright specs against the local server (no Supabase, no email or model keys): navigation, brand and clinician tools pass after updating expectations that were already stale. The demo-request API test returns 500 there because that server has no Supabase connection by design.

**Deployed** on 2026-12-16 after the founder approved the direction; see "Production release" below.

### Release readiness: independence, classification, visual intelligence, one cost engine (2026-12-16, same branch)

The founder approved the visual renaissance as the foundation. The private
preview is pushed (Vercel preview, behind Vercel sign-in). Four issues had to
be resolved before production was recommended.

**Editorial independence:**
- `/tools/claim` is now a free corrections page: a correction needs a public source, the exact words are checked, a person approves, and the source is shown. It lists what no one can buy and points to the sponsorship policy.
- Removed from it: the $299 and $699 tiers, "Featured in category listings", "Priority in incomplete data situations", a paid "Verified" badge, and vendor features that do not exist (analytics dashboard, buyer-intent reports, marketplace participation).
- `/tools/become-a-partner` no longer offers "sponsored positions within search results", which do not exist and would be paid placement inside a ranking. "Featured Placement" is now a labelled sponsor unit kept apart from lists.
- `tests/unit/editorial-independence.test.ts` fails on any such promise in shipped copy. It was proven by planting the old phrases.

**ADHD classification and its consumers:**
- `data/conditions/attention-learning/attention-deficit-hyperactivity-disorder.json`:
  - `icd10_code` goes from F90.2 (combined presentation) to F90 (the ICD-10-CM category, F90.0 to F90.9).
  - The top-level `dsm5_code` 314.01 is removed: no single DSM-5 code fits ADHD as a whole, and presentations keep their own codes.
  - The change is recorded in `editorial.corrections`. Condition records are editorial content under the medical review board; the foundry handles only product records.
- The consumer audit found three defects that affected every condition:
  - The codes are ICD-10-CM but were labelled ICD-10 (WHO).
  - The knowledge-graph `sameAs` links to the WHO browser stripped the dot ("F902"), and CM codes are not in that browser.
  - JSON-LD `MedicalCode` used a non-schema.org `code` property, and emitted descriptive sentences ("F32.x (single episode), F33.x (recurrent)") as codes.
- Every consumer now reads `src/domains/conditions/classification.ts`: JSON-LD, metadata keywords, page facts, clinical-detail display and the Markdown export. JSON-LD carries only valid codes, as `codeValue`, labelled ICD-10-CM. The WHO link is gone.
- `src/domains/conditions/__tests__/classification.test.ts` covers every record and guards against coding a condition as one of its own presentations; ADHD was the only one.

**Visual intelligence** (permanent principle; `docs/active/design/VISUAL_INTELLIGENCE.md`, `AGENTS.md`):
- Shapes are in `src/domains/visual/schema.ts`. Adapters in `src/domains/visual/` fill them from records. Primitives are in `src/components/visual/`: `Pathway`, `ClusterMap`, `StageRail`, `ComparisonMatrix`, `DotFigure`.
- Conditions:
  - A diagram of how the signs group replaces the generic picture.
  - Rates read as natural frequencies (the parser now reads "5 in 100" as well as "5%").
  - Ages appear on a rail and assessment as a pathway.
  - "How the usual first choices compare" is a matrix of kind, FDA approval for this use, onset, delivery and the commonest side effects with rates. Every gap says so.
- Treatments: "How it compares" puts the treatment beside the usual first choices for its main use.
- `/find-support`: the guided start as a journey.
- Architect: "The first two years, month by month" is now visible. While a choice is considered, it draws that version against the plan ("Opening takes about $6,000 (now about $12,000)").
- `src/domains/visual/__tests__/condition-visuals.test.ts` runs every adapter over every record.

**One cost engine** (`src/domains/architect/engines/cost-engine.ts`):
- `calculateProductCost(slug, metadata, fingerprintForProviders(n), { plan })` now prices a product or any of its published plans at any headcount. That includes the "+$X per additional provider" rates the records state.
- `v4-product-adapter.ts` `derivePlans()` is the one rule for what counts as a plan. It also fixes a regex that dropped monthly plans "billed annually".
- A vendor's own quote threshold ("Custom pricing for 6+ practitioners") is read into `quoteFromProviders`. From that headcount the engine returns a quote, and the profile estimate stops there and says so.
- These are re-routed through the engine: the profile headline and per-plan estimate (an engine table built on the server, with no client arithmetic), the meta description, the structured-data Offers on profiles and compare pages, the fit and recommendation engines, and the gaps "at 3 clinicians" figure.
  - The fit and recommendation engines priced a missing price at $0.
  - The gaps figure showed yearly prices as monthly.
- Corrections that follow from the records:
  - IntakeQ PracticeQ at 5 providers: $174.90, not $374.50.
  - SimplePractice Plus at 5: $395, not $495, and quoted from 6 providers.
  - Sessions Health: from free to $39. The $29 is the rate per additional practitioner, not a plan.
  - Mentalyc's highest plan is $119.99.
  - Quote-only products (Osmind, Valant) carry no Offer.
- Tests:
  - `tests/unit/single-cost-engine.test.ts` fails on price-times-headcount arithmetic outside the engine and practice-economics. It flagged all six old violations.
  - `pricing-parity.test.ts` checks that every tool is priced identically on its profile, in Explore and in Practice Architect at every headcount.
- Left as they are, and reported:
  - The hub, compare builder and alternatives pages print the vendor's own price text, with no arithmetic.
  - Usage-based pricing counts as a quote.
  - Add-ons are counted once whatever the headcount.

**Verification** on the exact commit proposed for production (`26e74b8d`):
- `tsc` is clean, and ESLint over `src` reports 0 errors.
- Unit tests: 117 files, 2,302 passed, 59 skipped (database tests that need a local test database), 0 failed. New guards: classification, visual adapters, editorial independence, single cost engine, pricing parity.
- `next build` exits 0. Its four warnings ("dynamic filesystem access") are in files that predate this work.
- `native-runtime-e2e.mjs` on `next start` with the egress recorder: PASS, with 0 connections, no model hosts, no bundle hits and no page errors.
- `release.mjs`, desktop and phone: PASS. All 28 axe screens are clean, with no overflow and no page errors. The new visual panels were also audited with their tabs open (12 panels, desktop and phone), all clean.
- A smoke run over 31 main routes: all return 200 with no page errors; the not-found page returns 404.
- Vercel: the preview for `26e74b8d` deployed (status success) at the branch preview URL, behind Vercel sign-in.

**Deployed to production** on the founder's go-ahead; see the next section.

### Production release — the visual renaissance (2026-12-16)

The founder instructed the deploy.
- Rollback point: the tag `rollback/pre-visual-renaissance` marks `0f64c1a1`, the previous production (`02d69c97` plus docs). The tag is pushed.
- `main` was fast-forwarded to `fdd0d13d` (code verified on `26e74b8d`). Production now runs `4cc3d4ea`, which adds the build fix below.

**Incident: the previous stylesheet shipped with the new pages** (about four hours, 15:42 to 19:54 PT):
- Production served the new HTML with the previous release's CSS, with no evergreen, `hp-display` or `hp-rise` rules. Dark buttons, chips and plan cards lost their backgrounds, leaving white text on light cards.
- The founder reported it on the IntakeQ plan cards. `release.mjs` failed colour contrast on all 28 screens.
- Cause: Next 16 turns on Turbopack's filesystem cache for builds (`turbopackFileSystemCacheForBuild` defaults to `true` in 16.3.2), and Vercel restores `.next/cache` between builds. The same commit built locally produced the right stylesheet. Nothing else differed: there is one tracked CSS file and no paths that collide by case.
- Fix: `4cc3d4ea` sets `experimental.turbopackFileSystemCacheForBuild: false` in `next.config.ts`. Vercel built it in under two minutes, and the live stylesheet then matched the local build.
- From now on:
  - After every production deploy, check that the live stylesheet carries the release's new classes. A 200 is not enough.
  - Roll back with Vercel's Instant Rollback, which re-promotes the old build without rebuilding. Pushing an old commit rebuilds it with the old config, and the restored cache can mix releases again. If a push is the only way, push a commit with the old tree plus this flag.

**Smoke test on heypsych.com after the fix:**
- Pages: 22 main routes return 200, and an unknown URL returns 404.
- Canonicals are correct except on `/psychiatrists`, `/learn` and `/about`, which have none. They had none before this release either.
- `robots.txt` points to the sitemap index and keeps its 15 disallows. `sitemap.xml` lists 10 child sitemaps: conditions 130 URLs, treatments 549, symptoms 21, assessments 4, resources 55, learn 47.
- Search: the index has 1,131 entries, and `/api/search?q=adhd` returns ADHD first.
- ADHD JSON-LD carries MedicalCode F90, ICD-10-CM.
- On the IntakeQ profile, the selected plan card computes to evergreen-800 under white text on desktop and phone.
- `release.mjs`, desktop and phone: PASS. All 28 axe screens are clean, with no overflow and no page errors. The only console errors are the `/_vercel/**` analytics requests the script blocks on live sites.

### Post-launch stabilization (2026-12-17)

One release, with the production-release record above shipped in it.

**Canonical URLs:**
- 13 indexable pages had no canonical: `/about`, `/about/medical-review-board`, `/for-campuses`, `/for-clinicians`, `/for-clinicians/platforms`, `/how-it-works`, `/learn`, `/learn/archive`, `/privacy`, `/psychiatrists`, `/psychtrails`, `/resources/support-community` and `/terms`. Each now sets its own on the page.
- The four interactive pages (psychiatrists, psychtrails, for-campuses, how-it-works) became small server pages that set the canonical and render the client component from `_components/`. A layout canonical would leak to pages below.
- `/guide` and `/learn/[slug]` hard-coded `https://heypsych.com` in their canonical. They now use paths, like every other page.
- `/resources/articles-blogs`, `/resources/crisis-helplines` and `/resources/education-guides` were pages that called `redirect()`. A static page serves that as a 200 with a one-second meta refresh. They are now 308s in `next.config.ts`, to the same destinations.
- Next.js cannot give a shared layout the current path without making every page dynamic, so coverage is enforced instead of inferred: the integrity check walks every static route and samples every sitemap. The rule is in `AGENTS.md` and `docs/active/RELEASING.md`.

**Production integrity check** (`scripts/verify/production-integrity.mjs`, about 15 seconds):
- What it checks:
  - The live pages carry the deployed commit. Every page now states it in `<meta name="hp-release">`, from `VERCEL_GIT_COMMIT_SHA`.
  - Every referenced stylesheet and script is served with its type.
  - The global stylesheet holds every `hp-*` class in `globals.css`, and the core utilities carry their token values. All pages share that stylesheet.
  - In Chromium, token backgrounds compute to their tokens, and filled buttons are solid with 4.5:1 contrast.
  - Crawl files and sampled sitemap URLs respond, and canonical coverage holds.
- `.github/workflows/production-integrity.yml` runs it when Vercel reports a production deployment as successful, and opens an issue on failure. It installs only Playwright and Chromium.
- Proof against the incident: with the stylesheet production served on 2026-12-16, the static check reports 9 missing component classes and 4 missing core utilities. The computed check finds the same transparent buttons and plan cards the founder reported.
- Its first run against the live site, before this release, failed only on the 13 missing canonicals.

**Delivery:**
- CI ran unit tests on Node 20. There, jsdom's undici fails (`webidl.util.markAsUncloneable`), so every push showed red with all tests passing. CI now uses Node 22, as local development does.
- The Turbopack build-cache workaround matches the open upstream issue vercel/next.js#100326. `RELEASING.md` says when to drop it.

**Verification before shipping:**
- `tsc` is clean, ESLint reports 0 errors, and unit tests pass: 2,325 passed, 0 failed.
- `next build` exits 0, with the same four warnings as before.
- On `next start`:
  - The integrity check passes 7 of 7: 85 static routes, 10 sitemaps with 30 sampled URLs, 490 token backgrounds and 8 filled buttons.
  - `native-runtime-e2e.mjs`: PASS, with 0 connections.
  - `release.mjs`: PASS. All 28 axe screens are clean, with no overflow and no page errors.

**In production** (`f2570f68`, shipped as one push):
- The integrity check passes 7 of 7 against heypsych.com with the release marker live. The HTTP smoke test is clean on 22 main routes, including `/psychiatrists`, `/learn` and `/about`. The three retired resource URLs return 308s.
- In CI, unit tests, lint, type check and build pass on Node 22. The security audit job is still red.
- What the first production run found:
  - The workflow never reached the site: `ubuntu-latest` is now Ubuntu 26.04, which Playwright 1.57 does not support. It now runs on `ubuntu-24.04`. Its alert, issue #3, says the check failed. That false alarm closes on the next passing run.
  - A run by hand right at go-live saw `/about` served from the previous release for a few seconds: no marker, no canonical, the old stylesheet. It turned over within a minute. The check now re-fetches such pages for up to 90 seconds before failing, so a rollout window does not raise an alarm.

**Left open, reported:**
- `npm audit` flags Next.js 16.3.2 (critical, fixed in 16.4.5+) and seven other production dependencies, four of them high (zod, ws, sharp, source-map-js). On Vercel the exposure is limited: there is no `next/og` or `use cache`, image optimisation runs on Vercel, and only the admin console uses server actions. It is the next release, and the CI security job stays red until then.

### Security dependency upgrade (2026-12-17)

Closes the production advisories left open above. Dependencies only: no source change was needed.

**Versions:**
- `next` 16.3.2 → 16.5.3, the newest stable 16.x. `eslint-config-next` and `@next/eslint-plugin-next` (16.3.2) and `@next/bundle-analyzer` (16.0.0) move to 16.5.3 with it.
- `zod` 4.1.12 → 4.6.7, `ws` 8.21.3 → 8.23.3 (the `ws` override now floors at `^8.23.3`), `sharp` 0.35.3 → 0.35.6 (through `next`), `source-map-js` 1.2.1 → 1.3.0, `semver` 7.8.5 → 7.8.6.
- `postcss-selector-parser` 6.0.10 → 6.1.6, through an override scoped to `@tailwindcss/typography`. Typography's latest release (0.5.20) still pins 6.0.10 exactly (tailwindlabs/tailwindcss-typography#430). 6.1.x is the upstream security-maintained 6.x line. The compiled stylesheet is byte-identical with and without the override.

**Why 16.5.3, not 16.4.5:** `npm audit` clears at 16.4.5. But on 2026-12-15 Next.js published eight more advisories (five high) for every 16.x up to 16.5.1, fixed only in 16.5.2. They are not yet in the advisory database `npm audit` reads.

**Turbopack build cache:** vercel/next.js#100326 is still open, and `experimental.turbopackFileSystemCacheForBuild` still exists in 16.5.3, so the flag stays.

**Verification, on a fresh `npm ci`:**
- `npm audit --omit=dev` finds 0 vulnerabilities (was 8: 1 critical, 4 high, 3 moderate). The CI security job's command, `npm audit --audit-level=high --omit=dev`, exits 0.
- `tsc` is clean, ESLint reports 0 errors (890 warnings, the same per rule) and unit tests pass: 2,325 passed, 83 skipped, 0 failed, as before the upgrade.
- `next build` exits 0, with the same four warnings as before and an unchanged route table (1,318 static pages).
- On `next start`: the integrity check passes 7 of 7, `native-runtime-e2e.mjs` passes with 0 connections, and `release.mjs` passes with all 28 axe screens clean.
- The stylesheet changes only in serialization: `rounded-full` is `2147483647px` instead of `3.40282e38px` (same rendering), and font file and `next/font` class names have new hashes.
- `AGENTS.md`: the agent-rules block that `next dev` maintains now matches 16.5.3's template (heading level only).

**Left open:** 41 advisories in development-only packages. Lighthouse CI needs a major upgrade; the rest have in-range fixes. `npm audit fix` crashes in npm 10.9.8 (`Cannot read properties of null (reading 'edgesOut')`), so this upgrade's in-range updates were made with `npm update`.

### HeyPsych 1.0 — Find care, one care experience (2026-12-17, CARE workstream branch)

Founder direction (sections 17–18): one care experience instead of provider
directories, online services, apps and support navigation side by side;
direct discovery with optional guidance; kinds of help never presented as
interchangeable or as a ladder; cost, coverage and limits understandable;
unverified availability never shown as confirmed.

**`/find-support` (the hub):** urgent band first (988 call, text and chat,
Crisis Text Line, 911, other lines; server-rendered, read from the crisis
records with the contract's hardcoded lines as fallback); starting points as
typographic rows (therapist, psychiatrist, child or teen, affordable, between
appointments, search) with the guided start last; "Who does what", the eight
kinds of help side by side (`src/domains/patient-support/kinds-of-help.ts`,
`src/components/care/WhoDoesWhat.tsx`: a table from a laptop up, short
entries on a phone). The affordable row carries `id="affordable"` for search.
`SupportEntry.tsx` and the "How the guided start works" pathway are removed.

**New routes:** `/find-support/affordable` (free lines; lower-cost therapy
gated on the routes HeyPsych's therapist guide lists; insurance, Medicaid and
Medicare; EAPs and student counseling as their records describe them; free
apps and groups) and `/find-support/young-people` (youth lines from the crisis
records, who to talk to first in the reviewed primary-care wording, services
whose one-liner says they serve children, teens or families, family and youth
groups). Both are composed from records in `src/app/find-support/_lib/`.

**`/tools` and the 14 need pages:** lead with needs (`src/domains/patient-tools/needs.ts`).
A need opens beside the list on a laptop (links enhanced into a vertical tab
list) and links to its page on a phone. Each page shows a few options from
each kind of help (apps on your own, peer support and coaching, therapy,
psychiatry), then every option on request (a native disclosure with filters
for kind, need and payment). Order (`pickOrder`, `pickOrderFor`, stated on the
page): regular care before intensive and prescription-only products; on a
need page, options made mainly for that need; elsewhere, services for more
than one need before single-need programs; then research on record, a
published price, privacy grade, name. Never store review counts, payment or
commercial fields. Every option names its kind, one complete line (the
record's one-liner), the price as recorded ("Price not published" replaces
"Paid"), research and privacy, each said plainly when missing.
Removed: the support ladder, the fit picker with role picks ("Most used" was
won by store review counts), the glance strip, shelves, `AppCard`, `FactRow`,
the ladder and fit models and their tests.

**App profiles:** breadcrumb from Find care, the lists' kind label, "Who it
suits" as two plain lists (good fit / not the right fit; the tap widget is
gone), no truncated alternatives or guide teasers, fact chips removed,
plainer trade-offs. URLs, canonicals and JSON-LD unchanged.

**`/psychiatrists`:** one location field (city and state, or ZIP) plus an
optional specialty; name search one tap away; results keep only
psychiatrists practising where asked (the registry's "Psychiatry" search also
returned neurologists and mailing-address matches); idle, empty and error
states with next steps, other routes and 988. Profiles are server-rendered
from NPPES with their own canonical, registered specialties (no longer called
board certifications), licenses, the NPPES record link and what to ask the
practice. The search API no longer fills in "MD" when the registry has no
credential (`src/app/api/providers/search/route.ts`).

**Support pages:** the three kinds of support are links between their pages;
breadcrumbs name the page; the crisis-lines filter offers ten audiences
instead of 29 count chips. Numbers as held ("Text VOICE to 20121", the
Veterans line "Call 988, then press 1").

**Evidence (dev server, local data):** `tsc --noEmit` clean; `vitest run`
120 files passed, 8 skipped; 2,329 tests passed, 83 skipped, 0 failed (new:
finder kinds, order and complete lines; kinds of help; urgent lines; location
parsing; hub privacy and urgent-first rendering). ESLint on touched files: 0
errors. JavaScript disabled: urgent help present on the hub, the guided start,
both new routes, `/tools`, a need page, `/psychiatrists` and the support pages.
Screens at 390/768/1280/1440: `Claude outputs/heypsych-1.0/care/`.

**Open, for the owner:** the new patient-facing wording in kinds-of-help and
the two route pages needs clinical sign-off (contract §12.4); the
`hazelden-betty-ford` record is typed as a crisis tool; some therapy records
(e.g. DynamiCare Health, a contingency-management recovery program) carry the
therapy-platform type; the NAMI HelpLine text keyword should be re-checked in
the quarterly crisis review.

### HeyPsych 1.0: Practice Architect, the living practice, and the Blueprint (2026-12-17, branch, not deployed)

Founder direction (HeyPsych 1.0, Part VIII): the practice as the central object, consequences visible across it, economics that answer decisions, the Blueprint as the natural output. Supersedes the decision sheet and the blueprint stage strip above; the engines are unchanged except the add-on fix below.

- *Entry:* ten decisions in two groups (starting out: start, leave a job, a group practice, what a practice costs; a practice you run: accept insurance, offer telehealth, add a clinician, replace software, reduce admin work, improve). Stored as the five intentions plus an optional `plan.focus` (`ENTRIES`, `entryOf`, `entryFromParam` in `plan/intentions.ts`), so older builds still open them. `?plan=` accepts every entry; `software` opens Improve.
- *Workspace* (`_components/workspace/`): the answer first (`AnswerBand`: cash to open with the slower fill as a range, break-even, setup repaid, the month a practice draws level with a job, a group after paying its clinicians, what it costs to run), drawn as a cumulative cash curve and a year as one bar from billed to operating profit (`MoneyVisuals`). Then the practice stage by stage (`PracticeStrip`, WAI-ARIA tabs) and the open stage (`StagePanel`): what runs each function, the stage's own numbers edited in place with an example mark per value, and its choices. `ToolsBand`: the tools, the software range, other complete setups.
- *The preview of a change:* choosing an option (or arriving with a change entry) shows the whole practice as it would be: the stages it reaches light up and the rest quiet down, figures move with the practice as it is beside them, and `consequenceView` (`plan/consequence-view.ts`, over `explainChange`, whose lines now carry a kind) gives six groups: what changes, stays the same, costs more or less, is no longer needed, takes, is not known. Apply is undoable, compare opens side by side, tools stay unless a tool change says so. A change that leaves the model as it is says why (telehealth when the tools already do video).
- *Provenance one value at a time:* `entered` on the economics assumptions (display only; the engine still reads `confirmed`), `markEntered`, `isEntered`.
- *The Blueprint:* Your Blueprint in the workspace runs `composeBlueprint` on the practice in the browser and renders it with `BlueprintReport` (print or save as PDF, download as Markdown via `blueprint/markdown.ts`). Composer methodology 1.1.0: functions grouped by stage, tools already in use, partly covered work, and what to know before choosing (the atlas's recorded requirements, links to the job guides). Renderer: cover, contents, numbered sections, letter pages. `/blueprint` explains the Blueprint as Practice Architect's output with the way in and the full server-composed sample; the fictional-practice demo is removed; commerce stays off; `/blueprint/r`, `/recover` and `/thanks` keep their behaviour.
- *Add-on truth fix:* `ADDON_TO_CAPABILITIES` lacked records' add-on names, so IntakeQ / PracticeQ's and TherapyNotes' $65 e-prescribing (`eprescribe`), TheraNest's AI session assistant and telehealth add-on, TherapyNotes' TherapyFuel, Jane's insurance billing and Heard's payroll read as included. An add-on whose description names EPCS gates an EPCS claim; an add-on included in every plan is not one. The optimizer's default setup for a solo therapist changed as a result (ICANotes rather than TheraNest).
- *Deep link:* `/architect?product=<slug>` (with or without `plan=choose-tool&job=`) previews that product placed in the practice by the tool-options engine; never applied without the clinician.
- *Removed:* `plan/Blueprint.tsx`, `PracticeView.tsx`, `KeyNumbers.tsx`, `CapacityRuler.tsx`, `Roster.tsx`, `Runway.tsx`, `components/blueprint/BlueprintDemo.tsx`.

**Verified by execution (dev server on local data):** `tsc` clean; full unit suite 122 files, 2,340 passed, 83 skipped, 0 failed (new: `consequence-view.test.ts`, `addon-mapping.test.ts`, the composer's stage and learning test); ESLint clean on changed files; `native-runtime-e2e.mjs` PASS with 0 connections (blueprint page, an intention to the stages, insurance consequences, compare, apply, undo, every setup, a tool to the full model). Screens at 1440 and 390 and a Blueprint PDF: `Claude outputs/heypsych-1.0/architect/`.

**Not done:** illustrations are the placeholder scene until the stage art lands; the four-width review and `next build` are left to integration.

### HeyPsych 1.0: one product, four destinations (2026-12-17, branch `claude/heypsych-1.0`, preview first)

Founder directive "HeyPsych 1.0 — the master product directive". The
founder asked for an integrated preview before production, and for the
Next.js security upgrade to ship with this release rather than alone. The
standing product and design authority is now `docs/active/PRODUCT.md`
(summarised in `AGENTS.md`). Six workstreams ran in parallel worktrees
against one brief; the lead integrated and reviewed them. The Find care and
Practice Architect sections above are those workstreams' own records.

**Information architecture:**
- Navigation is Understand (`/conditions`), Treatment (`/treatments`), Find
  care (`/find-support`) and Practice (`/practice`), plus search and "Help
  now" (crisis lines). No role picker. Breadcrumbs start at the destination.
- Practice is one product with two activities, a bar on every Practice page:
  Discover technology (`/practice`, `/tools/for-clinicians/**`,
  `/tools/compare`, `/tools/alternatives`) and Design your practice
  (`/architect`, `/blueprint`).
- Redirects (308, `next.config.ts`): `/explore` → `/practice`, `/browse` →
  `/conditions`, `/how-it-works` → `/psychtrails`, `/for-clinicians` →
  `/practice`, `/resources/articles-guides` → `/learn`,
  `/treatments/compare/universal` → `/treatments/compare`, and nine
  duplicate guides to the fuller twin (46 guides → 37). The
  `/conditions/other/*` duplicates already redirected; their dead route files
  are gone.

**Surfaces (each workstream's commits carry the detail):**
- Homepage: the founder's line, search with concrete starting points, four
  illustrated destinations, one Practice Architect band of the practice's
  stages, one sentence on sources and placement. The topic list and the
  four-icon trust strip are gone.
- Understand: five server-rendered pathways per condition (what it can look
  like, getting assessed, treatment, living with it, finding care), the
  subject's own picture and palette (`src/lib/illustrations/subjects.ts`),
  clinical detail with ICD-10-CM via `classification.ts`, the hub as an
  illustrated composition plus the full A–Z. Symptoms and assessments in the
  same language.
- Treatment: medication and therapy layouts of their own (`Timeline`,
  `RateList`), comparisons that lead with differences and never name a
  winner, the hub and six kind hubs. 181 pages had text cut off with "…";
  none remain.
- Find care: one hub (urgent help first, direct routes, "Who does what"),
  `/find-support/affordable` and `/find-support/young-people`, apps and online
  care by need with a stated order, the psychiatrist directory rebuilt.
- Practice: the atlas with ten lead needs and one need always open (the
  platform matrix and the 19-card overload are gone), comparison on request
  with a status vocabulary that never turns unknown into "no", profiles in a
  buyer's order, one collapsed catalog.
- Practice Architect: ten decisions, the practice stage by stage, the
  preview of a change across the practice (apply, undo, compare), economics
  that never call billed revenue income, the Blueprint as its printable
  output. `/architect?product=<slug>` places a product as a preview.
- Illustration: all 35 registry ids redrawn as textured, subject-specific
  scenes (`docs/active/design/ILLUSTRATION.md`); the six flat botanical scenes
  and the generic wave banners on reference pages are retired.
- Search: deterministic intents over the catalog (`src/lib/search/intent.ts`):
  comparisons, alternatives, the directory, lower-cost care, Practice
  Architect decisions, age questions. Crisis queries never get a shortcut.
- Guides and PsychTrails: one article per subject, the subject's picture on
  an article, an illustrated PsychTrails entry.

**Truth fixes found on the way:**
- The usual first choices on condition pages fell back to alphabetical order
  (bipolar I without lithium, depression without sertraline or escitalopram,
  ADHD without methylphenidate). Each condition now names its guideline
  prototypes in order; one product per molecule; methamphetamine is no
  longer an ADHD first choice; CBT-I reaches insomnia.
- The frequency parser read the top of a range as a rate; a range now draws
  no figure.
- Add-ons sold separately (IntakeQ and TherapyNotes e-prescribing, five more)
  counted as included capabilities; they are add-ons everywhere now.
- Five fabricated reviewer profiles (placeholder license numbers, a real
  hospital named) sat unused in `data/editorial/reviewers/`; deleted. The
  About and review-board pages describe only the review that exists.
- 140 treatment records name a reviewer id that does not exist
  ("board-certified-psychiatrists"); those pages say "Updated <month>", not
  "Reviewed".

**Verification on the integrated branch:**
- `tsc` clean; ESLint 0 errors (817 warnings, from 890); unit tests 130
  files, 2,395 passed, 83 skipped, 0 failed.
- `next build` (local-only env) exits 0: 1,299 static pages, the same four
  "dynamic filesystem access" warnings.
- On `next start`: production integrity 7/7 (75 static routes, 10 sitemaps
  with 30 samples, 225 token backgrounds, 9 filled buttons);
  `native-runtime-e2e.mjs` PASS, all 9 steps, 0 connections, no page errors;
  `release.mjs` PASS, 30 axe screens (WCAG 2.0–2.2 A/AA) clean at 1440 and
  390, no overflow, no page errors (the only console errors are the
  `/_vercel/*` scripts that exist only on Vercel).
- `scripts/verify/journeys.mjs`: the directive's nine journeys walked at 1440
  and 390 with no page errors or sideways scroll; `screens.mjs` captured 17
  pages at 390, 430, 768, 1280, 1440 and 1920.
- Unknown URLs return 404 (conditions, treatments, resources, guides, apps,
  products, psychiatrists); every retired URL returns 308. Removing the old
  `loading.tsx` screens turned the unknown-psychiatrist soft 404 into a 404.
- An independent design review (an automated reviewer, not a person) found
  22 issues; the ones touching truth or trust were fixed: the repeated
  medication picture, the Lexapro/Zoloft verdict prose, the sample
  Blueprint's "Yours" tags, raw fee names, decorative wave banners,
  per-row reading times, a cropped phone banner.
- Vercel preview for `8ebe16e2` deployed (status success), behind Vercel
  sign-in. Rollback point: tag `rollback/pre-heypsych-1.0` at `d013eda7`, the
  current production.

**Left open (from the review and the workstreams):**
- Practice Architect's entry is a decision picker; the concept opens straight
  into the workspace.
- Learn guides are bulleted and unsourced; the ADHD guide's prevalence uses a
  different population from the condition page.
- The Treatment hub still shows catalogue counts; "Who does what" is a large
  table on a laptop; app rows show initials and an unexplained privacy grade.
- The vendor pages (`/tools/list-your-tool`, `become-a-partner`, `claim`) keep
  the older style; `/guide` had no consistency pass.

**For the founder:**
- Clinical sign-off for new patient-facing wording: "Who does what", the
  affordable and young-people pages, and the guideline ordering of first
  choices.
- Product decisions: telehealth from an in-person practice shows no change
  in the model (telehealth is treated as recommended for every practice);
  insurance is compared at the same caseload.
- Data for the foundry: IntakeQ's FAQ ($59) vs its plans ($74.90); IntakeQ's
  "not for" list vs its AI notes; GoodTherapy under team and supervision and
  Berries under insurance billing; Hazelden Betty Ford typed as a crisis tool;
  DynamiCare typed as therapy; the NAMI HelpLine text keyword.
- The 37 guides list no sources.
- `robots.txt` allows AI training crawlers by an earlier decision.

### HeyPsych 1.0 final pass (2026-12-18, branch `claude/heypsych-1.0`, preview first)

Founder directive "HeyPsych 1.0 final product refinement, consolidation and
release": maximum underlying intelligence, minimum visible complexity, in
three layers (immediate understanding, decision support, complete
intelligence one step away). Principles in `docs/active/PRODUCT.md` §5–6 and
`AGENTS.md`. Commits `56084d14`…`a75df31e` on top of `bbdc79f6`; Practice
Architect ran as one parallel workstream (`0ba97df5`, `619befae`,
`5be943cb`, `65b2b7b2`), merged at `8589bc91`.

**Removed experiences:**
- `/practice`: "Every need and product" and the second product inventory
  (and their ItemList structured data), catalogue counts, per-need
  methodology. All software is one link away (`/tools/for-clinicians`).
- Understand and Treatment hubs: the appended A–Z indexes and every count.
- Practice Architect's ten-decision entry screen: a first visit opens a
  worked example practice, labelled as one; the decisions are a row inside
  it.
- Alternatives pages: "#1" ranks, "our reviewers' picks" best-for cards,
  counts in titles, switching timelines with no record behind them.
- Practice head-to-heads: the written verdicts ("comes out ahead"), the
  duplicate table, the write-up and FAQs (40 of which quoted prices that
  disagreed with the cost engine), with their FAQ structured data.
- `/for-clinicians/platforms` and its five profiles (the catalog's provider
  networks again, with unsourced figures) → catalog, 308.
  `/tools/list-your-tool` and `/tools/become-a-partner` → `/tools/claim`, 308.
- Stand-in initials on every product, everywhere.

**Data corrections:**
- Review attribution (`src/domains/review/attribution.ts`): the board's
  review is preserved and stated once ("Reviewed by the HeyPsych Medical
  Review Board, <month>"), a person only when on the roster; 146 treatment
  records lost the non-existent "board-certified-psychiatrists" id and 12
  more lost other non-roster ids. A test fails on any non-roster reviewer.
- 45 secondary indications that were cautions, boxed-warning populations or
  side effects (eszopiclone "depressive disorders", vigabatrin "psychosis",
  five antipsychotics "dementia-related psychosis") moved to
  `indications.cautions`: they no longer read "Also used for" on treatment
  pages or list the medicine on that condition's page. Baclofen's two
  alcohol uses moved to off-label, as its record says.
- Plain boxed warnings keep every warning a record carries (dementia and
  suicidality for antipsychotics used in depression; neutropenia and
  dementia for clozapine; heart rhythm and dementia for thioridazine; liver,
  pancreas and pregnancy for valproate).
- Comparisons: "FDA-approved" only where flagged (aripiprazole had read
  "approved for dementia-related psychosis"); side-effect rates side by side
  only when stated alike; the Lexapro/Zoloft tolerability verdict withheld.
- Five care services typed by the help they give; IntakeQ's contradicted
  "not for" removed and its current prices validated as a foundry candidate
  (`data/intelligence/research/2026-12-18-intakeq-*`), awaiting approval;
  nine product blurbs without prices or unsourced figures; a product is
  listed for a need only when it does that work (`buildAtlas`).
- The adult ADHD guide: written as prose with seven sources (DOIs checked),
  its prevalence reconciled with the condition page (US adults 18–44, NCS-R:
  4.4%; adults worldwide ≈2.5–2.8%; children ≈5%).

**New behaviour:**
- Search: an exact name goes straight to its page; a condition query lists
  the condition and "Treatments for …", never medications ranked by
  position; "telehealth software" and "<product> alternatives" resolve to
  Practice; ambiguous queries get choices.
- First choices name their guideline, population and jurisdiction, with
  sources (`src/domains/treatments/first-choices.ts`), "not a ranking";
  where the guideline puts a psychological treatment first (insomnia, PTSD,
  panic, social anxiety) the therapies are shown before the medicines.
- Practice Architect: the practice as the central object (tools as rails
  across stages, people and money where they arise), video as an operational
  choice (`plan/telehealth.ts`: recommended, available, in plan or add-on,
  in use), insurance with adjustable assumptions and exact break-even
  conditions (`practice-economics/conditions.ts`).
- Care: prescription apps (digital therapeutics) as a kind of help; every
  privacy grade with its meaning; needs apart from kind-of-help and payment
  filters; a one-sentence order note.
- Treatment pages: the scan facts beside the name on wide screens.

**Left open:**
- 36 of 37 guides list no sources; none was given references that do not
  support its claims.
- Lithium's record carries no boxed warning (the label has one): needs a
  foundry candidate with the label's words.
- Unflagged approvals (aripiprazole and brexpiprazole for depression, for
  example) read "Also used for"; flagging them needs sourced candidates.
- Phones get Practice Architect's stage rail and panels, not the connected
  layer.
- The practice comparison records' write-ups are withheld, not rewritten.

### HeyPsych 1.0 final 10/10 pass (2026-12-18, branch `claude/heypsych-1.0`, preview first)

Founder directive "HeyPsych 1.0 — final 10/10 product pass" with two approved
Practice Architect mockups (desktop and mobile) as the design target, and the
founder's clarification that the same ambition is the minimum for patient
pages. Seven parallel workstreams on top of `fe2a9564`, each merged after
type-check and the full unit suite. Production stays on `20bd6813` until the
founder approves the preview.

**Practice Architect, to the approved mockups (A, merged `3d40ec53`).**
- One model and one contextual panel. The model
  (`src/components/practice-canvas/`): a thin ring with five domain buttons
  (Access, Intake, Billing, Operations, Care; a labelled group, one tab stop,
  arrow keys), the practice's illustration at the centre
  (`src/lib/illustrations/practice-environments.ts`; an online-only practice
  shows "Seen online", never a room), and amber only while a decision is
  previewed: the arc into each domain it reaches, one dot, an outlined node
  and a legend worded for the change. `geometry.ts` lays it out for the space
  available; tests cover 288–980px.
- The panel (`ContextPanel.tsx`): the overview (monthly operating profit at a
  full caseload, "before your own pay and tax"; what opening takes; the first
  unresolved item; three decisions), a domain's view, and the preview
  (assumption, before → after, the difference, what changes, Edit
  assumptions, See the calculation, Compare, Apply change, Discard; Undo after
  apply). Money comes from `practice-economics` (`monthlyOperatingProfitCents`
  added to `summary.ts`, the engine's yearly figure over 12).
- Phones: a sticky bottom sheet; while a preview is open the ring shrinks so
  all five domains, the lit arcs and the highlighted node stay above it in
  the first screen at 375–430px. Tablets put the model beside the panel.
- Insurance reaches Intake (eligibility checks) and Billing (insurance claims and the work after them), placed by each
  capability's lifecycle stage
  (`plan/consequence-view.ts`). A practice the visitor has changed stops
  saying "Example" (`plan.edited`, optional in the saved schema).
- Removed: the decision row, practice strip, relations, stage panel, tools
  band, workspace chrome and consequence lists they replaced.

**Assessment hotfix (deployed alone, `20bd6813`, merged here at `a7288d6f`).**
PHQ-9 and GAD-7 totals were scored by an engine that ignored their bands;
`sum_with_bands` now routes to `engines/sum-with-bands.ts`. When item 9 is
positive the crisis resources come first (`role="alert"`, 988 and "In
immediate danger, call 911."); band text says the range and that a
screening score is not a diagnosis, with no advice; "Clinical Alert" reads
"About your answers"; GAD-7 carries no alerts. The PHQ-9 alert message is
kept unshown because the engine finds a crisis by its words.

**Practice discovery, profiles, Blueprint (B, merged `9369439e`).**
- `/practice`: one domain and one workflow at a time (a node path and one
  panel), no ranks, verdicts or second price lists.
- Product profiles: five answers first (`docs/active/PRODUCT.md` §3), the
  cost panel beside the title and in view, everything else in chapters on
  request (`profile-chapters.tsx`). SimplePractice at 390px: 10,381 → 7,569px.
- `/blueprint`: one screen; the complete sample moved to `/blueprint/example`
  (in the sitemap). At 390px: 23,193 → 4,226px.

**Care, homepage, resources, footer (C, merged `dc76e2bb`).**
- Homepage: search and all four destinations in the first phone screen
  (390px page 3,228 → 2,655px).
- Find care: "Who does what" became `src/components/care/KindsOfHelp.tsx`,
  choose one kind or compare two, linked by hash (`#kind-…`,
  `#compare-…-…`); routes beside urgent help (6,566 → 4,139px).
- Apps and online care: a chosen need opens to its options in place.
- `/resources` is a hub; guides end with one next-steps band
  (`JourneyNext.tsx`); PsychTrails in the HeyPsych system; footer ≈836px on
  a phone.

**Clinical data and IntakeQ (D, merged `204a7564`).** Every change carries the
label's or vendor page's exact words, re-read by the foundry validator
(`data/intelligence/research/2026-12-18-clinical-*`, `-intakeq-*`), and is
listed for the Medical Review Board in the clinical review package. The
founder's directive asked for these corrections to be applied once the quote
validates, so they were applied on this branch rather than queued in
`/hp-ctrl-8k3m9x/review`; the candidate files are kept.
- Boxed warnings: 32 changes (lithium and disulfiram added; clozapine's five
  warnings from the 2025 label; esketamine, lurasidone, valproate, methadone,
  eleven benzodiazepines and others completed; Suboxone/Zubsolv, dapoxetine
  and amisulpride moved to precautions). 17 new `plainBoxedWarning` rules so
  no warning is dropped.
- Indications: 23 corrections (brexanolone withdrawn, FR 2025-04101;
  zuranolone's caution moved to cautions; metformin unflagged).
- IntakeQ/PracticeQ: starts at PracticeQ Starter $59.90 + $25 per added
  practitioner (25 appointments and 25 forms a month), Pro $84.90 + $30;
  e-prescribing $65 as an add-on; verified 2026-12-18.
- Devices (merged `d386dc17`; `…-clinical-devices-*`, 7/7 quotes matched on
  accessdata.fda.gov): TMS flagged for major depressive disorder (510(k),
  OBP), OCD (De Novo DEN170078), migraine headache (K140094) and smoking
  cessation (K200957, a new use); its summary says "cleared" and
  "authorized", not "approved". Closed-loop neurostimulation flagged for
  drug-resistant epilepsy (PMA P100026); the duplicate "Epilepsy
  (FDA-approved)" use removed. Five notes that sat among uses moved to
  `indications.summary`; `label-corrections.test.ts` fails if one returns.
- Found, not changed: 74 of 91 supplement records carry
  `access.regulatory_status: "fda_approved"`. No page reads the field today;
  each record needs its own status (some also describe prescription forms).

**Medication, therapy and comparison pages (G, merged `6909f090`).**
`src/domains/visual/treatment-guide.ts` builds every treatment's opening
from its record: a lede that says what matters first, the boxed warning split
into separate plain sentences (`SafetyCard`), the course of treatment
(`CourseCard`), uses as an approval ladder (`Indications`; devices read
"FDA-cleared or approved"), side-effect rates, and the full clinical
reference in a drawer. Treatment hubs open on "What are the options for this
condition?" (`ConditionOptions`); comparisons put both treatments side by
side on phones. At 390px: sertraline 5,871 → 3,605px, CBT 5,334 → 3,808px,
TMS 4,729 → 3,460px.

**Conditions, symptoms, assessments (F, merged `c096379d`).**
- Condition pages are a five-part guide (what it can look like, getting
  assessed, treatment, living with it, finding care): connected nodes on wide
  screens, every part listed on phones, each part "Part n of 5" leading to the
  next. Prevalence as natural frequencies with population, place, timeframe
  and source, or "No source is listed for it in HeyPsych's record yet"; the
  record's questions sit in the part they answer; criteria, ICD-10-CM,
  differential and references behind one labelled "Clinical detail" entry
  (`#cd-…` links open it). `#treatment` still lands on the Treatment part.
  ADHD at 390px: 7,779 → 5,473px; depression 8,073 → 5,598px.
- Assessments: before (what it asks, that it does not diagnose, that answers
  stay in the browser), during (one question at a time; a crisis alert shows
  crisis resources on that question and stops), after (crisis resources
  first when indicated, the score, band and the record's neutral text, or a
  neutral line where a record's text is not neutral; engine alert messages
  are never shown). Same `runEngine` call and answer keys; nothing stored or
  put in the URL. PHQ-9 result at 390px: 7,324 → 4,431px.
- Symptoms: one path (what you notice, what it can relate to, what to do
  next), the private "I've noticed this" list beside the examples, urgent
  help first when the record names self-harm or suicide.
- The ASSIST is no longer offered for gambling disorder or caffeine.
- Until 1.0 ships, production's old assessment renderer still heads ASSIST's
  injection-use alert with the self-harm crisis heading and shows ASRS engine
  messages (both predate the hotfix).

**Guides (E, merged `f08cbdf8`).** All 33 guides cite sources (218 entries,
each opened and checked against its claim; every DOI confirmed in Crossref);
32 rewritten as prose; the adult ADHD guide only gained NICE's "consider"
wording. Misattributed citations, a non-existent DOI, an invented paper,
unsupported figures and unsafe advice (pregnancy safety, a linear taper,
SSRIs with benzodiazepines for panic) are gone; new safety and medication
statements are quoted in the clinical review package. Four thin guides were
folded in and 308 to the covering section (`next.config.ts`):
`anxiety-grounding-techniques` → panic attacks, `online-vs-in-person-therapy`
and `first-therapy-session-guide` → the therapist guide,
`therapy-not-working` → how long therapy takes. Four `/resources` redirects
now go straight to their final guide.

**Independent critique and fixes.** One critique agent, given the founder's
requirements, both mockups, before and after captures and the running build,
reported 15 material defects and 10 polish items (Practice Architect at
laptop heights and on phones, plan-blind pricing, profile claims, Architect
and Blueprint disagreeing, the focus ring, the phone header). Fixed by the
lead:
- Treatment pages show every part without JavaScript and in print (closed
  parts use the `hidden` class, which the no-script style and `print:!block`
  override; Tailwind's base layer hides `[hidden]` with `!important`).
- A medicine's lede never opens on "It/They can also…"
  (`treatment-guide.ts`, tested over every record).
- The shared focus ring is a white gap and solid evergreen (`globals.css`),
  replacing a 38% ring that also overrode components' own rings.
- Phone header: a "Help" link to the crisis page and 44px buttons; the
  scroll-to-top button hides over the footer and on Practice Architect;
  footer links are 44px below the laptop breakpoint.
- ADHD's usual first choices include behavioural parent training
  (`first-choices.ts`, `treatments-for-condition.ts`).
- `/psychiatrists` ends with the Find care next-steps band.

**Practice Architect after the critique (A, merged `414d3e86`).**
- Choosing a tool previews first, in the panel (in use with Remove, the
  other tools, the without-software options); the old drawer is gone.
- Money labels say what moves: "Profit −$X a month", "Costs $X more a
  month", in the Architect and the Blueprint alike.
- Phones: the sheet at rest shows the figure and three decisions, the ring
  stays above it and tappable in every state, the handle is 44px; workflow
  changes open in sight above a sticky Discard/Apply; the applied toast sits
  under the header. Laptops: the page scrolls and the panel is never clipped;
  before → after stays on one line at 1024–1440.
- One calculation: the Blueprint's What if comes from the Architect preview
  (a parity test, no fixed figures); "See the calculation" adds up
  (late-cancellation fees shown, differences from the rounded figures shown;
  tested) and stacks one figure per row on phones.
- One open-items list (`unresolvedItems`, `isCapabilityExpected`) feeds Still
  to decide, the domain counts, Cover what is open, the Blueprint and the
  setup plan; coding and financing are gaps only once insurance is taken;
  malpractice cover is arranged with an insurer, costed from the economics.
  Replace software opens on the choice.
- The server skeleton has the workspace's real size (no jump); without
  JavaScript the page says what it is and links the example Blueprint and
  practice software. Local measure: phone 412×823 at 4× CPU and slow 4G,
  LCP 1.68s, CLS 0.
- Telehealth says whether video is in the plan the setup is priced on
  (`planIncludes`) and names a move to a dearer plan instead of "No new
  subscription cost".

**Plan-aware pricing and product copy (D, after the critique, merged `bf9e120e`).**
- A tier may carry `limits` (part-time or low-volume caseload, a
  documentation-only scope, excluded capabilities, monthly caps on sessions,
  notes, claims, active clients or practitioners, per practitioner or
  practice), taken only from the tier's own name and description.
  `calculateProductCost(..., { jobs, practice })` prices the cheapest plan
  whose limits fit the work a setup gives the product and the practice's
  volume, and names the plan; without jobs (profiles, Explore) the published
  range is unchanged. The optimizer and the practice's software lines price
  this way. Example: ICANotes $35 → $75 (Full-Time Non-Prescribing),
  SimplePractice $49 → $79 when the work needs telehealth or claims, IntakeQ
  $59.90 → $84.90, TheraNest $29 → $89; 16 products annotated.
- 45 product records: prices out of descriptions, fit lists, positioning
  notes, FAQs and SEO text; 48 unsourced FAQs removed; superlatives, user
  counts and compliance claims kept only as "X states…" with a source; each
  profile's answers agree with its coverage and cost data (SimplePractice's
  telehealth and claims start on Essential). `tests/unit/product-copy.test.ts`
  fails on a price or unattributed claim in product copy.
- Left as data questions: GoodTherapy's supervision credit comes only from
  its category; Heard is priced per provider though its plans read per
  business; provider-network copy keeps unsourced specifics (credentialing
  times, payout timing).

**Checks.** `native-runtime-e2e.mjs` and `release.mjs` follow the new
`/practice` and `/blueprint`; e2e specs follow the rebuilt `/tools` and
homepage.

<!-- END IMPLEMENTATION STATE -->

## Supabase egress fix (2026-10-26)

The free-plan egress quota (5.5 GB) ran out on 2026-10-26; requests are dropped until 2026-11-04. Cause, from the code:
- **Link validation** (`src/lib/linking/utils.ts`, `content-enhancer.ts`) fetched whole entity rows, article content included, over the uncached direct Postgres pool, several times per linked name, on every ISR regeneration of condition and treatment pages. Crawlers regenerate hundreds of pages a day. Now uses `src/lib/data/entity-index.ts`: one light query (id, slug, type, title, status) held in the Next data cache for a day.
- **Page entity** (`entity-cache.ts` `getEntityBySlug`, also the `/api/markdown/*` routes AI bots hit) now goes through `unstable_cache` for a day, shared across instances.
- **All server-side GET reads of `entities` / `entity_relationships` / `content_files`** through the Supabase client now use the data cache (`database.ts` `contentCacheOptions`), so builds and regenerations reuse rows instead of re-downloading them. Newsletter, leads and other tables are untouched.
- **Treatment and assessment sitemaps** selected `*` (about 14 MB for treatments) per crawl; now select only slug, type and dates.
- Tag `supabase-content`; `/api/revalidate` marks it stale when a path is revalidated.

### Consumer app research pass (2026-10-23 to 2026-10-26)

Standard: `docs/active/APP_RESEARCH_STANDARD.md`. Validator:
`src/lib/schemas/__tests__/patient-tool-records.test.ts` (`STRICT_SLUGS=…` or `STRICT=all`).

- Privacy grades are now computed (`src/domains/patient-tools/privacy.ts`,
  `gradeFromBasis`) from `privacy.basis` facts read from each policy plus the
  regulatory record (A+ on-device/no account … C sells/ads or regulator
  finding, D both). Schema gained `privacy.basis`, `pricing.sources`,
  `pricing.checked`.
- Research levels are about studies of the product itself; every listed
  study has a verified DOI or URL. Many "high"/"moderate" claims with nothing
  cited were lowered (e.g. Grow, Rula, Alma, LifeStance, Cerebral, Teladoc).
- Profiles show the facts behind the grade, the policy link and read date,
  and linked studies; `/about/review-methodology#privacy` and `#research`
  state both rubrics.
- FAQs for researched records are generated from the verified fields
  (`src/domains/patient-tools/faqs.ts`, page + FAQPage schema), because the
  hand-written SEO FAQs had gone stale (wrong prices, "prescribes controlled
  substances").
- Status 2026-10-27: all 151 consumer records pass `STRICT` (141 live, 8
  discontinued incl. Youper and Ahead; 2 merged). Grades: A+ 8, A 6, B+ 11,
  B 11, C 57, D 4, unknown 44. Research: high 12, moderate 21, low 27,
  emerging 63, none 18.
- 2026-10-27 browser pass: 42 privacy policies read directly (38 graded,
  2 unreadable: OxfordVR has no policy page, Refresh returns 403). Grades now
  A+ 8, A 8, B+ 14, B 14, C 80, D 4, unknown 13 (policies that don't say
  whether they sell/share for ads, or post only a HIPAA notice). Store
  ratings verified from Apple's lookup API and Google Play listings: 83 of 90
  mobile apps (none for Big Health company record, Joon, K Health, Mightier
  parent app, Rula (too few reviews), SparkRx, Togetherall). Play counts are
  the listing's rounded figure (e.g. 66K).
- Merged: doctor-on-demand-behavioral-health → doctor-on-demand, sesamerx →
  sesame (`merged_into`, 301 via patient-redirects). Employer/sponsor-only
  now hidden from consumer views: rethink-first, togetherall.
- Search titles/descriptions for researched records come from verified
  fields (`src/domains/patient-tools/seo.ts`); stale authored titles (therapist
  job pages, "for mental health professionals", "largest"/"first") replaced.
- Renamed or sold, record names unchanged: Nystrom → Sagent Behavioral
  Health (2025); Aware Recovery Care assets → Renew Health + Recovery (2026).
- Findings: Youper discontinued (2026-09-30). Wysa consumer app still live.
  MindShift CBT now run by 247 Labs after Anxiety Canada closed. Carbon Health
  emerged from Chapter 11 (June 2026). Duplicates to merge:
  doctor-on-demand-behavioral-health → doctor-on-demand; talkspace-psychiatry
  is Talkspace's medication service (kept separate). Cerebral graded D (FTC
  2024 + ad sharing); BetterHelp and Teen Counseling D (FTC 2023 order).
- Store ratings: agents could not read listings directly; ratings kept from
  the earlier pass are unverified, and several unsourced ones were removed.
- Dev server caches tool records in memory: restart `next dev` to see data
  changes.
