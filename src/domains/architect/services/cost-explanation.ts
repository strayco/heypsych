/**
 * Native explanations for software cost changes.
 *
 * "Why did software go up?" is answered from the two cost summaries
 * themselves: which products changed, by how much, and on what pricing
 * basis. No prose is generated beyond fixed templates over those facts.
 */

import type { ProjectCostLine, ProjectCostSummary } from "./project-summary-service";

export type CostChangeKind = "added" | "removed" | "repriced";

export interface CostChangeLine {
  productSlug: string;
  productName: string;
  kind: CostChangeKind;
  /** Monthly cents before/after; null = no published price. */
  beforeCents: number | null;
  afterCents: number | null;
  /** Null when either side has no published price. */
  deltaCents: number | null;
  /** How the vendor prices it, in plain words. */
  basisText: string;
  /** YYYY-MM-DD when HeyPsych checked the price, if ever. */
  priceCheckedOn?: string;
}

export interface CostChangeExplanation {
  /** Change in the known monthly total. */
  deltaKnownCents: number;
  /** Changed products, largest known change first. */
  lines: CostChangeLine[];
  /** Products whose price did not change (e.g. flat-priced tools when headcount moves). */
  unchanged: string[];
  /** One plain sentence built from the lines. */
  summary: string;
}

const BASIS_TEXT: Record<string, string> = {
  "per-provider-month": "per clinician",
  "per-provider-year": "per clinician, billed yearly",
  "per-practice-month": "per practice",
  "per-practice-year": "per practice, billed yearly",
  "per-location-month": "per location",
  "per-location-year": "per location, billed yearly",
  "per-encounter": "per session",
  "per-transaction": "per transaction",
  "percentage-collections": "a share of collections",
  "flat-monthly": "flat monthly",
  "flat-annual": "flat yearly",
  "custom-quote": "by quote",
  freemium: "free plan",
  free: "free",
  unknown: "price not published",
};

export function basisText(basis: string): string {
  return BASIS_TEXT[basis] ?? basis.replace(/-/g, " ");
}

function price(line: ProjectCostLine | undefined): number | null {
  if (!line || line.requiresQuote) return null;
  return line.monthlyCents;
}

function money(cents: number) {
  return `$${Math.round(Math.abs(cents) / 100).toLocaleString("en-US")}`;
}

export function explainCostChange(
  before: ProjectCostSummary,
  after: ProjectCostSummary,
  context: { headcountBefore?: number; headcountAfter?: number; priceCheckedOn?: (slug: string) => string | undefined } = {}
): CostChangeExplanation {
  const b = new Map(before.lines.map((l) => [l.productSlug, l]));
  const a = new Map(after.lines.map((l) => [l.productSlug, l]));
  const slugs = [...new Set([...b.keys(), ...a.keys()])].sort();
  const lines: CostChangeLine[] = [];
  const unchanged: string[] = [];

  for (const slug of slugs) {
    const lb = b.get(slug);
    const la = a.get(slug);
    const kind: CostChangeKind | null = !lb ? "added" : !la ? "removed" : null;
    const pb = price(lb);
    const pa = price(la);
    if (!kind && pb === pa) {
      unchanged.push((la ?? lb)!.productName);
      continue;
    }
    const ref = (la ?? lb)!;
    lines.push({
      productSlug: slug,
      productName: ref.productName,
      kind: kind ?? "repriced",
      beforeCents: lb ? pb : null,
      afterCents: la ? pa : null,
      deltaCents: kind === "added" ? pa : kind === "removed" ? (pb === null ? null : -pb) : pb !== null && pa !== null ? pa - pb : null,
      basisText: basisText(ref.basis),
      priceCheckedOn: context.priceCheckedOn?.(slug),
    });
  }
  lines.sort((x, y) => Math.abs(y.deltaCents ?? 0) - Math.abs(x.deltaCents ?? 0) || x.productName.localeCompare(y.productName));

  const deltaKnownCents = after.knownMonthlyCents - before.knownMonthlyCents;
  const { headcountBefore: hb, headcountAfter: ha } = context;
  const headcountMoved = hb !== undefined && ha !== undefined && hb !== ha;
  let lead = "";
  if (deltaKnownCents !== 0) lead = `Software ${deltaKnownCents > 0 ? "rises" : "falls"} by ${money(deltaKnownCents)} a month`;
  else if (lines.length) lead = "Software's known monthly total is unchanged";
  const repriced = lines.filter((l) => l.kind === "repriced");
  if (lead && headcountMoved && repriced.length) {
    const basis = repriced.every((l) => l.basisText === repriced[0].basisText) ? repriced[0].basisText : "by headcount";
    lead += ` because ${repriced.length === 1 ? "1 tool is" : `${repriced.length} tools are`} priced ${basis} and the model now has ${ha} ${ha === 1 ? "clinician" : "clinicians"} instead of ${hb}`;
  }
  const added = lines.filter((l) => l.kind === "added").map((l) => l.productName).sort();
  const removed = lines.filter((l) => l.kind === "removed").map((l) => l.productName).sort();
  const changes = [added.length ? `adds ${added.join(", ")}` : "", removed.length ? `drops ${removed.join(", ")}` : ""].filter(Boolean);
  const parts = [lead, changes.length ? `${lead ? "The change " : "This "}${changes.join(" and ")}` : ""].filter(Boolean);
  const unknown = lines.filter((l) => l.deltaCents === null).map((l) => l.productName);
  let summary = parts.length ? `${parts.join(". ")}.` : "No change to software.";
  if (unknown.length) summary += ` ${unknown.join(", ")} ${unknown.length === 1 ? "has" : "have"} no published price, so ${unknown.length === 1 ? "its" : "their"} cost is not in the total.`;
  if (headcountMoved && unchanged.length) summary += ` ${unchanged.join(", ")} ${unchanged.length === 1 ? "is" : "are"} not priced by headcount and did not change.`;

  return { deltaKnownCents, lines, unchanged, summary };
}
