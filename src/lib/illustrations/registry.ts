/**
 * HeyPsych illustration registry.
 *
 * Every artwork has a stable id, its file, size, alternative text, the
 * subjects it is for, the colour of its ground, where its subject sits (so a
 * component can crop it to any shape without cutting the subject off) and its
 * licence. All are original HeyPsych artwork made upstream and shipped as
 * static files (docs/active/design/ILLUSTRATION.md); nothing is generated at
 * request time. Components refer to ids, so a redraw is one file and one
 * version bump here.
 */

export type IllustrationId =
  // The four destinations, the Practice Architect feature, learning, errors.
  | "understand"
  | "treatment-path"
  | "find-care"
  | "professional-tools"
  | "practice-architect"
  | "learn"
  | "psychtrails"
  | "not-found"
  // Flagship conditions.
  | "condition-adhd"
  | "condition-depression"
  | "condition-bipolar"
  | "condition-anxiety"
  | "condition-ocd"
  | "condition-ptsd"
  | "condition-autism"
  // Condition families without a flagship of their own.
  | "family-psychotic"
  | "family-eating"
  | "family-sleep"
  | "family-substance"
  | "family-personality"
  | "family-dementia"
  | "family-somatic"
  | "family-dissociative"
  | "family-sexual-health"
  | "family-behavioral"
  // Kinds of treatment.
  | "treatment-medication"
  | "treatment-therapy"
  | "treatment-procedures"
  | "treatment-complementary"
  // Practice stages (object vignettes) and the practice room.
  | "stage-access"
  | "stage-intake"
  | "stage-care"
  | "stage-payment"
  | "stage-operations"
  | "practice-room";

export interface IllustrationAsset {
  id: IllustrationId;
  /** Public path, versioned so a redraw replaces cached copies. */
  src: string;
  width: number;
  height: number;
  /** For when the image carries meaning; decorative uses render alt="". */
  alt: string;
  /** What the artwork is used for. */
  subjects: string[];
  /** Its dominant background colour, for placing it on a matching ground. */
  ground: string;
  /** CSS object-position that keeps the subject in frame when cropped. */
  focus: string;
  license: "Original HeyPsych artwork";
}

type Entry = Omit<IllustrationAsset, "id" | "license" | "src" | "width" | "height" | "focus"> & {
  /** File in public/illustrations; defaults to `<id>.svg`. */
  file?: string;
  width?: number;
  height?: number;
  focus?: string;
  version?: string;
};

const V = "20261217";

/**
 * Scenes are 1200 x 900 unless an entry says otherwise (the stage vignettes
 * are 600 x 480, the Practice Architect band 1600 x 600). `focus` is where the
 * subject sits, for object-position when a component crops. `file` lets an id
 * point at another drawing; bump `version` (or V) whenever a drawing changes.
 */
const ENTRIES: Record<IllustrationId, Entry> = {
  understand: { alt: "A person in calm profile, hair flowing into the landscape, a low sun behind", subjects: ["conditions", "symptoms", "understanding"], ground: "#F4EFE5", focus: "60% 48%" },
  "treatment-path": { alt: "A path winding through green hills toward a rising sun", subjects: ["treatment", "therapy", "medication"], ground: "#E3ECF4", focus: "62% 62%" },
  "find-care": { alt: "A lighthouse on a green headland casting a warm beam over the sea", subjects: ["care", "support", "crisis"], ground: "#F8E6DA", focus: "72% 45%" },
  "professional-tools": { alt: "A laptop showing a checklist on a desk, with a plant and a cup", subjects: ["practice software", "workflows", "clinicians"], ground: "#E3EEEA", focus: "58% 55%" },
  "practice-architect": { alt: "Botanical leaves beside the fine drafted outline of a floor plan, on deep evergreen", subjects: ["practice architect", "planning"], ground: "#17432F", width: 1600, height: 600, focus: "76% 50%" },
  learn: { alt: "An open book with leaves growing from its pages", subjects: ["learn", "guides", "reference"], ground: "#F5ECDA", focus: "58% 55%" },
  psychtrails: { alt: "Trail markers along a mountain path at first light, the sun rising in the pass", subjects: ["psychtrails", "practice", "scenarios"], ground: "#E3ECF4", focus: "60% 58%" },
  "not-found": { alt: "A path dividing at a signpost among hills", subjects: ["not found", "errors"], ground: "#E3ECF4", focus: "56% 62%" },

  "condition-adhd": { alt: "A person in calm profile facing a bright point framed by focus marks, with a checklist and a calendar drifting among flowing ribbons", subjects: ["ADHD", "attention"], ground: "#E8EEF2", focus: "60% 45%" },
  "condition-depression": { alt: "First light lifting behind quiet, misty hills, a young plant opening in the foreground", subjects: ["depression", "low mood"], ground: "#E6E9EF", focus: "68% 60%" },
  "condition-bipolar": { alt: "Sun and moon in one twilight sky, both reflected in gentle waves", subjects: ["bipolar disorder", "mood episodes"], ground: "#ECE8F2", focus: "60% 45%" },
  "condition-anxiety": { alt: "A breeze moving through tall grass while three birds settle on a branch", subjects: ["anxiety", "panic", "worry"], ground: "#EAF0EA", focus: "72% 45%" },
  "condition-ocd": { alt: "An open arched doorway in a tiled wall, with warm light and a path into the hills beyond", subjects: ["OCD", "obsessions", "compulsions"], ground: "#EEEAF3", focus: "58% 55%" },
  "condition-ptsd": { alt: "A sheltered cove of calm water inside a ring of rocks, a small boat resting there while waves stay out at sea", subjects: ["PTSD", "trauma"], ground: "#E7EEEC", focus: "58% 60%" },
  "condition-autism": { alt: "A garden of distinct plants, each with its own pattern, growing side by side under a warm sun", subjects: ["autism", "development"], ground: "#F1EEE4", focus: "62% 60%" },

  "family-psychotic": { alt: "A still lake mirroring soft clouds and a line of trees", subjects: ["psychosis", "schizophrenia"], ground: "#E9ECF2", focus: "60% 50%" },
  "family-eating": { alt: "A flowering branch reaching across a warm morning sky", subjects: ["eating disorders", "body image"], ground: "#F6ECE2", focus: "66% 45%" },
  "family-sleep": { alt: "A crescent moon and stars over sleeping hills, one small house with a lit window", subjects: ["sleep", "insomnia"], ground: "#2F3660", focus: "62% 50%" },
  "family-substance": { alt: "Stepping stones crossing a stream toward a green bank and trees", subjects: ["substance use", "recovery"], ground: "#E7EEE6", focus: "60% 58%" },
  "family-personality": { alt: "One broad tree whose branches reach in many directions, its crown in many shades of green", subjects: ["personality disorders"], ground: "#F0ECE3", focus: "62% 45%" },
  "family-dementia": { alt: "Lanterns lighting a winding garden path at dusk", subjects: ["dementia", "memory"], ground: "#F2EDE4", focus: "58% 62%" },
  "family-somatic": { alt: "Smooth stones balanced in a small cairn beside a calm pool in rosy morning light", subjects: ["somatic symptoms", "health anxiety"], ground: "#F3EAE5", focus: "64% 58%" },
  "family-dissociative": { alt: "A pine forest emerging from morning mist as the sun breaks through", subjects: ["dissociation"], ground: "#ECEEF0", focus: "62% 55%" },
  "family-sexual-health": { alt: "Two leaves turning toward each other on one stem, a rose bud between them", subjects: ["sexual health"], ground: "#F5E9E6", focus: "60% 45%" },
  "family-behavioral": { alt: "A kite rising over a green field on a breezy day, its string leading down to the grass", subjects: ["behaviour", "children"], ground: "#EEF1E6", focus: "64% 40%" },

  "treatment-medication": { alt: "A row of young plants at successive stages of growth, from seed to leaf, in soft morning light", subjects: ["medication"], ground: "#E3ECF4", focus: "64% 58%" },
  "treatment-therapy": { alt: "Two armchairs facing each other by a bright window, a small plant on the table between them", subjects: ["psychotherapy"], ground: "#F3EBE2", focus: "50% 60%" },
  "treatment-procedures": { alt: "Rings of light spreading across a still lake at dusk", subjects: ["TMS", "ECT", "procedures"], ground: "#E6E9F1", focus: "60% 60%" },
  "treatment-complementary": { alt: "Potted herbs and a jar of water with a sprig of leaves on a sunlit windowsill", subjects: ["supplements", "complementary"], ground: "#EEF2E5", focus: "55% 55%" },

  "stage-access": { alt: "A laptop open to a booking page with one time chosen", subjects: ["access", "scheduling"], ground: "#F4EFE5", width: 600, height: 480, focus: "50% 50%" },
  "stage-intake": { alt: "A clipboard with a checked form and a pen", subjects: ["intake", "forms"], ground: "#F4EFE5", width: 600, height: 480, focus: "50% 50%" },
  "stage-care": { alt: "An armchair with a cushion beside a potted plant", subjects: ["care", "sessions"], ground: "#F4EFE5", width: 600, height: 480, focus: "50% 50%" },
  "stage-payment": { alt: "A payment card resting on a receipt", subjects: ["payment", "billing"], ground: "#F4EFE5", width: 600, height: 480, focus: "50% 50%" },
  "stage-operations": { alt: "A calendar page with marked days and a small set of keys", subjects: ["operations"], ground: "#F4EFE5", width: 600, height: 480, focus: "50% 50%" },
  "practice-room": { alt: "A calm consulting room in soft window light: an armchair, a tall plant, a framed landscape and a side table", subjects: ["practice", "care setting"], ground: "#F3EEE4", focus: "58% 52%" },
};

export const ILLUSTRATIONS = Object.fromEntries(
  (Object.keys(ENTRIES) as IllustrationId[]).map((id) => {
    const e = ENTRIES[id];
    const asset: IllustrationAsset = {
      id,
      src: `/illustrations/${e.file ?? `${id}.svg`}?v=${e.version ?? V}`,
      width: e.width ?? 1200,
      height: e.height ?? 900,
      alt: e.alt,
      subjects: e.subjects,
      ground: e.ground,
      focus: e.focus ?? "65% 50%",
      license: "Original HeyPsych artwork",
    };
    return [id, asset];
  }),
) as Record<IllustrationId, IllustrationAsset>;
