/**
 * Lane colors. A product keeps its color for the whole session, including
 * while a change is previewed, so the eye can follow it as the practice
 * reorganizes. Muted, distinguishable, AA against white for text use.
 */
export const LANE_PALETTE = ["#2F4C59", "#3D6B57", "#8A6326", "#6B4F7A", "#8A4F3D", "#4F5D66", "#5C6B2E"] as const;

export function assignLaneColors(previous: Record<string, string>, slugs: string[]): Record<string, string> {
  const next: Record<string, string> = {};
  const used = new Set<string>();
  for (const slug of slugs) {
    if (previous[slug]) {
      next[slug] = previous[slug];
      used.add(previous[slug]);
    }
  }
  let i = 0;
  for (const slug of slugs) {
    if (next[slug]) continue;
    while (used.has(LANE_PALETTE[i % LANE_PALETTE.length]) && i < LANE_PALETTE.length * 2) i++;
    next[slug] = LANE_PALETTE[i % LANE_PALETTE.length];
    used.add(next[slug]);
    i++;
  }
  // Keep colors of products that left, so a preview can show them leaving.
  for (const [slug, color] of Object.entries(previous)) if (!next[slug]) next[slug] = color;
  return next;
}
