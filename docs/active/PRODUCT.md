# HeyPsych product constitution

Status: **Active** (HeyPsych 1.0, December 2026). This is the standing product
and design authority. Where an older document disagrees (the decision-platform
brief's IA notes, BRAND.md, ILLUSTRATION.md, the art bibles), this one wins;
those keep their specifics where they do not conflict.

## 1. The promise

**Make mental health easier to understand, navigate and deliver.** A feature
that does not advance it does not ship, and one that stops advancing it is
removed. HeyPsych grows by deepening what is underneath, not by adding
surfaces: the knowledge, relationships, evidence, tools and economics get
richer while the interface stays calm.

People are not sorted by role. The same person may be a parent, a patient, a
clinician and an owner on different days. Build for the question they are
trying to answer. The patient experience gets the same design care and
intellectual depth as the professional one.

**The law: maximum underlying intelligence, minimum visible complexity.** The
complete catalog exists; it never dominates an experience. Three layers, and
the visitor controls the depth: (1) what this is and what I can do, (2) what
matters to my question, (3) the full detail, evidence, assumptions and method.
Safety information stays visible at every layer. Every visible element must
answer: why it exists, why here, why now, what decision it supports, and
whether something else already does its job. Never append an exhaustive index
to a designed page, never hide an old interface in an accordion, and never
move overload further down the page.

## 2. One product, four destinations

| Destination | Hub | What lives there |
| --- | --- | --- |
| Understand | `/conditions` | conditions, symptoms (`/symptoms`), assessments (`/resources/assessments-screeners`), guides (`/learn`, `/guide`) |
| Treatment | `/treatments` | medications, psychotherapies, procedures, supplements, research, comparisons (`/treatments/compare`) |
| Find care | `/find-support` | kinds of help, psychiatrists (`/psychiatrists`), online care, apps and tools (`/tools`), support lines (`/resources/support-community`) |
| Practice | `/practice` | **Discover technology** (`/practice`, `/tools/for-clinicians/**`) and **Design a practice** (`/architect` and its Blueprint) |

- The header carries exactly these four, search, and a way to urgent help.
  Search is one keystroke away everywhere (⌘K or "/").
- No role picker, no "for patients / for clinicians" split in navigation.
- Breadcrumbs start at the destination (Understand › ADHD).
- A new content collection joins a destination. It never becomes a fifth.
- Retired hubs redirect (308, `next.config.ts`): `/explore` → `/practice`,
  `/browse` → `/conditions`, `/how-it-works` → `/psychtrails`, `/for-clinicians`
  → `/practice`. Never delete an indexed URL without a redirect to its nearest
  equivalent.
- Complete browsing lives one step below a hub (topic pages, kind hubs, All
  practice software), where every item is listed and crawled; hubs do not
  repeat it.

## 3. Page patterns

Every page is one of these. A page that needs a new pattern is a product
decision, recorded here first.

**Hub.** Title, one-sentence lede, then the destination's few main routes as
typographic rows or one composed visual, with the full list (A–Z, every
family) last for completeness and crawling. Seven primary choices at most.

**Reference** (condition, medication, therapy). A title block (name, full
name, one-sentence definition, the subject's illustration), then pathway tabs
whose panels are all server-rendered. Each panel: one heading, a short
explanation, one visual built from the record, one next step. Clinical detail,
codes, evidence and sources sit at the end of the page, for the reader who
wants them. "Educational information, not a diagnosis" appears once.

**Catalog** (apps, practice software). The few options relevant to the
visitor's need, ordered by stated criteria, first; the whole catalog on
request; filters only for distinctions that change a decision. Never show 135
things because there are 135 records.

**Profile** (a product). The name, what it does, then five answers in order:
who it suits (with what it suits less), what it covers (each claim with its
qualifier: a paid add-on, a part not in our records), what it would cost this
practice (the cost engine at the practice's headcount, in one panel that stays
in view beside the title on wide screens), what to weigh before buying, and
how it fits the practice's system (integrations, what it could replace, a
link into Practice Architect). Plans, specifications, integrations, security,
alternatives, sources and the company are chapters opened on request, never a
long scroll.

**Workspace** (Practice Architect). The practice is the central object; every
decision shows its consequences across it before it is applied. Preview never
changes the practice; apply is undoable; tools are never removed without an
explicit decision.

**Article** (guides, learn). A reading measure of 60–72 characters, 18px body,
sources at the end, links into the reference where the text names a condition
or treatment.

## 4. Visual language

**Type.** Newsreader for titles that carry a page; Inter for everything people
read at length or operate. Use the roles, not ad hoc sizes:

| Role | Use | Size (fluid) |
| --- | --- | --- |
| `hp-display` | one per page: the homepage line, a reference title | 44px phone → 84px desktop |
| `hp-title` | page and panel titles | 34px → 56px |
| `hp-heading` | sections inside a page | 24px → 32px |
| `hp-lede` | the one paragraph that says what a page is | 17px → 20px |
| body | reading text | 17px, line-height 1.6, at most 72ch |
| interface | controls, lists, tables | 15–16px; never below 13px |

Hierarchy comes from type and space before borders, backgrounds or icons.
`hp-eyebrow` (small uppercase) is for rare orientation, not decoration.

**Colour.** Evergreen is identity and action. Paper and ivory are grounds; ink
is text. Botanical sage, a restrained blue (treatment), mist, stone and amber
give distinction where distinction carries meaning (a subject, a stage, a
selected state). Terracotta is reserved for urgent help and the single accent
of a composition. Each condition family has its own palette
(`src/lib/illustrations/subjects.ts`) so subjects do not all look the same.

**Surfaces.** Composition first. A card is used only for a thing a person can
pick: a product, a choice, a scenario. No cards inside cards, no row of
identical boxes where a list would read faster, one shadow level for things
that float.

**Illustration.** Original, textured, subject-specific scenes
(`docs/active/design/ILLUSTRATION.md`). A picture sets mood and recognition; it
never states or implies a clinical fact. Diagrams that do carry facts are
visual-intelligence primitives filled from records
(`docs/active/design/VISUAL_INTELLIGENCE.md`).

**Icons.** Where they speed recognition: navigation, controls, the four
destinations, practice stages. Never one per sentence or per list item.

**Motion.** Explains a change (a selection opening, a consequence lighting up,
a return restoring place). Fast (150–300ms), never decorative, always off
under reduced motion. No scroll hijacking, no loading theatre.

## 5. Not allowed

These failed in earlier iterations. Each one is a defect, whatever it looks like.

- Dashboards presented to people who came to understand something.
- Grids of small cards with truncated descriptions (an ellipsis means the
  layout is wrong, not the text).
- Coverage bars, completion percentages, scores or status dots that do not
  answer a question a person has.
- The same banner art on unrelated subjects; decorative blobs and waves
  standing in for meaning.
- Badges and chips on everything; icons beside every line; uppercase labels
  above every heading; containers inside containers.
- Large tables before anyone asked to compare. The platform matrix is an
  on-request comparison, never the default view.
- Two features that answer the same question; directories beneath
  directories; asking for something the visitor already gave.
- Placeholder or dead controls; upgrade buttons with nothing behind them;
  capabilities a product does not have.
- "AI" branding for deterministic features.
- Marketing language inside tools, and the phrases enforced by
  `tests/unit/editorial-voice.test.ts` ("unlock your potential", "navigate your
  journey", "seamlessly", "transform your practice", "everything you need in
  one place" and the rest).
- Explaining what the interface visibly does; repeating a disclaimer after
  every section; introductions that restate the title.

Do not fix overload by shrinking type or folding everything into accordions.
Remove what does not earn its place, then reconsider the experience.

## 6. Truth and trust

- Clinical claims carry sources, review dates and the review state the record
  actually has. Never imply a review, reviewer, endorsement or consensus that
  does not exist. Automated reviewers are never described as clinicians.
- Review attribution comes from one model (`src/domains/review/attribution.ts`):
  the HeyPsych Medical Review Board's review, with its date, and a person only
  when the record's id is on the board's roster. Board review and individual
  attribution are separate facts; legacy metadata gaps never downgrade a real
  board review. New consequential clinical wording goes to the board as a
  short review package; formatting, metadata and presentation changes do not.
- Order and search position never imply that one treatment is clinically
  better. Where a page shows "usual first choices", it names the guideline,
  population and jurisdiction behind them (`src/domains/treatments/first-choices.ts`).
- A use is something a record says a treatment is for. A condition the record
  only warns about (a caution, a boxed-warning population, a side effect)
  lives in `indications.cautions` and is never shown as a use or puts a
  treatment on that condition's page. "FDA-approved" appears only where the
  record flags the approval; "only X" only when no other record lists it.
- Comparisons set figures side by side only when they are stated the same
  way, say a shared safety fact once, and name no winner, by kind of practice
  or otherwise. Written comparisons never carry prices of their own.
- "Our reviewers" names no one: say whose notes they are (HeyPsych's), unless
  a person on the board's roster did the review.
- Unknown is never zero, never "unsupported", never "no". Partial is never
  full. Prevalence is not personal probability; association is not cause.
  Quantities keep their population, timeframe and comparator.
- Diagnostic codes come from `src/domains/conditions/classification.ts`;
  practice money from `src/domains/practice-economics`; product prices from the
  cost engine. Nothing recalculates them elsewhere.
- No paid placement in lists, comparisons, search or Practice Architect.
  Sponsorship appears only in units marked "Sponsored".
- No language model at runtime, no generated answers, no chatbot (D-017).
- Urgent help is reachable from every page without a question, an account or
  a payment.
- Privacy: no health details in URLs or analytics, no session replay, no
  retargeting, nothing collected before it is needed. Saved work stays in the
  visitor's browser unless they choose otherwise, and can be cleared.

## 7. Engineering for the next release

After 1.0, HeyPsych evolves through focused, continuous releases, not redesign
cycles. Every new capability strengthens an existing experience or is a
genuinely necessary new one; every new entity is reusable; every abstraction
justifies its upkeep; every release keeps the next one quick.

- One record per fact, rendered everywhere it applies. A correction lands in
  one file and propagates.
- Server components by default; client code only where interaction needs it.
  Advanced visualisation loads on demand.
- Illustrations are static files, sized, lazy below the fold; no image or text
  generation at request time.
- Business logic lives in `src/domains/**`, never in presentation components.
- Every indexable page sets its own canonical. Every production deploy is
  checked by the integrity workflow (`docs/active/RELEASING.md`).
- New abstractions, dependencies and infrastructure need a demonstrated need.
  Small commits; documentation ships with the code it describes.

## 8. The five-second test

On every major screen a first-time visitor can tell, within five seconds:
where they are, what they can do, what deserves attention, what to do next,
and how to go deeper. If a paragraph is needed to explain the interface,
change the interface. Passing tests is evidence of behaviour, not of quality:
look at the rendered page at 390, 768, 1280 and 1440 pixels before calling a
visual change done.
