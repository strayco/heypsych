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
- Releases (`docs/active/RELEASING.md`): every production deploy is checked
  by `.github/workflows/production-integrity.yml`. Documentation ships with
  code, never alone. Every indexable page sets its own canonical on the page,
  never in a layout; the integrity check fails on any page without one.

