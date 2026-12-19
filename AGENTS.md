<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Active implementation brief

When work concerns the HeyPsych decision-platform roadmap, UX inversion,
Find My Next Step, or Practice Architect, read
`docs/active/DECISION_PLATFORM_IMPLEMENTATION.md` fully before planning or
editing.

Revalidate its Current Repository Snapshot against live code and update its
implementation state with evidence after implementation work. Treat
`docs/archive/**` as historical context, never current truth.

## Product constitution

`docs/active/PRODUCT.md` is the standing product and design authority; read
it before changing anything a visitor sees. In short:

- One ecosystem, four destinations: Understand, Treatment, Find care,
  Practice, with search and urgent help on every page. No role picker; no
  fifth destination; no standalone product that competes with an existing
  journey. A new capability strengthens an existing journey.
- Maximum underlying intelligence, minimum visible complexity: the few things
  that matter first, depth on request, safety always visible. Never fix
  overload by shrinking type, hiding it in accordions or appending an index;
  remove what does not earn its place. Patient and professional experiences
  get equal care.
- Clinical review: the board's review is stated through
  `src/domains/review/attribution.ts` (a person only when on the board's
  roster; `src/domains/review/__tests__/attribution.test.ts` enforces it).
  List order and search position never imply clinical superiority; "usual
  first choices" carry their guideline basis.
- Shared knowledge: one record per fact, reused everywhere; a new content
  entity must be reusable. Native, deterministic intelligence only.
- Clinical integrity, editorial independence and commercial integrity (the
  invariants below). Evidence-grounded decisions; unknown stays unknown.
- Original visual identity (Newsreader + Inter, the evergreen palette,
  subject-specific illustration, visual intelligence from records), accessible
  (WCAG 2.2 AA) and fast on an ordinary phone.
- Continuous delivery: every interaction respects attention, every
  abstraction justifies its upkeep, and every release keeps the next one
  quick. Look at rendered pages (`scripts/verify/screens.mjs`) before calling
  a visual change done; `tests/unit/editorial-voice.test.ts` bans the
  marketing phrases that made earlier copy generic.

## Product invariants (enforced)

- No language-model inference in the customer product (D-017). AI works
  upstream; `tests/unit/native-runtime.test.ts` fails on any model SDK,
  model API host or model API key in `src/`.
- Practice money is computed only by `src/domains/practice-economics`;
  complete-setup comparisons only by
  `src/domains/architect/engines/architecture-optimizer.ts`. Extend these;
  do not add parallel calculations.
- Unknown is never zero: missing prices and costs not entered are shown as
  unknown or excluded, never as $0.
- AI-researched facts enter the product only through the foundry
  (`docs/active/FOUNDRY.md`): a candidate with an exact source quote,
  re-checked against the page by `scripts/foundry/validate.ts`, approved by a
  person in `/hp-ctrl-8k3m9x/review`, published as a live revision with its
  evidence file. Never edit a fact straight into production data from a
  model's answer.
- One derived practice model (`src/domains/architect/services/practice-model.ts`)
  feeds every Architect perspective; one headcount prices software everywhere.
- No paid editorial placement: sponsorship appears only in units marked
  "Sponsored", apart from lists, comparisons, search and Practice Architect.
  `tests/unit/editorial-independence.test.ts` fails on copy that promises
  otherwise.
- Visual intelligence: substantive pages explain through the primitives in
  `src/components/visual/`, filled by adapters in `src/domains/visual/` from
  structured records, never hand-drawn diagrams or generic art standing in
  for information (`docs/active/design/VISUAL_INTELLIGENCE.md`).
- Diagnostic codes are ICD-10-CM and are read only through
  `src/domains/conditions/classification.ts`.
- A treatment's uses are its primary, secondary and off-label indications; a
  condition it only warns about goes in `indications.cautions`
  (`src/domains/treatments/__tests__/indication-cautions.test.ts` fails on a
  use whose own context says otherwise). A plain boxed warning keeps every
  warning the record carries (`plainBoxedWarning`).
- Product prices on any page come from the cost engine (the landscape's
  `monthlyCents`); written blurbs, FAQs and comparisons carry none of their
  own, nor unattributed superlatives, user counts or compliance claims
  (`tests/unit/product-copy.test.ts`). A setup prices each product on the
  cheapest plan whose own `limits` fit the work it is given and the
  practice's volume (`calculateProductCost(..., { jobs, practice })`).
- Releases (`docs/active/RELEASING.md`): every production deploy is checked
  by `.github/workflows/production-integrity.yml`. Documentation ships with
  code, never alone. Every indexable page sets its own canonical on the page,
  never in a layout; the integrity check fails on any page without one.


<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
