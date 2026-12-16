/**
 * HeyPsych illustration registry.
 *
 * Every artwork has a stable id, its file, size, alternative text, the
 * subjects it is for and its licence. All are original HeyPsych artwork,
 * drawn as flat vector scenes in the brand palette (see
 * docs/active/design/ILLUSTRATION.md), shipped as static SVG and never
 * generated at runtime. To add one: draw it to the principles, place it in
 * public/illustrations, and register it here; components refer to ids, so a
 * replacement is one file and one line.
 */

export type IllustrationId = "understand" | "treatment-path" | "find-care" | "professional-tools" | "learn" | "not-found";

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
  /** Dominant colours, for placing it on a matching ground. */
  ground: string;
  license: "Original HeyPsych artwork";
}

const V = "20261216";
const asset = (id: IllustrationId, alt: string, subjects: string[], ground: string): IllustrationAsset => ({
  id,
  src: `/illustrations/${id}.svg?v=${V}`,
  width: 560,
  height: 420,
  alt,
  subjects,
  ground,
  license: "Original HeyPsych artwork",
});

export const ILLUSTRATIONS: Record<IllustrationId, IllustrationAsset> = {
  understand: asset("understand", "A person in calm profile, hair flowing into the landscape, a low sun behind", ["conditions", "symptoms", "understanding"], "#F4EFE5"),
  "treatment-path": asset("treatment-path", "A path winding through green hills toward a rising sun", ["treatment", "therapy", "medication"], "#E3ECF4"),
  "find-care": asset("find-care", "A lighthouse on a green headland casting a warm beam over the sea", ["care", "support", "crisis"], "#F8E6DA"),
  "professional-tools": asset("professional-tools", "A laptop showing a checklist on a desk, with a plant and a cup", ["practice software", "workflows", "clinicians"], "#E3EEEA"),
  learn: asset("learn", "An open book with leaves growing from its pages", ["learn", "guides", "reference"], "#F5ECDA"),
  "not-found": asset("not-found", "A path dividing at a signpost among hills", ["not found", "errors"], "#E3ECF4"),
};
