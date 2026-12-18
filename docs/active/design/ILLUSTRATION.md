# HeyPsych Illustration

Status: **Active** (HeyPsych 1.0, December 2026). Governs every picture
on the public site. Brand colour and type are in [`BRAND.md`](./BRAND.md);
where this file and the product constitution (`docs/active/PRODUCT.md`)
disagree, the constitution wins.

## 1. The language

Textured editorial scenes: calm landscapes, gardens, rooms and objects drawn
as layered organic planes. Each plane carries a soft tonal gradient, so a hill
is lighter at its crest and a leaf at its tip. Depth comes from overlapping
planes and atmospheric perspective: far shapes are paler and bluer, near
shapes are richer and darker. A gentle paper grain sits over the whole scene,
large planes have a slightly hand-cut edge, and a few fine light lines add
detail: leaf veins, ripples, a highlight along a lock of hair, the crest of
a hill.

The palette is restrained and natural: deep forest, sage, teal-blue, sky,
a coral-terracotta sun, peach, cream and mist. Terracotta stays the single
warm accent of a composition.

**Subject identity.** Every condition and condition family has its own
composition, motif and dominant hue, taken from its palette in
`src/lib/illustrations/subjects.ts`. ADHD, depression, anxiety, OCD, bipolar
disorder and autism are six different pictures, never one wave in six
colours:

| Subject | Motif | Hue |
| --- | --- | --- |
| ADHD | a calm profile facing a point of focus, a checklist and calendar drifting | blue-grey |
| depression | first light lifting behind misty hills, a young plant | slate and peach |
| anxiety | a breeze through tall grass, birds settling on a branch | fresh green |
| OCD | an open archway in a soft tiled wall, a path beyond | lavender |
| bipolar disorder | sun and moon in one twilight sky over gentle waves | indigo and gold |
| autism | a garden of distinct plants, each with its own pattern | ochre |
| PTSD | a sheltered cove of calm water | deep teal |

The families (psychotic, eating, sleep, substance use, personality, dementia,
somatic, dissociative, sexual health, behavioural) follow the same rule.
Their motifs are in the registry's alt text.

Kinds of picture:

| Kind | Where | Source |
| --- | --- | --- |
| Scenes (1200 × 900) | the four destinations, condition, family and treatment openings, Psychtrails, learn, errors, the social image | `public/illustrations/*.svg`, registered in `src/lib/illustrations/registry.ts` |
| Vignettes (600 × 480) | Practice Architect stages | `public/illustrations/stage-*.svg` |
| Band (1600 × 600) | the Practice Architect feature panel | `public/illustrations/practice-architect.svg` |
| Reference banners | section openings that have no scene | `src/components/illustrations/Waves.tsx`, drawn from the page's slug |
| Product monograms | anywhere a product appears | `src/components/catalog/ProductChip.tsx` |

## 2. Truthfulness

- A picture never states or implies a clinical fact. Condition, family and
  treatment pictures are metaphors chosen for mood and recognition (a
  landscape, a garden, a room, an object), never a symptom, a brain, a drug or
  a person with a diagnosis.
- Scenes carry mood and orientation (understanding, a path, a lighthouse for
  finding care), not information. Facts are in words, with sources.
- **Never drawn:** brains, pills, capsules, syringes or medical equipment;
  symptoms acted out; sad or distressed faces; rain clouds over heads; broken
  glass; tangled-yarn clichés; and never a puzzle piece for autism. A motif
  that could read as a symptom is replaced, and the alt text says what is
  actually drawn.
- People appear only as calm, non-specific figures, in profile or at a
  distance, in stylised non-naturalistic tones (cream, warm clay, sage, soft
  blue). They never show a specific age, body, ethnicity or condition that a
  reader could take as "what this looks like".
- No real people, places, products or logos are drawn, and no brand marks:
  a payment card carries no network symbol, a laptop no maker's mark. Vendor
  logos are not used (see BRAND.md section 6).

## 3. Palette, canvases and composition

- Colours come from the brand families and the subject palettes only. Each
  picture declares its dominant ground in the registry (`ground`), so a
  component can sit it on a matching tile without a hard edge.
- Canvases: scenes are `viewBox="0 0 1200 900"`, full-bleed with no
  transparent edges. Stage vignettes are `0 0 600 480` on soft ivory
  (`#F4EFE5`), with a tinted halo and a contact shadow so they read as small
  tiles. The Practice Architect band is `0 0 1600 600`, mostly deep evergreen
  and calm on the left so white text can sit there.
- The subject sits in the right ~60% of a scene, with room around it, so that
  16:9, 4:3, 1:1 and 3:4 crops all keep it. Its position is recorded as
  `focus` (a CSS `object-position`, for example `"60% 48%"`).
- Components crop with `object-cover` and `object-position: focus`, and fade
  wide crops with a mask. They never stretch a picture.

## 4. Registry and metadata

Every picture has, in `src/lib/illustrations/registry.ts`:

| Field | Meaning |
| --- | --- |
| `id` | stable id components refer to (`understand`, `condition-adhd`, `stage-care`, …) |
| `src` | public path with a version query (`?v=20261217`), bumped when the drawing changes |
| `width`, `height` | intrinsic size: 1200 × 900 unless the entry says otherwise |
| `alt` | a plain description of what is drawn, for when the picture carries meaning |
| `subjects` | what it is for |
| `ground` | its dominant background colour |
| `focus` | CSS `object-position` that keeps the subject in frame when cropped |
| `license` | `Original HeyPsych artwork` |

`<Illustration id="…" />` (`src/components/illustrations/Illustration.tsx`)
renders it with `next/image`. It is decorative (`alt=""`) unless the caller
passes `meaningful`, in which case the registry's alt text is used.

## 5. Making and checking artwork

- Artwork is made upstream and committed as static SVG. Nothing is generated
  at request time, and the product calls no image-generation or model API
  (D-017; `tests/unit/native-runtime.test.ts`).
- **Technique.** Hand-authored SVG:
  - Shapes are organic béziers with integer coordinates.
  - Tone within a shape comes from linear or radial gradients.
  - Each file has exactly one shared grain: a `fractalNoise` feTurbulence
    (base frequency about 0.28, three octaves) mapped by two colour matrices
    into light flecks and fainter dark specks, drawn as a full-canvas rect at
    opacity 0.15–0.26. Use less on dark or very light scenes.
  - Large planes may take a hand-cut edge: a low-frequency feTurbulence
    driving an feDisplacementMap of about 6 units.
  - Fine details are light strokes of 2–2.5 units.
  - Repeated parts (leaves, blades, petals) are `<use>` references.
  - No embedded rasters, text, fonts, external references or scripts.
  - Keep each file under about 40 KB.
- **Check before it ships.** Render in Chromium, which is what most visitors
  see:

  ```bash
  node scripts/brand/render-illustrations.mjs check <outDir> [id…]
  node scripts/brand/render-illustrations.mjs sheet <out.png> [id…] [--before <dir>]
  ```

  `check` writes the drawing at full size and its 16:9, 1:1 and 3:4 crops at
  the registry's focus beside a 360px tile. Look at both images. The subject
  must survive every crop, and the picture must stay legible at 360px with
  the grain receding rather than turning muddy. `sheet` makes a contact sheet,
  optionally before and after.
- To add or replace a picture: draw it to sections 1–3 and save it as
  `public/illustrations/<id>.svg`. Then add or update its registry entry (alt,
  ground, focus, size if not 1200 × 900), bump the version, run the check, and
  use it by id.
- Licence: original HeyPsych artwork, owned by HeyPsych. Third-party artwork
  is not used unless its licence is recorded next to its registry entry.

## 6. Retired

The isometric Worlds dioramas and objects are deleted (`src/components/home/worlds/`, and the old
`ConditionExperience`, `TreatmentExperience` and `TreatmentObjects` components that used them). No
public page draws isometric art. The Practice Architect office primitives
(`src/app/architect/_components/world/primitives.tsx`, `object-art.tsx`, `RoomShell.tsx`) are no longer
rendered and can be removed with their registry tests in a later cleanup.
