/**
 * What if you…: the changes worth trying on this practice, each already
 * computed as the practice it would become.
 *
 * Generated from the practice's own state by explicit rules, never by a
 * model: the other ways it could be paid and delivered, one clinician more
 * or fewer, services that change the work it needs (only those the roles
 * allow), the optimizer's distinct complete setups that differ from the
 * current one, and carrying what is open. Each is a whole practice
 * (profile, numbers, tools), so its consequences come from the same engines
 * as the practice itself.
 */

import { hasPrescribingRole } from "../adapters/profile-to-fingerprint";
import type { DeliveryModel } from "../schemas/fingerprint";
import type { PaymentModel, PracticeProject } from "../schemas/practice-project";
import { fillOpenMove, practiceVersions, versionMove, type MoveContext } from "../services/architecture-moves";
import type { ArchitectureDecision } from "@/domains/decision/architecture-decision";
import { assumptionsFor, clinicianHeadcount } from "@/domains/practice-economics/bridge";
import { withHeadcount } from "./intentions";
import { withProfile, type TransitionOptions } from "./transition";

export type WhatIfKind = "payment" | "delivery" | "team" | "service" | "tools" | "pace";

export interface WhatIf {
  /** Stable across recomputation: "payment:both", "team:+1", "tools:fewest-vendors". */
  id: string;
  kind: WhatIfKind;
  /** Completes "What if you …". */
  phrase: string;
  /** The practice it would become. */
  project: PracticeProject;
}

const PAYMENT_MOVES: Record<PaymentModel, [PaymentModel, string][]> = {
  cash: [
    ["both", "took insurance as well"],
    ["insurance", "took only insurance"],
  ],
  both: [
    ["cash", "stopped taking insurance"],
    ["insurance", "took only insurance"],
  ],
  insurance: [
    ["both", "took private-pay clients too"],
    ["cash", "went private pay only"],
  ],
};

const DELIVERY_MOVES: Record<DeliveryModel, [DeliveryModel, string][]> = {
  "in-person": [
    ["hybrid", "also saw clients online"],
    ["telehealth", "saw clients only online"],
  ],
  hybrid: [
    ["telehealth", "saw clients only online"],
    ["in-person", "saw clients only in person"],
  ],
  telehealth: [
    ["hybrid", "also saw clients in person"],
    ["in-person", "saw clients only in person"],
  ],
};

const VERSION_PHRASES: Record<string, string> = {
  "Best balance": "used the best-balanced setup",
  "Fewest vendors": "ran it on fewer vendors",
  "Lowest cost": "chose the lowest known prices",
  "Deepest coverage": "covered more of the work",
  "Best fit": "chose the best-fitting tools",
};

export const versionWhatIfId = (label: string) => `tools:${label.toLowerCase().replace(/[^a-z]+/g, "-")}`;

const SHORT: Record<string, string> = {
  // The same caseload at insurers' rates: how much faster insurance fills a caseload is not modeled.
  "payment:both": "Take insurance too, same caseload",
  "payment:insurance": "Insurance only, same caseload",
  "payment:cash": "Private pay only",
  "delivery:telehealth": "Online only",
  "delivery:in-person": "In person only",
  "delivery:hybrid": "In person and online",
  "team:+1": "Add a clinician",
  "team:-1": "One clinician fewer",
  "service:outcome-measurement": "Measure outcomes",
  "service:medication-management": "Manage medication",
  "service:psychological-testing": "Offer testing",
  "tools:fewest-vendors": "Fewer vendors",
  "tools:lowest-cost": "Lowest known prices",
  "tools:deepest-coverage": "Cover more of the work",
  "tools:best-fit": "Best-fitting tools",
  "tools:best-balance": "Best-balanced setup",
  "tools:fill-open": "Cover what is open",
  "pace:slower": "If the caseload fills more slowly",
  "pace:fewer": "If you hold a fifth fewer sessions",
};

/** A "what if" in two or three words, for the map. */
export function shortWhatIf(id: string, phrase: string): string {
  return SHORT[id] ?? phrase.charAt(0).toUpperCase() + phrase.slice(1);
}

export interface WhatIfInput {
  project: PracticeProject;
  ctx: MoveContext;
  decision: ArchitectureDecision | null;
  opts: TransitionOptions;
}

/** A change worth trying, not yet computed: its phrase is known at once, the practice it becomes is built on demand. */
export interface WhatIfPlan {
  id: string;
  kind: WhatIfKind;
  phrase: string;
  build: () => WhatIf;
}

export function planWhatIfs({ project, ctx, decision, opts }: WhatIfInput): WhatIfPlan[] {
  const p = project.profile;
  const out: WhatIfPlan[] = [];
  const add = (id: string, kind: WhatIfKind, phrase: string, make: () => PracticeProject | null) =>
    out.push({
      id,
      kind,
      phrase,
      build: () => ({ id, kind, phrase, project: make() ?? project }),
    });
  const reshape = (id: string, kind: WhatIfKind, phrase: string, profile: PracticeProject["profile"]) =>
    add(id, kind, phrase, () => withProfile(project, profile, ctx, { ...opts, keepTools: true }));

  for (const [to, phrase] of PAYMENT_MOVES[p.payment ?? "cash"]) reshape(`payment:${to}`, "payment", phrase, { ...p, payment: to });
  for (const [to, phrase] of DELIVERY_MOVES[p.delivery ?? "hybrid"]) reshape(`delivery:${to}`, "delivery", phrase, { ...p, delivery: to });

  const headcount = clinicianHeadcount(assumptionsFor(project));
  reshape("team:+1", "team", headcount === 1 ? "added an associate" : "added another clinician", withHeadcount(p, headcount + 1));
  if (headcount > 1) reshape("team:-1", "team", headcount === 2 ? "went back to working solo" : "had one clinician fewer", withHeadcount(p, headcount - 1));

  // Services unanswered: start from what the roles deliver, so adding one
  // service never quietly removes another (a prescriber keeps prescribing).
  const services = p.services.length ? p.services : hasPrescribingRole(p.roles) ? (["medication-management", "psychotherapy"] as const).slice() : (["psychotherapy"] as const).slice();
  if (!services.includes("outcome-measurement") && !services.includes("psychological-testing")) {
    reshape("service:outcome-measurement", "service", "measured outcomes routinely", { ...p, services: [...services, "outcome-measurement"] });
  }
  if (hasPrescribingRole(p.roles) && !services.includes("medication-management")) {
    reshape("service:medication-management", "service", "managed medication", { ...p, services: [...services, "medication-management"] });
  }
  if (p.roles.includes("psychologist") && !services.includes("psychological-testing")) {
    reshape("service:psychological-testing", "service", "offered psychological testing", { ...p, services: [...services, "psychological-testing"] });
  }

  if (decision) {
    for (const version of practiceVersions(decision)) {
      if (version.isCurrent) continue;
      add(versionWhatIfId(version.label), "tools", VERSION_PHRASES[version.label] ?? `used the “${version.label.toLowerCase()}” setup`, () => {
        const move = versionMove(project, ctx, decision, version.alternativeId, version.label, opts.now);
        return move && (move.adds.length > 0 || move.removes.length > 0) ? move.project : null;
      });
    }
  }
  if (opts.compose && project.assignments.length > 0) {
    add("tools:fill-open", "tools", "covered what is open", () => fillOpenMove(project, ctx, opts.now)?.project ?? null);
  }

  // How sure the plan is: the same practice if the caseload fills more
  // slowly, or holds fewer sessions, than planned. Alternative assumptions,
  // labelled as such, never a probability.
  const a = assumptionsFor(project);
  if ((p.stage === "new" || p.stage === undefined) && a.rampMonths > 0) {
    add("pace:slower", "pace", "filled the caseload more slowly", () => ({
      ...project,
      economics: { ...a, rampMonths: Math.min(24, Math.max(a.rampMonths + 3, Math.round(a.rampMonths * 1.5))), startingCaseloadShare: Math.round((a.startingCaseloadShare / 2) * 100) / 100 },
    }));
  }
  add("pace:fewer", "pace", "held a fifth fewer sessions than planned", () => ({
    ...project,
    economics: { ...a, clinicians: a.clinicians.map((g) => ({ ...g, sessionsPerWeek: Math.round(g.sessionsPerWeek * 0.8 * 2) / 2 })) },
  }));
  return out;
}

/** Every change worth trying, computed. A change that leaves the practice as it is comes back unchanged and explains as empty. */
export function generateWhatIfs(input: WhatIfInput): WhatIf[] {
  return planWhatIfs(input).map((plan) => plan.build());
}

/** The setup that answers "is there a better way to run it": the decision's top alternative when it is not the current one. */
export function bestVersionId(decision: ArchitectureDecision | null): string | null {
  const top = decision?.alternatives[0];
  if (!top || top.isCurrent) return null;
  const versions = practiceVersions(decision);
  const v = versions.find((x) => x.alternativeId === top.id);
  return v ? versionWhatIfId(v.label) : null;
}
