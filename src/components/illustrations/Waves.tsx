/**
 * The reference banner: layered bands rising to the right, in the palette
 * of a subject area. Drawn from a seed (the page's slug), so each topic has
 * its own quiet variation, the same on every visit, with no picture that
 * could misrepresent a condition. Purely decorative.
 */

export type WaveTone = "sage" | "sky" | "mist" | "terracotta" | "ochre";

const PALETTES: Record<WaveTone, [string, string, string, string]> = {
  sage: ["#E1EEDE", "#C3DDBE", "#8FBA9C", "#5F9677"],
  sky: ["#E0E8F1", "#C0D1E2", "#9AB4CF", "#8FBA9C"],
  mist: ["#ECEBF5", "#DBDAEC", "#C0BEDC", "#9AB4CF"],
  terracotta: ["#F6E1D7", "#ECC2AF", "#DFA085", "#C0D1E2"],
  ochre: ["#F5EAD3", "#EBD5A9", "#DDBB7B", "#8FBA9C"],
};

const CATEGORY_TONE: Record<string, WaveTone> = {
  "mood-depression": "sky",
  "anxiety-fear": "sage",
  "attention-learning": "sky",
  "trauma-stress": "terracotta",
  "obsessive-compulsive": "mist",
  "eating-body-image": "terracotta",
  "psychotic-disorders": "mist",
  "personality-disorders": "mist",
  "substance-use-disorders": "ochre",
  "autism-development": "sage",
  "dementia-memory": "ochre",
  "behavioral-disorders": "terracotta",
  "sleep-disorders": "mist",
  "sexual-health": "terracotta",
  "dissociative-disorders": "mist",
  "somatic-health-anxiety": "sage",
  medication: "sky",
  therapy: "sage",
  interventional: "mist",
  supplement: "ochre",
  alternative: "sage",
  investigational: "mist",
};

export function toneFor(key: string | undefined | null): WaveTone {
  return (key && CATEGORY_TONE[key]) || "sage";
}

function rand(seed: string) {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

/**
 * One band hanging from the top edge: its lower edge is a smooth wave that
 * runs deeper toward the right, so the bands gather in the top-right corner
 * and thin out to the left, leaving the words their space.
 */
function band(r: () => number, depthLeft: number, depthRight: number, width = 800): string {
  const pts = 5;
  const ys = Array.from({ length: pts + 1 }, (_, i) => depthLeft + ((depthRight - depthLeft) * i) / pts + (r() - 0.5) * 30);
  let d = `M0 0 L0 ${Math.max(0, ys[0]).toFixed(1)}`;
  for (let i = 0; i < pts; i++) {
    const x0 = (width * i) / pts;
    const x1 = (width * (i + 1)) / pts;
    const cx = (x0 + x1) / 2;
    d += ` C${cx.toFixed(1)} ${ys[i].toFixed(1)} ${cx.toFixed(1)} ${ys[i + 1].toFixed(1)} ${x1.toFixed(1)} ${ys[i + 1].toFixed(1)}`;
  }
  return `${d} L${width} 0 Z`;
}

export function Waves({ tone, seed, className }: { tone: WaveTone; seed: string; className?: string }) {
  const r = rand(seed);
  const c = PALETTES[tone];
  return (
    <svg aria-hidden="true" focusable="false" viewBox="0 0 800 300" preserveAspectRatio="xMaxYMin slice" className={className}>
      <path d={band(r, 40, 290)} fill={c[0]} />
      <path d={band(r, 10, 230)} fill={c[1]} />
      <path d={band(r, -30, 170)} fill={c[2]} opacity="0.9" />
      <path d={band(r, -70, 110)} fill={c[3]} opacity="0.6" />
    </svg>
  );
}
