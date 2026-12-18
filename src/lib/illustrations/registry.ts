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

const V = "20261216";

/**
 * Until a new drawing lands, an id points at the nearest existing scene
 * (`file`), so pages can be built against the final ids.
 */
const ENTRIES: Record<IllustrationId, Entry> = {
  understand: { alt: "A person in calm profile, hair flowing into the landscape, a low sun behind", subjects: ["conditions", "symptoms", "understanding"], ground: "#F4EFE5", width: 1200, height: 900, focus: "60% 48%", version: "20261217" },
  "treatment-path": { alt: "A path winding through green hills toward a rising sun", subjects: ["treatment", "therapy", "medication"], ground: "#E3ECF4", width: 1200, height: 900, focus: "62% 62%", version: "20261217" },
  "find-care": { alt: "A lighthouse on a green headland casting a warm beam over the sea", subjects: ["care", "support", "crisis"], ground: "#F8E6DA", width: 1200, height: 900, focus: "72% 45%", version: "20261217" },
  "professional-tools": { alt: "A laptop showing a checklist on a desk, with a plant and a cup", subjects: ["practice software", "workflows", "clinicians"], ground: "#E3EEEA", width: 1200, height: 900, focus: "58% 55%", version: "20261217" },
  "practice-architect": { alt: "Leaves and a drafting line over a practice plan", subjects: ["practice architect", "planning"], ground: "#17432F", width: 1600, height: 600, focus: "76% 50%", version: "20261217" },
  learn: { alt: "An open book with leaves growing from its pages", subjects: ["learn", "guides", "reference"], ground: "#F5ECDA" },
  psychtrails: { file: "treatment-path.svg", alt: "Trail markers along a mountain path at first light", subjects: ["psychtrails", "practice", "scenarios"], ground: "#E3ECF4" },
  "not-found": { alt: "A path dividing at a signpost among hills", subjects: ["not found", "errors"], ground: "#E3ECF4" },

  "condition-adhd": { alt: "A person in calm profile facing a bright point framed by focus marks, with a checklist and a calendar drifting among flowing ribbons", subjects: ["ADHD", "attention"], ground: "#E8EEF2", width: 1200, height: 900, focus: "60% 45%", version: "20261217" },
  "condition-depression": { alt: "First light lifting behind quiet, misty hills, a young plant opening in the foreground", subjects: ["depression", "low mood"], ground: "#E6E9EF", width: 1200, height: 900, focus: "68% 60%", version: "20261217" },
  "condition-bipolar": { alt: "Sun and moon in one twilight sky, both reflected in gentle waves", subjects: ["bipolar disorder", "mood episodes"], ground: "#ECE8F2", width: 1200, height: 900, focus: "60% 45%", version: "20261217" },
  "condition-anxiety": { alt: "A breeze moving through tall grass while three birds settle on a branch", subjects: ["anxiety", "panic", "worry"], ground: "#EAF0EA", width: 1200, height: 900, focus: "72% 45%", version: "20261217" },
  "condition-ocd": { alt: "An open arched doorway in a tiled wall, with warm light and a path into the hills beyond", subjects: ["OCD", "obsessions", "compulsions"], ground: "#EEEAF3", width: 1200, height: 900, focus: "58% 55%", version: "20261217" },
  "condition-ptsd": { alt: "A sheltered cove of calm water inside a ring of rocks, a small boat resting there while waves stay out at sea", subjects: ["PTSD", "trauma"], ground: "#E7EEEC", width: 1200, height: 900, focus: "58% 60%", version: "20261217" },
  "condition-autism": { alt: "A garden of distinct plants, each with its own pattern, growing side by side under a warm sun", subjects: ["autism", "development"], ground: "#F1EEE4", width: 1200, height: 900, focus: "62% 60%", version: "20261217" },

  "family-psychotic": { file: "understand.svg", alt: "A still lake reflecting a softly shifting sky", subjects: ["psychosis", "schizophrenia"], ground: "#E9ECF2" },
  "family-eating": { file: "learn.svg", alt: "A table set with a bowl, bread and fruit in morning light", subjects: ["eating disorders", "body image"], ground: "#F6ECE2" },
  "family-sleep": { file: "treatment-path.svg", alt: "A crescent moon over sleeping hills and a lit window", subjects: ["sleep", "insomnia"], ground: "#E4E6F0" },
  "family-substance": { file: "treatment-path.svg", alt: "Stepping stones crossing a stream toward a green bank", subjects: ["substance use", "recovery"], ground: "#E7EEE6" },
  "family-personality": { file: "understand.svg", alt: "A tree whose branches grow in different directions from one trunk", subjects: ["personality disorders"], ground: "#F0ECE3" },
  "family-dementia": { file: "learn.svg", alt: "An old tree with leaves drifting like pages in the wind", subjects: ["dementia", "memory"], ground: "#F2EDE4" },
  "family-somatic": { file: "understand.svg", alt: "A figure resting a hand on their chest beside a calm pool", subjects: ["somatic symptoms", "health anxiety"], ground: "#F3EAE5" },
  "family-dissociative": { file: "understand.svg", alt: "Morning mist lifting off a lake between hills", subjects: ["dissociation"], ground: "#ECEEF0" },
  "family-sexual-health": { file: "understand.svg", alt: "Two leaves turning toward each other on one stem", subjects: ["sexual health"], ground: "#F5E9E6" },
  "family-behavioral": { file: "learn.svg", alt: "A child's kite rising over a field, held by a steady hand", subjects: ["behaviour", "children"], ground: "#EEF1E6" },

  "treatment-medication": { alt: "A row of young plants at successive stages of growth, from seed to leaf, in soft morning light", subjects: ["medication"], ground: "#E3ECF4", width: 1200, height: 900, focus: "64% 58%", version: "20261217" },
  "treatment-therapy": { alt: "Two armchairs facing each other by a bright window, a small plant on the table between them", subjects: ["psychotherapy"], ground: "#F3EBE2", width: 1200, height: 900, focus: "50% 60%", version: "20261217" },
  "treatment-procedures": { alt: "Rings of light spreading across a still lake at dusk", subjects: ["TMS", "ECT", "procedures"], ground: "#E6E9F1", width: 1200, height: 900, focus: "60% 60%", version: "20261217" },
  "treatment-complementary": { alt: "Potted herbs and a jar of water with a sprig of leaves on a sunlit windowsill", subjects: ["supplements", "complementary"], ground: "#EEF2E5", width: 1200, height: 900, focus: "55% 55%", version: "20261217" },

  "stage-access": { alt: "A laptop open to a booking page with one time chosen", subjects: ["access", "scheduling"], ground: "#F4EFE5", width: 600, height: 480, focus: "50% 50%", version: "20261217" },
  "stage-intake": { alt: "A clipboard with a checked form and a pen", subjects: ["intake", "forms"], ground: "#F4EFE5", width: 600, height: 480, focus: "50% 50%", version: "20261217" },
  "stage-care": { alt: "An armchair with a cushion beside a potted plant", subjects: ["care", "sessions"], ground: "#F4EFE5", width: 600, height: 480, focus: "50% 50%", version: "20261217" },
  "stage-payment": { alt: "A payment card resting on a receipt", subjects: ["payment", "billing"], ground: "#F4EFE5", width: 600, height: 480, focus: "50% 50%", version: "20261217" },
  "stage-operations": { alt: "A calendar page with marked days and a small set of keys", subjects: ["operations"], ground: "#F4EFE5", width: 600, height: 480, focus: "50% 50%", version: "20261217" },
  "practice-room": { alt: "A calm consulting room in soft window light: an armchair, a tall plant, a framed landscape and a side table", subjects: ["practice", "care setting"], ground: "#F3EEE4", width: 1200, height: 900, focus: "58% 52%", version: "20261217" },
};

export const ILLUSTRATIONS = Object.fromEntries(
  (Object.keys(ENTRIES) as IllustrationId[]).map((id) => {
    const e = ENTRIES[id];
    const asset: IllustrationAsset = {
      id,
      src: `/illustrations/${e.file ?? `${id}.svg`}?v=${e.version ?? V}`,
      width: e.width ?? 560,
      height: e.height ?? 420,
      alt: e.alt,
      subjects: e.subjects,
      ground: e.ground,
      focus: e.focus ?? "65% 50%",
      license: "Original HeyPsych artwork",
    };
    return [id, asset];
  }),
) as Record<IllustrationId, IllustrationAsset>;
