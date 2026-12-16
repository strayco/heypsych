/**
 * Scenarios side by side: the practice as planned beside the versions of it
 * being considered, row by row, in the terms a practice's books use.
 *
 * Every value is read from the derived practice model (economics engine,
 * cost engine) and the practice's answers; nothing is computed here but
 * the wording. A value that is not known says so; it is never zero.
 */

import { clinicianPayCents, firstYearOperatingCash, formatDollars, formatPercent, formatSessions } from "@/domains/practice-economics";
import type { PracticeAnswers } from "./answers";
import type { PracticeSnapshot } from "./consequences";
import { plural } from "./language";

export interface ScenarioColumn {
  snapshot: PracticeSnapshot;
  answers: PracticeAnswers;
}

export type RowGroup = "choice" | "capacity" | "year" | "start" | "tools";

export interface ComparisonRow {
  id: string;
  group: RowGroup;
  label: string;
  /** One sentence on what the row means, for the definitions. */
  meaning: string;
  values: string[];
  /** Raw numbers, where the row is a number, so differences can be marked. */
  numbers: (number | null)[];
  /** Whether a higher number is better for the practice; null when it is neither. */
  higherIsBetter: boolean | null;
  emphasis?: boolean;
}

export const GROUP_TITLES: Record<RowGroup, string> = {
  choice: "This part of the work",
  capacity: "Capacity",
  year: "A year at a full caseload",
  start: "Opening and the first year",
  tools: "What runs it",
};

const money = (c: number | null) => (c === null ? "Not known" : formatDollars(c));

export function compareScenarios(columns: ScenarioColumn[]): ComparisonRow[] {
  const figs = columns.map((c) => c.answers.figures);
  const rows: ComparisonRow[] = [];
  const row = (
    id: string,
    group: RowGroup,
    label: string,
    meaning: string,
    read: (c: ScenarioColumn, i: number) => { value: string; number: number | null },
    higherIsBetter: boolean | null,
    emphasis = false
  ) => {
    const cells = columns.map(read);
    rows.push({ id, group, label, meaning, values: cells.map((x) => x.value), numbers: cells.map((x) => x.number), higherIsBetter, emphasis });
  };
  const num = (v: number | null, fmt: (n: number) => string) => ({ value: v === null ? "Not known" : fmt(v), number: v });
  // A prescribing practice's money waits for its own visits and fees; only what runs it is compared until then.
  const withheld = columns.some((c) => c.answers.withheld);
  if (withheld) return toolRows(columns);

  row("booked", "capacity", "Sessions booked a week", "At a full caseload, across every clinician.", (c) => num(c.answers.capacity?.bookedPerWeek ?? null, formatSessions), true);
  row("held", "capacity", "Sessions held a week", "Booked sessions less those missed (no-shows and late cancellations).", (c) => num(c.answers.capacity?.perWeek ?? null, formatSessions), true);

  row("billed", "year", "Billed", "Every held session at your fee, or at the insurer’s allowed rate for insured sessions.", (_, i) => num(figs[i]?.annual.billedCents ?? null, formatDollars), true);
  row("collected", "year", "Collected", "What is actually paid, after the share that is never collected.", (_, i) => num(figs[i]?.annual.collectedCents ?? null, formatDollars), true);
  if (figs.some((f) => (f?.annual.lateFeeCents ?? 0) > 0)) {
    row("late", "year", "Late-cancellation fees", "Fees collected for missed sessions.", (_, i) => num(figs[i]?.annual.lateFeeCents ?? null, formatDollars), true);
  }
  row("revenue", "year", "Revenue", "Collected plus late-cancellation fees.", (_, i) => num(figs[i]?.annual.revenueCents ?? null, formatDollars), true, true);
  if (figs.some((f) => f && clinicianPayCents(f) > 0)) {
    row("clinician-pay", "year", "Pay to other clinicians", "What associates are paid: their share, per-session pay or salary.", (_, i) => num(figs[i] ? clinicianPayCents(figs[i]!) : null, formatDollars), false);
  }
  row(
    "other-costs",
    "year",
    "Other operating costs",
    "Software at each tool’s lowest published plan, rent, insurance, marketing, billing and card fees: the costs entered or given as examples.",
    (_, i) => num(figs[i] ? figs[i]!.annual.totalExpensesCents - clinicianPayCents(figs[i]!) : null, formatDollars),
    false
  );
  // A cost nobody has entered is not zero: it is named here, and profit is labelled as before it.
  const notEntered = columns.map((c) => c.answers.certainty.excluded.map((x) => x.label));
  const anyNotEntered = notEntered.some((l) => l.length > 0);
  if (anyNotEntered) {
    row("not-entered", "year", "Costs not entered", "Not known, so not in the figures below. Enter them to count them.", (_, i) => ({ value: notEntered[i].length ? `Not known: ${notEntered[i].join(", ").toLowerCase()}` : "None", number: null }), null);
  }
  row(
    "profit",
    "year",
    anyNotEntered ? "Operating profit, before costs not entered" : "Operating profit",
    "What is left for the owner, before the owner’s income tax, self-employment tax and any benefits they buy themselves.",
    (_, i) => num(figs[i]?.annual.operatingProfitCents ?? null, formatDollars),
    true,
    true
  );
  row("margin", "year", "Operating margin", "Operating profit as a share of revenue.", (_, i) => num(figs[i]?.annual.operatingMargin ?? null, (v) => formatPercent(v)), true);

  const opening = columns.some((c) => (c.answers.runway?.totalCents ?? 0) > 0);
  if (opening) {
    row("first-year", "start", "Operating cash, first 12 months", "While the caseload fills: cash in minus costs, before the owner is paid and before setup costs.", (_, i) => num(figs[i] ? firstYearOperatingCash(figs[i]!) : null, formatDollars), true);
    row("to-open", "start", "Cash to open", "Setup costs, the shortfall while the caseload fills, and a reserve of fixed costs.", (c) => num(c.answers.runway?.totalCents ?? null, formatDollars), false);
    row(
      "repaid",
      "start",
      "Setup costs repaid by",
      "The first month cumulative operating cash covers the setup costs.",
      (c) => {
        const m = c.answers.runway?.paybackMonth ?? null;
        return { value: c.answers.runway ? (m === null ? "Not in 2 years" : `Month ${m}`) : "Not known", number: m };
      },
      false
    );
  }
  row(
    "break-even",
    "start",
    "Breaks even at",
    "Held sessions a week that cover every cost at this mix of fees and pay.",
    (_, i) => {
      const be = figs[i]?.breakEven.sessionsPerWeek ?? null;
      const share = figs[i]?.breakEven.shareOfCapacity ?? null;
      return { value: figs[i] ? (be === null ? "Never" : `${formatSessions(be)} a week${share !== null ? ` (${formatPercent(share)})` : ""}`) : "Not known", number: be };
    },
    false
  );
  if (columns.some((c) => c.answers.salary)) {
    row(
      "salary-level",
      "start",
      "Draws level with your job",
      "The month the practice has paid back its setup costs and every month of the salary given up, before tax and benefits.",
      (c) => {
        const s = c.answers.salary;
        return { value: s ? (s.levelMonth === null ? "Not in 2 years" : `Month ${s.levelMonth}`) : "No salary entered", number: s?.levelMonth ?? null };
      },
      false,
      true
    );
    row(
      "salary-savings",
      "start",
      "Savings to keep your salary",
      "The most you would be behind your job along the way, plus the reserve.",
      (c) => num(c.answers.salary?.savingsNeededCents ?? null, formatDollars),
      false
    );
  }

  rows.push(...toolRows(columns));
  return rows;
}

/** What runs each version: software at its range of plans, the tools, and work no tool covers. */
function toolRows(columns: ScenarioColumn[]): ComparisonRow[] {
  const rows: ComparisonRow[] = [];
  const row = (id: string, group: RowGroup, label: string, meaning: string, read: (c: ScenarioColumn) => { value: string; number: number | null }, higherIsBetter: boolean | null) => {
    const cells = columns.map(read);
    rows.push({ id, group, label, meaning, values: cells.map((x) => x.value), numbers: cells.map((x) => x.number), higherIsBetter });
  };
  row(
    "software",
    "tools",
    "Software a month",
    "From each tool’s lowest published plan to its highest, at this headcount. Plans differ in what they include, and which plan this work needs is not in HeyPsych’s records; the figures above use the lowest. A tool without a published price is unknown, never free.",
    (c) => {
      const low = c.answers.software.knownMonthlyCents;
      const high = c.answers.software.knownMaxMonthlyCents;
      const range = high > low ? `${formatDollars(low)} to ${formatDollars(high)}` : formatDollars(low);
      // A range is not marked better or worse: ranges that overlap do not order.
      return { value: `${range}${c.answers.software.unpriced ? ` + ${plural(c.answers.software.unpriced, "unpriced tool")}` : ""}`, number: c.answers.software.unpriced || high > low ? null : low };
    },
    false
  );
  row("tools", "tools", "Tools", "The products that run the practice.", (c) => ({ value: c.answers.roster.map((t) => t.name).join(", ") || "None chosen", number: c.answers.roster.length }), null);
  row(
    "uncovered",
    "tools",
    "Work not covered",
    "Work the practice needs that, by HeyPsych’s records, no tool here does in whole or in part.",
    (c) => {
      const items = [...c.answers.open.map((o) => o.name), ...c.answers.gaps.flatMap((g) => g.parts)];
      return { value: items.length ? items.join(", ") : "None", number: items.length };
    },
    false
  );
  return rows;
}

/** Whether two numbers differ enough to mark. */
export function differs(a: number | null, b: number | null): boolean {
  if (a === null || b === null) return a !== b;
  return Math.abs(a - b) > Math.max(0.05, Math.abs(a) * 0.001);
}

export { money as formatMoneyOrUnknown };
