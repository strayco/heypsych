/**
 * One cost engine (AGENTS.md, product invariants).
 *
 * Software is priced only by the cost engine
 * (src/domains/architect/engines/cost-engine.ts), and practice money only by
 * src/domains/practice-economics. This test fails if a price is multiplied or
 * divided by a headcount anywhere else in shipped source. That is how
 * parallel, inconsistent estimates start: the product page's "price ×
 * providers" and the recommender's "(typical || min || 0) × providerCount"
 * disagreed with Practice Architect, and the second priced a missing price
 * at $0.
 *
 * Extend the engine instead. `calculateProductCost(slug, metadata,
 * fingerprintForProviders(n), { plan })` prices a product, or one of its
 * published plans, at any headcount.
 */

import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(__dirname, "../..");

/** Where price-times-headcount arithmetic belongs. */
const ALLOWED = [
  "src/domains/architect/engines/cost-engine.ts",
  "src/domains/practice-economics/",
];

/** An operand that is a price: `perProviderCents`, `pricing.minPriceCents`, `tier.price_cents`. */
const PRICE = /price|cents/i;
/** An operand that is a headcount: `providers`, `providerCount`, `headcount`, `seats`, or a small whole number (× 3 clinicians). */
const HEADCOUNT = /provider|clinician|headcount|head_count|practitioner|prescriber|seat|\busers?\b|userCount|staffCount/i;
const BARE_HEADCOUNT = /^(?:n|count|(?:[2-9]|1[013-9]|[2-4]\d|50))$/;

function sourceFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === "node_modules" || entry.name === "__tests__") continue;
      out.push(...sourceFiles(full));
    } else if (/\.(ts|tsx)$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name)) {
      out.push(full);
    }
  }
  return out;
}

/** Comments out; code (and string contents) kept, line by line. */
function code(text: string): string[] {
  return text
    .replace(/\/\*[\s\S]*?\*\//g, (block) => block.replace(/[^\n]/g, " "))
    .split("\n")
    .map((line) => line.replace(/(^|[^:"'`\\])\/\/.*$/, "$1"));
}

function operandBefore(line: string, at: number): string {
  let j = at - 1;
  while (j >= 0 && /\s/.test(line[j])) j--;
  const end = j + 1;
  while (j >= 0) {
    if (line[j] === ")" || line[j] === "]") {
      let depth = 0;
      for (; j >= 0; j--) {
        if (line[j] === ")" || line[j] === "]") depth++;
        else if (line[j] === "(" || line[j] === "[") {
          depth--;
          if (depth === 0) break;
        }
      }
      j--;
    } else if (/[\w$.?!]/.test(line[j])) {
      j--;
    } else break;
  }
  return line.slice(j + 1, end);
}

function operandAfter(line: string, at: number): string {
  let j = at + 1;
  while (j < line.length && /\s/.test(line[j])) j++;
  const start = j;
  while (j < line.length) {
    if (line[j] === "(" || line[j] === "[") {
      let depth = 0;
      for (; j < line.length; j++) {
        if (line[j] === "(" || line[j] === "[") depth++;
        else if (line[j] === ")" || line[j] === "]") {
          depth--;
          if (depth === 0) break;
        }
      }
      j++;
    } else if (/[\w$.?!]/.test(line[j])) {
      j++;
    } else break;
  }
  return line.slice(start, j);
}

const isHeadcount = (operand: string) => HEADCOUNT.test(operand) || BARE_HEADCOUNT.test(operand.replace(/_/g, ""));

/** Every `price × headcount`, `headcount × price` or `price ÷ headcount` in a line. */
export function priceHeadcountArithmetic(line: string): string[] {
  const found: string[] = [];
  for (let i = 0; i < line.length; i++) {
    const op = line[i];
    if (op !== "*" && op !== "/") continue;
    // Not `**`, `*=`-free comment debris, `/*`, `*/`, `//`, a JSX closing tag or a regex/path slash.
    if (line[i + 1] === "*" || line[i - 1] === "*" || line[i + 1] === "/" || line[i - 1] === "/" || line[i + 1] === "=") continue;
    const left = operandBefore(line, i);
    const right = operandAfter(line, i);
    if (!left || !right) continue;
    const times = op === "*" && ((PRICE.test(left) && isHeadcount(right)) || (isHeadcount(left) && PRICE.test(right)));
    const per = op === "/" && PRICE.test(left) && isHeadcount(right);
    if (times || per) found.push(`${left} ${op} ${right}`);
  }
  return found;
}

describe("the detector", () => {
  it("catches the parallel estimates this test exists to stop", () => {
    for (const bad of [
      "const monthly = current?.perProviderCents != null ? current.perProviderCents * providers : null;",
      "costCents = (pricing.typicalPriceCents || pricing.minPriceCents || 0) * providerCount;",
      "estimatedMonthlyCents = (pricing.typicalPriceCents ?? pricing.minPriceCents ?? 0) * getEffectiveProviderCount(fp);",
      "const monthly3 = pricing.basis === \"per-provider-month\" ? pricing.minPriceCents * 3 : pricing.minPriceCents;",
      "const total = headcount * tier.price_cents;",
      "const perClinician = Math.round(knownMinTotalCents / providerCount);",
    ]) {
      expect(priceHeadcountArithmetic(bad), bad).not.toEqual([]);
    }
  });

  it("leaves unit conversions and arithmetic that is not about headcount alone", () => {
    for (const fine of [
      "money(cost.knownMonthlyCents * 12)",
      "setPricing(\"starting_price_cents\", Math.round(Number(v) * 100));",
      "const dollars = cents / 100;",
      "const estimate = Math.round((bucket.total * count) / Math.max(bucket.fetched, 1));",
      "p.cost * costScore(c.objectives) + p.certainty * (1 - unpriced(c.objectives.unpricedCount))",
      "<span className=\"text-label-secondary\">{line.priceDisplayText}</span>",
      "const rounded = Math.round(cents / 100_000) * 100_000;",
    ]) {
      expect(priceHeadcountArithmetic(fine), fine).toEqual([]);
    }
  });
});

describe("software is priced only by the cost engine", () => {
  const files = sourceFiles(path.join(ROOT, "src"));

  it("scans the shipped source tree", () => {
    expect(files.length).toBeGreaterThan(500);
  });

  it("no price is multiplied or divided by a headcount outside the cost engine and practice economics", () => {
    const offenders: string[] = [];
    for (const file of files) {
      const rel = path.relative(ROOT, file).split(path.sep).join("/");
      if (ALLOWED.some((allowed) => rel === allowed || (allowed.endsWith("/") && rel.startsWith(allowed)))) continue;
      code(fs.readFileSync(file, "utf8")).forEach((line, i) => {
        for (const hit of priceHeadcountArithmetic(line)) offenders.push(`${rel}:${i + 1} → ${hit}`);
      });
    }
    expect(offenders).toEqual([]);
  });

  it("the engine itself is where the arithmetic lives (the scan is not vacuous)", () => {
    const engine = code(fs.readFileSync(path.join(ROOT, "src/domains/architect/engines/cost-engine.ts"), "utf8"));
    expect(engine.flatMap(priceHeadcountArithmetic).length).toBeGreaterThan(0);
  });
});
