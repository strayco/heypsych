/**
 * Comparing practice software, need by need: the vocabulary and the rules.
 *
 * Pure and safe to import in the browser (no catalog, no engine). The
 * server builds each product's facts from its record (`./compare.ts`); this
 * file turns them into what a comparison shows: for every need, what each
 * product's record says, in a status vocabulary that never collapses —
 * included, partly, add-on, via integration, on certain plans, documented as
 * unavailable, or not in our records / not verified. Unknown is never "no";
 * partial is never full; how many needs a product covers is never a score.
 */

/** What a record says about one need, or one part of it. */
export type CoverageStatus = "included" | "partly" | "add-on" | "integration" | "plans" | "unavailable" | "unknown";

/** A part of the work as one record states it. "unverified": listed by the vendor, not confirmed (EPCS). */
export type PartStatus = "included" | "partly" | "add-on" | "integration" | "plans" | "unavailable" | "unverified";

export const STATUS_LABEL: Record<CoverageStatus, string> = {
  included: "Included",
  partly: "Partly",
  "add-on": "Add-on",
  integration: "Via integration",
  plans: "On certain plans",
  unavailable: "Documented as unavailable",
  unknown: "Not in our records",
};

/** One sentence per status, for the legend. */
export const STATUS_MEANING: Record<CoverageStatus, string> = {
  included: "The record lists every part of this work as included.",
  partly: "The record lists some parts of it, or a limited version.",
  "add-on": "Offered for an extra charge.",
  integration: "Through a connected product rather than built in.",
  plans: "Only on some plans.",
  unavailable: "The vendor documents that it does not offer it.",
  unknown: "Nothing in HeyPsych’s records either way. Not the same as no.",
};

/** A need and its parts, as the comparison reads them (from the atlas). */
export interface NeedDef {
  id: string;
  title: string;
  domain: string;
  domainTitle: string;
  parts: { id: string; name: string }[];
}

/** One product's facts, from its record, worked out on the server. */
export interface CompareFacts {
  slug: string;
  name: string;
  href: string;
  /** What kind of software it is ("EHR and practice management"). */
  kind: string;
  /** Each part of the work its record mentions, by capability id. Absent: not in the record. */
  parts: Record<string, PartStatus>;
  /** The cost engine's monthly figure at 1…N clinicians, formatted; index 0 is one clinician. */
  prices: PriceCell[];
  freePlan: boolean;
  trialDays: number;
  /** Add-ons the record lists, in the vendor's words. */
  addOns: { label: string; price: string | null }[];
  baa: { state: "yes" | "no" | "unknown" | "na"; source: { url: string; date: string | null; status: string | null } | null };
  /** EPCS claimed by the vendor: always shown as requiring verification. */
  epcsClaimed: boolean;
  /** Our reviewers' first note on who it suits. */
  suits: { label: string; note: string } | null;
  pricesChecked: string | null;
}

export interface PriceCell {
  /** "$74.90", "$49–$99", "Free–$39", "By quote", the vendor's words, or "Not published". */
  text: string;
  /** "a month" when the text is the engine's figure; null otherwise. */
  unit: string | null;
  quote: boolean;
  /** The vendor's own words, shown when the engine has no figure. */
  words: boolean;
}

export interface NeedCell {
  status: CoverageStatus;
  /** Part names the record lists as included. */
  listed: string[];
  /** Part names in a limited version. */
  limited: string[];
  addOn: string[];
  integration: string[];
  plans: string[];
  unavailable: string[];
  /** Listed by the vendor but not verified (EPCS). */
  unverified: string[];
  /** Not in the record either way. */
  missing: string[];
}

/** The need's status for a product, from its parts. All parts included is "included"; anything less never is. */
export function needCell(need: NeedDef, parts: Record<string, PartStatus>): NeedCell {
  const cell: NeedCell = { status: "unknown", listed: [], limited: [], addOn: [], integration: [], plans: [], unavailable: [], unverified: [], missing: [] };
  for (const p of need.parts) {
    const s = parts[p.id];
    if (s === "included") cell.listed.push(p.name);
    else if (s === "partly") cell.limited.push(p.name);
    else if (s === "add-on") cell.addOn.push(p.name);
    else if (s === "integration") cell.integration.push(p.name);
    else if (s === "plans") cell.plans.push(p.name);
    else if (s === "unavailable") cell.unavailable.push(p.name);
    else if (s === "unverified") cell.unverified.push(p.name);
    else cell.missing.push(p.name);
  }
  const n = need.parts.length;
  if (n > 0 && cell.listed.length === n) cell.status = "included";
  else if (cell.listed.length > 0 || cell.limited.length > 0) cell.status = "partly";
  else if (cell.addOn.length > 0) cell.status = "add-on";
  else if (cell.plans.length > 0) cell.status = "plans";
  else if (cell.integration.length > 0) cell.status = "integration";
  else if (cell.unavailable.length === n && n > 0) cell.status = "unavailable";
  else cell.status = "unknown";
  return cell;
}

/** "Clinical documentation" reads "clinical documentation" mid-sentence; "EHR and clinical record" and "EPCS" keep their capitals. */
function soft(name: string): string {
  return name.length > 1 && name[1] === name[1].toLowerCase() ? name[0].toLowerCase() + name.slice(1) : name;
}

/** The words under a status: which parts, said plainly. Empty when the status says it all. */
export function cellDetail(cell: NeedCell, need: NeedDef): string[] {
  const several = need.parts.length > 1;
  if (cell.status === "included" && several) return [];
  const list = (xs: string[]) => xs.map(soft).join(", ");
  const lines: string[] = [];
  if (several && cell.listed.length) lines.push(`Includes ${list(cell.listed)}`);
  if (cell.limited.length) lines.push(`Limited version: ${list(cell.limited)}`);
  if (several && cell.addOn.length) lines.push(`Add-on: ${list(cell.addOn)}`);
  if (several && cell.plans.length) lines.push(`On some plans: ${list(cell.plans)}`);
  if (several && cell.integration.length) lines.push(`Via integration: ${list(cell.integration)}`);
  if (cell.unverified.length) lines.push(`${cell.unverified.join(", ")} listed by the vendor, not verified`);
  if (cell.missing.length && cell.status !== "unknown") lines.push(`Not in our records: ${list(cell.missing)}`);
  return lines;
}

function sameCell(a: NeedCell, b: NeedCell): boolean {
  const key = (c: NeedCell) => JSON.stringify([c.status, c.listed, c.limited, c.addOn, c.integration, c.plans, c.unavailable, c.unverified]);
  return key(a) === key(b);
}

export interface NeedRow {
  need: NeedDef;
  cells: NeedCell[];
}

export interface Comparison {
  /** Needs where the records differ, the need the visitor came from first. */
  differs: NeedRow[];
  /** Needs where every record says the same and at least one lists it. */
  same: NeedRow[];
  /** Needs none of the records lists: work that would still need another product or a manual routine. */
  noneLists: NeedDef[];
  /** For two products: what the second's record lists that the first's does not, and the reverse. */
  switching: { from: string; to: string; gains: string[]; loses: string[] } | null;
}

const rank: Record<CoverageStatus, number> = { included: 6, partly: 5, plans: 4, "add-on": 3, integration: 2, unavailable: 1, unknown: 0 };

export function compareNeeds(needs: NeedDef[], products: CompareFacts[], focus?: string | null): Comparison {
  const rows: NeedRow[] = needs.filter((n) => n.parts.length > 0).map((need) => ({ need, cells: products.map((p) => needCell(need, p.parts)) }));
  const differs: NeedRow[] = [];
  const same: NeedRow[] = [];
  const noneLists: NeedDef[] = [];
  for (const row of rows) {
    if (row.cells.every((c) => c.status === "unknown")) noneLists.push(row.need);
    else if (row.cells.every((c) => sameCell(c, row.cells[0]))) same.push(row);
    else differs.push(row);
  }
  if (focus) {
    const i = differs.findIndex((r) => r.need.id === focus);
    if (i > 0) differs.unshift(...differs.splice(i, 1));
  }
  let switching: Comparison["switching"] = null;
  if (products.length === 2) {
    const [a, b] = products;
    const gains: string[] = [];
    const loses: string[] = [];
    for (const row of rows) {
      const [ca, cb] = row.cells;
      if (rank[cb.status] > rank[ca.status] && (cb.status === "included" || cb.status === "partly")) gains.push(row.need.title);
      if (rank[ca.status] > rank[cb.status] && (ca.status === "included" || ca.status === "partly")) loses.push(row.need.title);
    }
    switching = { from: a.name, to: b.name, gains, loses };
  }
  return { differs, same, noneLists, switching };
}

/** The price cell at a headcount (1-based), clamped to what was worked out. */
export function priceAt(facts: Pick<CompareFacts, "prices">, clinicians: number): PriceCell {
  const i = Math.min(Math.max(clinicians, 1), facts.prices.length) - 1;
  return facts.prices[i];
}
