/**
 * Editorial independence.
 *
 * Commercial relationships never buy a place in HeyPsych's lists,
 * comparisons, search results or Practice Architect, and never buy a review,
 * score or label. Sponsorship exists only as a unit marked "Sponsored", kept
 * apart from those (see /about/sponsorship-policy). This test fails if
 * shipped copy promises otherwise: a paid "featured" placement in listings,
 * priority, ranking help, sponsored search positions, or paid tiers on the
 * vendor corrections page.
 */

import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(__dirname, "../..");

/** Promises a commercial relationship must never make. */
const FORBIDDEN: RegExp[] = [
  /featured\s+(in\s+)?(category\s+)?listings?/i,
  /featured\s+placement/i,
  /priority\s+(in|placement|ranking|listing)/i,
  /(boost|improve|raise)\s+(your\s+)?(rank|ranking|position|placement)/i,
  /rank\s+higher/i,
  /sponsored\s+positions?\s+(with)?in\s+(the\s+)?search/i,
  /pay(ing)?\s+(to|for)\s+(rank|placement|a\s+better)/i,
  /top\s+placement/i,
];

function files(dir: string): string[] {
  const out: string[] = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) {
      if (e.name === "__tests__" || e.name === "node_modules") continue;
      out.push(...files(full));
    } else if (/\.(tsx?|mdx?|json)$/.test(e.name)) out.push(full);
  }
  return out;
}

describe("editorial independence", () => {
  it("no shipped page or component promises paid placement, ranking or labels", () => {
    const hits: string[] = [];
    for (const dir of ["src/app", "src/components", "src/lib/config"]) {
      for (const f of files(path.join(ROOT, dir))) {
        const text = fs.readFileSync(f, "utf8");
        for (const re of FORBIDDEN) {
          const m = text.match(re);
          // A sentence that says sponsorship cannot do something is the policy, not a promise.
          if (m) {
            const at = text.indexOf(m[0]);
            const around = text.slice(Math.max(0, at - 160), at + m[0].length + 40).toLowerCase();
            if (/(never|cannot|can't|not|no one|doesn't|does not)\b/.test(around)) continue;
            hits.push(`${path.relative(ROOT, f)}: "${m[0]}"`);
          }
        }
      }
    }
    expect(hits).toEqual([]);
  });

  it("the vendor corrections page sells nothing", () => {
    const page = fs.readFileSync(path.join(ROOT, "src/app/tools/claim/page.tsx"), "utf8");
    expect(page).not.toMatch(/\$\d[\d,]*\s*\/\s*(mo|month|yr|year)/i);
    expect(page).not.toMatch(/\b(premium|verified)\s+tier/i);
  });
});
