# Visual intelligence

Status: **Active, permanent product principle** (founder, 2026-12-16).

HeyPsych is not a collection of articles with beautiful headers. Every
substantive page explains through the medium that carries its information
best, and that medium is built from structured records, not drawn by hand:

| Information | Medium | Where it lives now |
| --- | --- | --- |
| A clinical concept | an explanatory diagram (how its signs group, how it shows across ages) | condition references: `ClusterMap`, `StageRail` |
| Getting assessed, getting care | a journey (ordered steps) | condition "Getting assessed", `/tools/claim`: `Pathway` |
| Kinds of help | a side-by-side comparison (who provides it, diagnose, prescribe, format, pay) | `/find-support` "Who does what": `src/components/care/KindsOfHelp.tsx` (choose one kind, or compare two dimension by dimension) from `src/domains/patient-support/kinds-of-help.ts` (also adapted to `Matrix` by `kindsOfHelpMatrix`) |
| Treatment options | a structured comparison | condition "Treatment options", treatment "How it compares": `ComparisonMatrix` |
| What a treatment does over time | a timeline of the record's own dated points, evenly spaced (sequence, not duration) | treatment "What to expect", therapy outcomes: `Timeline` |
| How common each side effect is | rates on one shared scale; no bar where the record gives no clean figure | treatment "Side effects and risks": `RateList` |
| Choosing between treatments | a decision-first comparison: what differs, then what they share, evidence, method | `/treatments/compare`: `TreatmentComparisonView` |
| How common something is | a natural-frequency figure | condition references: `DotFigure` |
| Technology | a workflow atlas | `/explore` (`src/domains/landscape/atlas.ts`) |
| Practice decisions | an interactive system model | Practice Architect stages, choices and consequences |
| Financial consequences | a visual simulation | Architect "The first two years, month by month", showing a considered choice against the plan |

Illustrations (`ILLUSTRATION.md`) set mood on landing pages. They are never a
substitute for one of the above.

## How it is built

- **Shapes:** `src/domains/visual/schema.ts` (`PathwayStep`, `Cluster`, `Stage`, `MatrixRow`/`MatrixCell`, `Matrix`).
- **Adapters** turn records into shapes:
  - `src/domains/visual/condition-visuals.ts` (signs, ages, assessment steps, first-choice comparison; the usual first choices follow the guideline prototypes in `src/domains/treatments/experience/treatments-for-condition.ts`, one product per molecule);
  - `condition-reference.ts` (the condition page's five pathways, frequency figures with their timeframe and no figure for a range, the clinical-detail layer); `__tests__/condition-reference.test.ts` runs over every condition record;
  - `treatment-facts.ts` (server: onset, delivery, side-effect rates from treatment records);
  - `treatment-visuals.ts` (title block, time to work, timeline, course of therapy, risks, evidence, sources), `treatment-comparison.ts` (two to four records compared), `treatment-relations.ts` and `treatment-groups.ts` (families, related approaches, hub groups). `__tests__/treatment-visuals.test.ts` checks every shown clause against its record.
  - A page never hand-draws a diagram; it asks an adapter, so a new condition or treatment gets its visuals from its record alone.
- **Primitives:** `src/components/visual/`. Each is server-rendered, has an accessible structure underneath (ordered list, list of lists, a real table) and is responsive at 390px. Brand colours only, no gradients.

## Rules (checked)

- **Nothing invented or scored.** Every value is the record's own. A value the record lacks is shown as "Not in HeyPsych's records", "Does not apply" or "No", never as a blank or zero.
- **Labels are words, never data keys.**
- **Therapies are never marked FDA-approved.** Approval and off-label apply to drugs and devices.
- **Comparisons are not recommendations.** First choices follow the domain's guideline ordering, and the note says the right one is worked out with a clinician.
- `src/domains/visual/__tests__/condition-visuals.test.ts` runs every adapter over every condition record and every comparison that exists.

## Adding a visual

1. If an existing primitive fits, write or extend an adapter, then add it to the page and to the test.
2. If none fits, add a shape to `schema.ts`, a primitive to `src/components/visual/` (accessible structure first), an adapter, and a test over every record that can feed it.
3. Start with the pages people use most and expand incrementally. Never redesign hundreds of pages by hand.
