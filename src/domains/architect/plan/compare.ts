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

  row("booked", "capacity", "Sessions booked a week", "At a full caseload, across every clinician.", (c) => num(c.answers.capacity?.bookedPerWeek ?? null, formatSessions), true);
  row("held", "capacity", "Sessions held a week", "Booked sessions less those missed (no-shows and late cancellations).", (c) => num(c.answers.capacity?.perWeek ?? null, formatSessions), true);

  row("billed", "year", "Billed at your fees", "Every held session at its fee or insurance rate.", (_, i) => num(figs[i]?.annual.billedCents ?? null, formatDollars), true);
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
    "Software, rent, staff, insurance, marketing, billing and card fees. Costs not entered are left out, never counted as zero.",
    (_, i) => num(figs[i] ? figs[i]!.annual.totalExpensesCents - clinicianPayCents(figs[i]!) : null, formatDollars),
    false
  );
  row("profit", "year", "Operating profit", "What is left for the owner, before the owner’s income and self-employment tax and any benefits they buy themselves.", (_, i) => num(figs[i]?.annual.operatingProfitCents ?? null, formatDollars), true, true);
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
      "salary",
      "start",
      "Pays a month of your salary from",
      "The first month operating cash reaches a month of the salary you entered.",
      (c) => {
        const s = c.answers.salary;
        return { value: s ? (s.matchMonth === null ? "Not in 2 years" : `Month ${s.matchMonth}`) : "No salary entered", number: s?.matchMonth ?? null };
      },
      false
    );
  }

  row(
    "software",
    "tools",
    "Software a month",
    "Published prices at this practice’s headcount. A tool without one is counted as unknown, never free.",
    (c) => ({ value: `${formatDollars(c.answers.software.knownMonthlyCents)}${c.answers.software.unpriced ? ` + ${plural(c.answers.software.unpriced, "unpriced tool")}` : ""}`, number: c.answers.software.unpriced ? null : c.answers.software.knownMonthlyCents }),
    false
  );
  row("tools", "tools", "Tools", "The products that run the practice.", (c) => ({ value: c.answers.roster.map((t) => t.name).join(", ") || "None chosen", number: c.answers.roster.length }), null);
  row(
    "uncovered",
    "tools",
    "Work not covered",
    "Work the practice needs that no tool here does, in whole or in part.",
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
