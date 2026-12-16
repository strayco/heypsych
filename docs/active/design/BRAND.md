# HeyPsych Brand

Status: **Active** (Visual Renaissance, December 2026). The single reference
for the HeyPsych mark, colour, type, motion and brand assets. Illustration
rules live in [`ILLUSTRATION.md`](./ILLUSTRATION.md). The isometric Worlds art
bible ([`HOMEPAGE_WORLDS_ART_BIBLE.md`](./HOMEPAGE_WORLDS_ART_BIBLE.md)) is
retired for public pages; it still describes the Practice Architect office
scene code until that is removed.

## 1. The mark

Two leaves from one root: a smaller botanical-sage leaf on the left and a
taller evergreen leaf on the right. Two things growing from the same place
(understanding and care, the person and the practice), drawn as flat
vectors, never cropped from a raster.

| Leaf | Colour | Path (64-unit box) |
| --- | --- | --- |
| Left | sage `#8AB98C` | `LEAF_PATHS.sage` |
| Right | evergreen `#1E5640` | `LEAF_PATHS.evergreen` |

- **Source of truth:** `src/components/brand/Wordmark.tsx` (`LEAF_PATHS`,
  `BRAND_COLORS`, `BrandMark`, `Wordmark`). Every file in section 7 is
  rendered from it. Never redraw the leaves by hand elsewhere.
- **Tones:** `color` (on paper or white), `reverse` (on evergreen or dark:
  the evergreen leaf turns pale sage `#E4EEDF`), `mono` (charcoal ink, for
  one-colour print), `mono-reverse` (white).
- **No outline, gradient or shadow.** Two filled shapes only.
- **Legibility:** checked at 16, 24, 32 and 64 px on paper, white and a dark
  browser tab. `favicon.svg` switches the evergreen leaf to pale sage under
  `prefers-color-scheme: dark`, so the mark never disappears on a dark tab.

### Wordmark

Mark + "HeyPsych" in Newsreader at weight 600, optical size 36, tracking
−0.02em. The mark is 1.18 × the name's size with a gap of 0.22 ×, the
leaves' root sitting on the baseline. In the interface use `<Wordmark />`
(header 23, footer 24 with `tone="reverse"`).

`public/logo*.svg` are the same lockup with the name **outlined to paths**,
so it renders identically where the font is not installed (press, partners,
documents, email clients that allow SVG).

### Clear space and misuse

- Keep clear space of at least half the mark's height on every side.
- Do not recolour the leaves outside the four tones, rotate, outline, add
  effects, separate the leaves, or set the name in another face.
- Place the colour mark on paper, ivory or white; the reverse mark on
  evergreen-900 or darker. Never on terracotta, sky or a photograph.

## 2. Colour

Defined once in `src/app/globals.css` (`--hp-*` roles and the Tailwind
`--color-*` scales). Tailwind's default palette names and the legacy
shadcn names resolve into this palette, so older components inherit it.

### Families

| Family | Anchor | Role |
| --- | --- | --- |
| Evergreen | `evergreen-700` `#1E5640` | the brand; primary actions, links, the Architect band, the footer (`evergreen-900`) |
| Botanical sage | `botanical-500` `#5A8F58` | growth and understanding; "covered" states, the Understand pathway |
| Soft ivory | `ivory` `#F4EFE5`, `ivory-deep` `#ECE4D3` | grounds for quiet bands, tiles and the software bar |
| Warm white (paper) | `paper` / `canvas` `#FBF9F4` | the page |
| Charcoal ink | `ink` `#1F2522` | text |
| Muted terracotta | `terracotta-400` `#CF8063`, `-500` `#B9654A` | warmth and attention: the crisis line, the headline underline, the Architect call to action |
| Restrained blue | `sky-600` `#466585` (`treatment` `#557A9F`) | treatment, and consequences ("what changes if…") |
| Mist | `mist-500` `#7C79A6` | a quiet complement for professional and software surfaces |

### Roles

| Role | Token | Value |
| --- | --- | --- |
| Page | `canvas` | `#FBF9F4` |
| Card | `surface` | `#FFFFFF` |
| Grouped surface | `surface-grouped` | `#F4EFE5` |
| Text | `label-primary` | `#1F2522` |
| Secondary text | `label-secondary` | `#4D5550` |
| Tertiary text | `label-tertiary` | `#686F6A` |
| Hairline | `separator-opaque` | `#E2DBCC` |
| Accent | `accent` | `#24614A` |
| Positive | `positive` | `#4A7848` |
| Caution | `caution` | `#A98243` |
| Negative | `negative` | `#B9654A` |
| Treatment | `treatment` | `#557A9F` |
| Tools | `tools` | `#4D8173` |

- Colour carries meaning, not decoration: a tint says which part of the work
  or which kind of thing you are looking at (see the pathway tiles, the
  Architect decision tiles, the reference banners).
- No arbitrary hex values in class names, no gradients, glass or neon. Depth
  comes from the warm shadow scale (`shadow-subtle` … `shadow-floating`).

## 3. Type

| Use | Face | How |
| --- | --- | --- |
| Display, titles, headings, wordmark | Newsreader (variable, opsz 6–72) | every `h1`/`h2`; the role classes below |
| Interface and body | Inter | default `font-sans` |

Both load once in `src/components/brand/fonts.ts`. Headings opt out of the
serif with `data-heading="sans"`.

| Role class | Use |
| --- | --- |
| `hp-display` | at most one per page: the homepage line, a reference title |
| `hp-title` | page and panel titles |
| `hp-heading` | section headings inside a page |
| `hp-eyebrow` | a quiet uppercase label above a title, only where it orients |
| `hp-lede` | the one paragraph that says what a page is |

Numbers that matter (money, sessions, months) are set in Newsreader with
`tabular-nums`; their explanation sits directly under them in Inter.

## 4. Motion

Purposeful and short: `hp-rise` (520 ms, arrivals), `hp-fade` (280 ms,
overlays), `hp-panel-in` (300 ms, a panel opened by a selection). Motion marks
a selection, a context change or an arrival, never decoration. Every class is
switched off under `prefers-reduced-motion`; smooth scrolling falls back to
an instant jump there too.

## 5. Interface conventions

- **Primary action:** evergreen capsule (`bg-evergreen-800`, `<Button
  variant="primary">`). One per view.
- **Secondary action:** white capsule with a hairline ring.
- **Selection:** a 2px evergreen ring and, where a panel opens below, a notch
  pointing at it (Explore atlas, Architect stages).
- **Section openings:** `src/components/brand/PageIntro.tsx`: title, lede and
  a quiet parametric wave banner (`src/components/illustrations/Waves.tsx`),
  tinted by the section. No isometric objects.
- **Not used:** ruled spreadsheet rows as a layout, stacks of identical white
  cards, badges for decoration, giant hypothetical figures as a centerpiece,
  invented scores or completion percentages, admin-style sidebars.

## 6. Logos of other companies

Vendor logos are not shown. Products appear as a typographic monogram
(`src/components/catalog/ProductChip.tsx`), tinted deterministically from the
product's slug, until a logo has a documented licence or permission.

## 7. Assets

| File | Size | Purpose |
| --- | --- | --- |
| `public/favicon.ico` | 16, 32, 48 | legacy browsers, `/favicon.ico` requests |
| `public/favicon.svg` | vector | browser tabs (dark-tab variant built in) |
| `public/favicon-{16,32,48,96,192}x….png` | as named | tabs; Google Search (a multiple of 48px) |
| `public/apple-touch-icon.png` | 180 | iOS home screen (mark at 62% on ivory) |
| `public/android-chrome-{192,512}x….png` | as named | Android / PWA (mark at 58%, maskable-safe) |
| `public/logo.svg` | 293 × 64 | horizontal logo, outlined |
| `public/logo-reverse.svg` | 293 × 64 | on evergreen or dark |
| `public/logo-mono.svg`, `logo-mono-reverse.svg` | 293 × 64 | one-colour print and documents |
| `public/logo-mark.svg`, `logo-mark-reverse.svg` | 64 × 64 | standalone symbol |
| `public/images/logo.png` | 512 × 512 | **Organization logo** for structured data (square, on white) |
| `public/images/logo-wordmark.png` | 616 × 134 | wordmark raster (email header, exports) |
| `public/images/og/heypsych.png` | 1200 × 630 | default social image for every page |

Wiring:

- Icons, manifest, theme colour (`#FBF9F4`): `src/app/layout.tsx`,
  `public/site.webmanifest`. The `?v=` tag on icon URLs is bumped whenever the
  icon files change.
- Structured-data logo: always `${SITE_CONFIG.url}/images/logo.png`
  (`src/lib/seo/config.ts`).
- Social image: every `openGraph`/`twitter` block names
  `/images/og/heypsych.png` unless the page supplies its own.
- Printed decisions (`Print the decision` in Practice Architect) carry the
  wordmark and the paper palette.

`tests/e2e/brand.spec.ts` checks that every asset resolves and that pages
declare the icon set, theme colour, social image and canonical logo.

## 8. Regenerating assets

After a `next build` (the scripts read the bundled Newsreader and Inter
files from `.next/static`):

```bash
node scripts/brand/render-assets.mjs
node scripts/brand/render-og.mjs understand
```

`render-assets.mjs` measures the wordmark's glyph positions in Chromium (so
kerning matches the live lockup), outlines it with fontTools
(`scripts/brand/outline-wordmark.py`, brotli shim in `scripts/brand/shim`)
and writes every file in section 7 except the social image.
`render-og.mjs` composes the social image from the outlined logo, the
headline and an original illustration (`public/illustrations/<id>.svg`).

Then run the brand audit: no arbitrary hex classes
(`grep -rnE -e '-\[#[0-9A-Fa-f]{3,6}\]' src` returns nothing), no gradients
(`bg-gradient-to|bg-linear-to|bg-clip-text`), and `tests/e2e/brand.spec.ts`.
