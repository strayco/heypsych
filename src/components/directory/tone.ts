/**
 * Colour for structure in the reference directory.
 *
 * A subject area keeps one tone everywhere it appears (its hub tile, its
 * page banner, the condition pages inside it), using the same palette as
 * the generated wave banners (`toneFor` in Waves). Class names are written
 * out in full so Tailwind can see them.
 */

import type { WaveTone } from "@/components/illustrations/Waves";

export interface ToneStyle {
  /** A quiet ground for a tile or panel. */
  ground: string;
  /** A slightly deeper ground, for hover or a selected state. */
  groundHover: string;
  /** Text that names the area on its ground (AA on `ground`). */
  ink: string;
  /** A small marker: dots, rules. */
  dot: string;
  /** A hairline ring in the area's colour. */
  ring: string;
}

export const TONE_STYLE: Record<WaveTone, ToneStyle> = {
  sage: {
    ground: "bg-botanical-50",
    groundHover: "hover:bg-botanical-100",
    ink: "text-botanical-800",
    dot: "bg-botanical-500",
    ring: "ring-botanical-200",
  },
  sky: {
    ground: "bg-sky-50",
    groundHover: "hover:bg-sky-100",
    ink: "text-sky-800",
    dot: "bg-sky-500",
    ring: "ring-sky-200",
  },
  mist: {
    ground: "bg-mist-50",
    groundHover: "hover:bg-mist-100",
    ink: "text-mist-800",
    dot: "bg-mist-500",
    ring: "ring-mist-200",
  },
  terracotta: {
    ground: "bg-terracotta-50",
    groundHover: "hover:bg-terracotta-100",
    ink: "text-terracotta-800",
    dot: "bg-terracotta-400",
    ring: "ring-terracotta-200",
  },
  ochre: {
    ground: "bg-caution-50",
    groundHover: "hover:bg-caution-100",
    ink: "text-caution-800",
    dot: "bg-caution-400",
    ring: "ring-caution-200",
  },
};
