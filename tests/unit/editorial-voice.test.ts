/**
 * Editorial voice (docs/active/PRODUCT.md §5).
 *
 * HeyPsych speaks plainly. These phrases were the signature of generic
 * marketing copy in earlier iterations; none of them tells a reader anything.
 * This test fails if one appears in the interface or in HeyPsych's own
 * clinical and learning content. Vendor descriptions in product records are
 * the vendor's words and are corrected through the foundry, not here.
 */

import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(__dirname, "../..");

const FORBIDDEN: RegExp[] = [
  /unlock (your|the|their) (full )?potential/i,
  /navigate (your|their) (mental health )?journey/i,
  /empower(s|ing)? (your|their) (wellness|mental health|journey)/i,
  /discover a world of/i,
  /your mental health companion/i,
  /\bseamless(ly)?\b/i,
  /comprehensive solutions?/i,
  /transform your practice/i,
  /everything you need,? (all )?in one place/i,
  /take the next step (on|in) your journey/i,
  /wellness journey/i,
];

/** Hype words: banned in the interface. Clinical content may quote a person using them (a manic episode's "revolutionize finance"). */
const FORBIDDEN_IN_INTERFACE: RegExp[] = [
  /\bsupercharge\b/i,
  /\bcutting[- ]edge\b/i,
  /\bgame[- ]chang(er|ing)\b/i,
  /\brevolutioniz(e|ing)\b/i,
];

/** Where HeyPsych's own words live. */
const DIRS = ["src/app", "src/components", "src/lib/config", "data/conditions", "data/learn"];

function files(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];
  const out: string[] = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) {
      if (e.name === "__tests__" || e.name === "node_modules" || e.name === "hp-ctrl-8k3m9x") continue;
      out.push(...files(full));
    } else if (/\.(tsx?|mdx?|json)$/.test(e.name)) out.push(full);
  }
  return out;
}

describe("editorial voice", () => {
  it("no interface or clinical copy uses the banned marketing phrases", () => {
    const hits: string[] = [];
    for (const dir of DIRS) {
      for (const f of files(path.join(ROOT, dir))) {
        const text = fs.readFileSync(f, "utf8");
        const rules = dir.startsWith("src/") ? [...FORBIDDEN, ...FORBIDDEN_IN_INTERFACE] : FORBIDDEN;
        for (const re of rules) {
          const m = text.match(re);
          if (m) hits.push(`${path.relative(ROOT, f)}: "${m[0]}"`);
        }
      }
    }
    expect(hits).toEqual([]);
  });

  it("catches a planted phrase", () => {
    const planted = "Our platform helps you navigate your journey seamlessly.";
    expect(FORBIDDEN.some((re) => re.test(planted))).toBe(true);
  });
});
