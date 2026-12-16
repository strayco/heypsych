# HeyPsych Illustration

Status: **Active** (Visual Renaissance, December 2026). Governs every picture
on the public site. Brand colour and type are in [`BRAND.md`](./BRAND.md).

## 1. The language

Flat botanical scenes: calm people, paths, hills, leaves, water and light,
drawn as layered vector shapes in the brand palette with no outlines,
gradients, shadows or textures. Shapes are soft and organic; figures are
seen in profile or from a distance, never with a specific face, age, body,
skin or condition that a reader could take as "what this looks like".

Three kinds of picture, each with a job:

| Kind | Where | Source |
| --- | --- | --- |
| Scenes | homepage pathways, empty and error states, the social image | `public/illustrations/*.svg`, registered in `src/lib/illustrations/registry.ts` |
| Reference banners | condition, treatment and section openings | `src/components/illustrations/Waves.tsx`, drawn from the page's slug |
| Product monograms | anywhere a product appears | `src/components/catalog/ProductChip.tsx` |

## 2. Truthfulness

- A picture never claims a clinical fact. Banners on condition and treatment
  pages are abstract waves tinted by subject area, so nothing depicts a
  symptom, a brain, a drug or a person with a diagnosis.
- Scenes carry mood and orientation (understanding, a path, a lighthouse for
  finding care), not information. Facts are in words, with sources.
- No real people, places, products or logos are drawn. Vendor logos are not
  used (see BRAND.md section 6).

## 3. Palette and composition

- Colours come from the brand families only (evergreen, botanical sage,
  ivory, terracotta, restrained blue, mist). Each scene declares its dominant
  ground in the registry (`ground`) so a component can sit it on a matching
  tile without a hard edge.
- Scenes are drawn at 560 × 420 with the subject in the right two thirds,
  leaving clear space on the left for words; components crop with
  `object-position` and fade wide crops with a mask, never by stretching.
- Banners hang from the top-right of a page header and stay below the text;
  on a phone they are shorter and lighter so they never sit under words.

## 4. Registry and metadata

Every scene has, in `src/lib/illustrations/registry.ts`:

| Field | Meaning |
| --- | --- |
| `id` | stable id components refer to (`understand`, `treatment-path`, `find-care`, `professional-tools`, `learn`, `not-found`) |
| `src` | public path with a version query, bumped when the drawing changes |
| `width`, `height` | intrinsic size (560 × 420) |
| `alt` | a plain description for when the picture carries meaning |
| `subjects` | what it is for |
| `ground` | its dominant background colour |
| `license` | `Original HeyPsych artwork` |

`<Illustration id="…" />` (`src/components/illustrations/Illustration.tsx`)
renders it with `next/image`, decorative (`alt=""`) unless the
caller passes `meaningful`, in which case the registry's alt text is used.

## 5. Making and adding artwork

- Artwork is made upstream (by hand or with tools, then redrawn and checked
  against these rules) and committed as static SVG. Nothing is generated at
  request time; no image-generation or model API is called by the product
  (D-017; `tests/unit/native-runtime.test.ts`).
- To add a scene: draw it to sections 1–3, keep the file small (flat paths,
  no embedded rasters or fonts), place it in `public/illustrations/`, add one
  entry to the registry, and use it by id. A replacement is one file and one
  version bump.
- Licence: original HeyPsych artwork, owned by HeyPsych. Third-party artwork
  is not used unless its licence is recorded next to its registry entry.

## 6. Retired

The isometric Worlds dioramas and objects are deleted (`src/components/home/worlds/`, and the old
`ConditionExperience`, `TreatmentExperience` and `TreatmentObjects` components that used them). No
public page draws isometric art. The Practice Architect office primitives
(`src/app/architect/_components/world/primitives.tsx`, `object-art.tsx`, `RoomShell.tsx`) are no longer
rendered and can be removed with their registry tests in a later cleanup.
