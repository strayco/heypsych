/**
 * HeyPsych brand mark and wordmark
 *
 * The mark is two leaves from one root: a softer sage leaf turned outward
 * and a deep evergreen leaf rising beside it. Growth, and someone growing
 * alongside you. Each leaf is two cubic curves meeting at a point, with a
 * clean gap between the leaves at the root so the pair reads as two forms
 * from a 16px tab to a billboard. No outline, gradient, shadow or midrib:
 * nothing that disappears at favicon size.
 *
 * This file is the single source of truth for the mark. Favicons, app
 * icons, public/logo*.svg, public/images/logo*.png and the social image are
 * all rendered from these exact paths and colours by scripts/brand
 * (see docs/active/design/BRAND.md).
 */

/** The two leaves in a 64 × 64 box, centred on (32, 32). */
export const LEAF_PATHS = {
  /** The sage leaf, turned outward to the left. */
  sage: "M27.5 56.6 C13.3 53.8 5.5 41.2 6.5 21.2 C18.7 25.8 27.1 37.8 27.5 56.6 Z",
  /** The evergreen leaf, rising to the right. */
  evergreen: "M30.5 56.8 C28.3 35.8 36.9 18 54.1 7.2 C57.5 30.8 49.1 50.2 30.5 56.8 Z",
} as const;

/** Brand colours. The mark uses only these; the interface palette is in globals.css. */
export const BRAND_COLORS = {
  evergreen: "#1E5640",
  sage: "#8AB98C",
  /** The name, on light grounds. */
  ink: "#17382B",
  /** The evergreen leaf and the name on dark grounds. */
  paleSage: "#E4EEDF",
  ivory: "#F6F1E7",
  charcoal: "#1F2522",
} as const;

export type MarkTone = "color" | "reverse" | "mono" | "mono-reverse";

const TONE: Record<MarkTone, { sage: string; evergreen: string; name: string }> = {
  color: { sage: BRAND_COLORS.sage, evergreen: BRAND_COLORS.evergreen, name: BRAND_COLORS.ink },
  reverse: { sage: BRAND_COLORS.sage, evergreen: BRAND_COLORS.paleSage, name: BRAND_COLORS.paleSage },
  mono: { sage: BRAND_COLORS.ink, evergreen: BRAND_COLORS.ink, name: BRAND_COLORS.ink },
  "mono-reverse": { sage: "#FFFFFF", evergreen: "#FFFFFF", name: "#FFFFFF" },
};

export function BrandMark({ size = 28, tone = "color", className }: { size?: number; tone?: MarkTone; className?: string }) {
  const t = TONE[tone];
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" focusable="false" className={className}>
      <path fill={t.sage} d={LEAF_PATHS.sage} />
      <path fill={t.evergreen} d={LEAF_PATHS.evergreen} />
    </svg>
  );
}

interface WordmarkProps {
  /** Font size of the name in pixels; the mark scales with it. */
  size?: number;
  /** Show only the mark (tight spaces). */
  markOnly?: boolean;
  tone?: MarkTone;
  className?: string;
}

/**
 * Mark plus name. The name is Newsreader at weight 600, optical size 36,
 * tracking −0.02em. The mark is 1.18 × the name's size, so its leaves stand
 * a quarter taller than the capitals, and its root sits on the baseline.
 */
export function Wordmark({ size = 24, markOnly = false, tone = "color", className }: WordmarkProps) {
  const mark = Math.round(size * 1.18);
  return (
    <span className={`inline-flex items-center ${className ?? ""}`} style={{ gap: Math.round(size * 0.22) }}>
      <BrandMark size={mark} tone={tone} className="-mb-[0.08em] shrink-0" />
      {!markOnly && (
        <span
          className="font-display"
          style={{
            color: TONE[tone].name,
            fontSize: size,
            fontWeight: 600,
            fontVariationSettings: '"opsz" 36',
            letterSpacing: "-0.02em",
            lineHeight: 1,
          }}
        >
          HeyPsych
        </span>
      )}
    </span>
  );
}
