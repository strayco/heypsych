/**
 * The practice as a map: six branches around it (clients, care, money,
 * opening, tools, team), each with what it holds now, read from the same
 * answers the plan shows. Pure: it decides how the practice is grouped and
 * named for the map, never what anything costs or needs.
 */

import type { WorldObjectId } from "../world/object-registry";
import { STATION_OUTCOMES, type StationState } from "../world/practice-map";
import { formatDollars, formatPercent, formatSessions } from "@/domains/practice-economics";
import type { PracticeAnswers } from "./answers";
import type { PracticeChange, PracticeSnapshot } from "./consequences";
import { DELIVERY_WORDS, list, plural } from "./language";
import type { WhatIfKind } from "./what-ifs";

export type BranchId = "clients" | "care" | "money" | "opening" | "tools" | "team";

export type LeafState = "covered" | "partial" | "open" | "outside" | "fact";

export interface BranchLeaf {
  id: string;
  label: string;
  value?: string;
  state: LeafState;
}

export interface PracticeBranch {
  id: BranchId;
  title: string;
  /** One line of what the branch holds now. */
  summary: string;
  /** Parts of the practice's work in this branch, for the at-a-glance marks. */
  marks: LeafState[];
  leaves: BranchLeaf[];
}

export const BRANCH_ORDER: BranchId[] = ["clients", "care", "tools", "team", "opening", "money"];

const WORK_BRANCH: Record<WorldObjectId, BranchId> = {
  practice_sign: "clients",
  reception_calendar: "clients",
  intake_tablet: "clients",
  communication_phone: "clients",
  clinical_computer: "care",
  ai_scribe: "care",
  telehealth_display: "care",
  assessment_kit: "care",
  prescribing_station: "care",
  clinical_cabinet: "care",
  payment_terminal: "money",
  billing_ledger: "money",
  accounting_folder: "money",
  team_workspace: "team",
  insurance_frame: "opening",
};

export function branchOfWork(id: WorldObjectId): BranchId {
  return WORK_BRANCH[id];
}

/** Where a "what if" grows on the map. */
export function branchOfWhatIf(kind: WhatIfKind): BranchId {
  switch (kind) {
    case "payment":
      return "money";
    case "delivery":
    case "service":
      return "care";
    case "team":
      return "team";
    case "tools":
      return "tools";
  }
}

const leafState = (s: StationState): LeafState =>
  s === "supported" ? "covered" : s === "partial" ? "partial" : s === "open" ? "open" : "outside";

function workLeaves(snapshot: PracticeSnapshot, branch: BranchId): BranchLeaf[] {
  const names = new Map(snapshot.map.lanes.map((l) => [l.slug, l.name]));
  return snapshot.map.stations
    .filter((s) => WORK_BRANCH[s.objectId] === branch)
    .map((s) => ({
      id: `work:${s.objectId}`,
      label: s.objectId === "billing_ledger" && snapshot.project.profile.payment === "cash" ? "Clients get receipts and statements" : STATION_OUTCOMES[s.objectId],
      value: s.state === "open" ? "not covered" : s.state === "elsewhere" ? "handled elsewhere" : s.state === "external" ? "with an insurer" : s.carriers.length ? s.carriers.map((c) => names.get(c) ?? c).join(" + ") : undefined,
      state: leafState(s.state),
    }));
}

const coverage = (marks: LeafState[]) => {
  const open = marks.filter((m) => m === "open").length;
  const partial = marks.filter((m) => m === "partial").length;
  if (open) return `${open} not covered`;
  if (partial) return `all covered, ${partial} in part`;
  return "all covered";
};

export function practiceBranches(snapshot: PracticeSnapshot, answers: PracticeAnswers): PracticeBranch[] {
  const profile = snapshot.project.profile;
  const a = snapshot.model.assumptions;
  const f = answers.figures;
  const opening = profile.stage === "new" || profile.stage === undefined;

  const clients = workLeaves(snapshot, "clients");
  const care = workLeaves(snapshot, "care");
  const moneyWork = workLeaves(snapshot, "money");
  const teamWork = workLeaves(snapshot, "team");

  const bookedPerWeek = answers.capacity?.bookedPerWeek ?? 0;
  const payers = a.payers.map((p) => ({
    id: `payer:${p.id}`,
    label: p.kind === "insurance" ? "Insurance pays" : "Your fee",
    value: `${formatDollars(p.ratePerSessionCents)} a session${a.payers.length > 1 ? ` · ${formatPercent(p.share)} of sessions` : ""}`,
    state: "fact" as const,
  }));

  const money: PracticeBranch = {
    id: "money",
    title: "Money",
    summary: f
      ? `${formatDollars(f.annual.operatingProfitCents)} a year${f.breakEven.sessionsPerWeek !== null ? ` · breaks even at ${formatSessions(f.breakEven.sessionsPerWeek)} a week` : ""}`
      : "The numbers need attention",
    marks: moneyWork.map((l) => l.state),
    leaves: [
      ...payers,
      ...(f && f.breakEven.sessionsPerWeek !== null ? [{ id: "fact:break-even", label: "Breaks even at", value: `${formatSessions(f.breakEven.sessionsPerWeek)} sessions a week`, state: "fact" as const }] : []),
      ...(answers.salary?.sessionsPerWeek != null ? [{ id: "fact:salary", label: "Pays your salary at", value: `${formatSessions(answers.salary.sessionsPerWeek)} sessions a week`, state: "fact" as const }] : []),
      { id: "fact:no-shows", label: "Sessions missed", value: formatPercent(a.noShowRate), state: "fact" },
      ...moneyWork,
    ],
  };

  const runway = answers.runway;
  const openingBranch: PracticeBranch = opening
    ? {
        id: "opening",
        title: "Opening",
        summary: runway ? `${formatDollars(runway.totalCents)} to open${runway.paybackMonth !== null ? ` · setup repaid by month ${runway.paybackMonth}` : ""}` : "What it takes to open",
        marks: [],
        leaves: [
          ...(runway
            ? [
                { id: "fact:setup", label: "To set up", value: formatDollars(runway.oneTimeCents), state: "fact" as const },
                ...(runway.reserveCents > 0 ? [{ id: "fact:reserve", label: "Reserve", value: formatDollars(runway.reserveCents), state: "fact" as const }] : []),
                ...(runway.firstPositiveMonth !== null ? [{ id: "fact:black", label: "In the black from", value: `month ${runway.firstPositiveMonth}`, state: "fact" as const }] : []),
                ...(runway.fullCaseloadMonth !== null && runway.fullCaseloadMonth > 1 ? [{ id: "fact:full", label: "Full caseload by", value: `month ${runway.fullCaseloadMonth}`, state: "fact" as const }] : []),
              ]
            : []),
          ...workLeaves(snapshot, "opening"),
        ],
      }
    : {
        id: "opening",
        title: "Next steps",
        summary: answers.steps.total ? plural(answers.steps.total, "step") : "Nothing outstanding",
        marks: [],
        leaves: [...answers.steps.next.map((t) => ({ id: `step:${t.taskId}`, label: t.title, state: "fact" as const })), ...workLeaves(snapshot, "opening")],
      };

  const groups = a.clinicians;
  const team: PracticeBranch = {
    id: "team",
    title: "Team",
    summary: answers.headcount === 1 ? "Just you" : `You and ${plural(answers.headcount - 1, "clinician")}`,
    marks: teamWork.map((l) => l.state),
    leaves: [
      ...groups.map((g) => ({
        id: `group:${g.id}`,
        label: g.pay.kind === "owner" ? (g.count === 1 ? "You" : `${g.count} owners`) : g.count === 1 ? `1 ${g.label.toLowerCase().replace(/s$/, "")}` : `${g.count} ${g.label.toLowerCase()}`,
        value:
          g.pay.kind === "owner"
            ? `${formatSessions(g.sessionsPerWeek)} sessions a week`
            : g.pay.kind === "percent-of-collections"
              ? `keep ${formatPercent(g.pay.rate)} of what they collect`
              : g.pay.kind === "per-session"
                ? `${formatDollars(g.pay.cents)} a session`
                : `${formatDollars(g.pay.annualCents)} a year`,
        state: "fact" as const,
      })),
      ...teamWork,
    ],
  };

  return [
    {
      id: "clients",
      title: "Clients",
      summary: `Found, booked and welcomed · ${coverage(clients.map((l) => l.state))}`,
      marks: clients.map((l) => l.state),
      leaves: clients,
    },
    {
      id: "care",
      title: "Care",
      summary: `${formatSessions(bookedPerWeek)} sessions booked a week · ${profile.delivery ? DELIVERY_WORDS[profile.delivery].toLowerCase() : "in person and online"}`,
      marks: care.map((l) => l.state),
      leaves: care,
    },
    {
      id: "tools",
      title: "Tools",
      summary: answers.roster.length ? `${plural(answers.roster.length, "tool")} · ${formatDollars(answers.software.knownMonthlyCents)} a month${answers.software.unpriced ? " and up" : ""}` : "No tools yet",
      marks: [],
      leaves: answers.roster.map((t) => ({ id: `tool:${t.slug}`, label: t.name, value: `${t.priceText} · ${list(t.work.slice(0, 3))}${t.work.length > 3 ? ` +${t.work.length - 3}` : ""}`, state: t.monthlyCents === null ? "partial" : "fact" })),
    },
    team,
    openingBranch,
    money,
  ];
}

/**
 * What a previewed change does to each branch, in a few words: the branch's
 * own figure before and after, or the work and tools it gains and loses.
 */
export function branchChanges(change: PracticeChange, before: PracticeAnswers, after: PracticeAnswers): Partial<Record<BranchId, string>> {
  const out: Partial<Record<BranchId, string>> = {};
  const add = (b: BranchId, text: string) => {
    out[b] = out[b] ? `${out[b]} · ${text}` : text;
  };
  for (const id of change.work.added) add(branchOfWork(id), "new work");
  for (const id of change.work.removed) add(branchOfWork(id), "less work");
  for (const d of change.work.deepened) if (d.capabilities.length >= 2) add(branchOfWork(d.id), "more work");
  if (change.tools.added.length || change.tools.removed.length) {
    const n = change.tools.replaced.length;
    const net = after.roster.length - before.roster.length;
    add("tools", n ? plural(n, "tool swapped", "tools swapped") : net > 0 ? `${plural(net, "tool")} more` : net < 0 ? `${plural(-net, "tool")} fewer` : "tools change");
  }
  const fb = before.figures;
  const fa = after.figures;
  if (fb && fa) {
    const d = fa.annual.operatingProfitCents - fb.annual.operatingProfitCents;
    if (Math.abs(d) >= 100) add("money", `${formatDollars(Math.abs(d))} ${d > 0 ? "more" : "less"} a year`);
    const s = fa.startup.totalCents - fb.startup.totalCents;
    if (Math.abs(s) >= 100) add("opening", `${formatDollars(Math.abs(s))} ${s > 0 ? "more" : "less"} cash`);
  }
  const sw = after.software.knownMonthlyCents - before.software.knownMonthlyCents;
  if (sw !== 0) add("tools", `${formatDollars(Math.abs(sw))} ${sw > 0 ? "more" : "less"} a month`);
  if (after.software.unpriced > before.software.unpriced) add("tools", "price unknown");
  if (after.headcount !== before.headcount) add("team", `${plural(Math.abs(after.headcount - before.headcount), "clinician")} ${after.headcount > before.headcount ? "more" : "fewer"}`);
  if (fb && fa && Math.abs(fa.volume.deliveredPerWeek - fb.volume.deliveredPerWeek) >= 0.5) add("care", `${formatSessions(fa.volume.deliveredPerWeek)} sessions a week`);
  return out;
}
