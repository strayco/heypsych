/**
 * Choosing one tool: the products that could do one part of a practice's
 * work, each as the practice it would make.
 *
 * Ranked by the existing recommendation engine (eligibility, fit, cost for
 * this practice). Each option keeps every other tool; it replaces a current
 * tool only when that tool does nothing else here (a platform that also
 * runs scheduling and notes stays, and the new tool takes the work over).
 * The whole practice is then bound by the optimizer's own evaluation, so an
 * option never claims work the catalog does not support.
 */

import { isCapabilityApplicable, profileToFingerprint } from "../adapters/profile-to-fingerprint";
import type { PracticeProject } from "../schemas/practice-project";
import { recommendProductsForCapabilities, type ProductOption } from "../services/capability-recommendation-service";
import { fillOpenMove, withProductSet, type MoveContext } from "../services/architecture-moves";
import { deriveWorldState } from "../world/world-state";
import { assumptionsFor, clinicianHeadcount } from "@/domains/practice-economics/bridge";
import { WORLD_OBJECTS, type WorldObjectId } from "../world/object-registry";
import { workName } from "./language";
import type { ComparisonRow } from "./compare";
import type { ProjectCostLine, ProjectCostSummary } from "../services/project-summary-service";
import { formatDollars } from "@/domains/practice-economics";

export interface ToolOption {
  id: string;
  slug: string;
  name: string;
  /** Completes "What if you …". */
  phrase: string;
  fitTier: ProductOption["fitTier"];
  reasons: string[];
  tradeoff?: string;
  /** Current tools this option would take the place of. */
  replaces: string[];
  /** Current tools that stay for their other work but no longer do this one: the option replaces them here. */
  takesFrom: string[];
  project: PracticeProject;
}

/** How a tool already in the practice does this work, by the same recommendation engine. */
export interface CurrentFit {
  slug: string;
  name: string;
  fitTier: ProductOption["fitTier"] | null;
  reasons: string[];
  tradeoff?: string;
}

export interface ToolChoice {
  /** Tools in the practice that do this work today. */
  current: string[];
  currentFit: CurrentFit[];
  options: ToolOption[];
}

export function toolOptions(project: PracticeProject, ctx: MoveContext, job: WorldObjectId, now: string, limit = 4): ToolChoice {
  const def = WORLD_OBJECTS[job];
  const needed = def.capabilityIds.filter((c) => isCapabilityApplicable(c, project.profile));
  const current = [...new Set(project.assignments.filter((a) => a.capabilityIds.some((c) => needed.includes(c))).map((a) => a.productSlug))];
  if (needed.length === 0) return { current, currentFit: [], options: [] };
  const headcount = clinicianHeadcount(assumptionsFor(project));
  const fingerprint = profileToFingerprint({ ...project.profile, providerCount: headcount });
  const products = [...ctx.metadataMap.entries()].map(([slug, metadata]) => ({ metadata, name: ctx.displayMap.get(slug)?.name ?? slug, tagline: ctx.displayMap.get(slug)?.tagline }));
  const rec = recommendProductsForCapabilities({ capabilityIds: needed, fingerprint, products, assignedSlugs: current, alternativeCount: limit + current.length });
  const all = [rec.recommended, ...rec.alternatives, ...rec.others].filter((o): o is ProductOption => !!o);
  const ranked = all.filter((o) => !current.includes(o.productSlug));
  const currentFit: CurrentFit[] = current.map((slug) => {
    const o = all.find((x) => x.productSlug === slug);
    return { slug, name: ctx.displayMap.get(slug)?.name ?? slug, fitTier: o?.fitTier ?? null, reasons: o?.reasons ?? [], tradeoff: o?.tradeoff };
  });

  const allSlugs = [...new Set(project.assignments.map((a) => a.productSlug))];
  // A current tool whose only work here is this job is the one being replaced.
  const dedicated = current.filter((slug) => project.assignments.filter((a) => a.productSlug === slug).every((a) => a.capabilityIds.every((c) => def.capabilityIds.includes(c))));
  const openIn = (p: PracticeProject) => new Set(deriveWorldState(p).objects.filter((o) => o.state === "unconfigured").map((o) => o.definition.objectId));
  const openBefore = openIn(project);
  const name = (slug: string) => ctx.displayMap.get(slug)?.name ?? slug;
  // Two kinds of option: a tool added beside the others (or in place of one
  // that did only this), and one that takes the work over in a platform's
  // place. The two compared first are the best of each, when both exist.
  const beside: ToolOption[] = [];
  const swaps: ToolOption[] = [];
  for (const option of ranked) {
    if (beside.length >= limit && swaps.length >= limit) break;
    if (beside.length + swaps.length >= limit * 2) break;
    const takes = (p: PracticeProject) => p.assignments.some((a) => a.productSlug === option.productSlug && a.capabilityIds.some((c) => needed.includes(c)));
    let replaces = dedicated;
    let swap = false;
    let next = withProductSet(project, ctx, [...allSlugs.filter((s) => !dedicated.includes(s)), option.productSlug], now);
    if (!takes(next)) {
      // The work is part of a platform that stays, so the option can take it
      // over only in that platform's place. Work the platform did that the
      // option does not is filled by the optimizer, never left to look free.
      const swapped = withProductSet(project, ctx, [...allSlugs.filter((s) => !current.includes(s)), option.productSlug], now);
      if (!takes(swapped)) continue;
      const opened = [...openIn(swapped)].filter((id) => !openBefore.has(id));
      next = opened.length ? (fillOpenMove(swapped, ctx, now, opened)?.project ?? swapped) : swapped;
      replaces = current;
      swap = true;
    }
    const doesJob = (slug: string) => next.assignments.some((a) => a.productSlug === slug && a.capabilityIds.some((c) => needed.includes(c)));
    const takesFrom = current.filter((slug) => !replaces.includes(slug) && !doesJob(slug) && next.assignments.some((a) => a.productSlug === slug));
    const work = workName(job, project.profile);
    (swap ? swaps : beside).push({
      id: "",
      slug: option.productSlug,
      name: option.productName,
      phrase: replaces.length
        ? `used ${option.productName} instead of ${replaces.map(name).join(" and ")}`
        : takesFrom.length
          ? `used ${option.productName} for ${work} instead of ${takesFrom.map(name).join(" and ")}`
          : `used ${option.productName} for ${work}`,
      fitTier: option.fitTier,
      reasons: option.reasons,
      tradeoff: option.tradeoff,
      replaces,
      takesFrom,
      project: next,
    });
  }
  const rank = (o: ToolOption) => ranked.findIndex((r) => r.productSlug === o.slug);
  const lead = [beside[0], swaps[0]].filter((o): o is ToolOption => !!o).sort((a, b) => rank(a) - rank(b));
  const rest = [...beside.slice(1), ...swaps.slice(1)].sort((a, b) => rank(a) - rank(b));
  const options = [...lead, ...rest].slice(0, limit).map((o, i) => ({ ...o, id: `option:${i + 1}` }));
  return { current, currentFit, options };
}

const FIT_WORDS: Record<ProductOption["fitTier"], string> = { strong: "Strong fit", good: "Good fit", possible: "Possible fit", weak: "Weak fit" };

/**
 * The rows that say how each column does the one part of the work being
 * chosen: which tool does it, how well it fits this practice and why, and
 * its documented trade-off. Columns that are not options (the practice as
 * it stands, or a version from elsewhere) read from the current tools.
 */
/** A product's published price at this headcount, as the cost engine has it: one plan, a range of plans, a quote, or not published. */
export function priceRangeText(line: ProjectCostLine | undefined): string {
  if (!line) return "Not published";
  if (line.requiresQuote) return "Quote";
  if (line.monthlyCents === null) return "Not published";
  const high = line.maxMonthlyCents ?? line.monthlyCents;
  return high > line.monthlyCents ? `${formatDollars(line.monthlyCents)} to ${formatDollars(high)} a month` : `${formatDollars(line.monthlyCents)} a month`;
}

export function choiceRows(choice: ToolChoice, columnIds: (string | null)[], costs?: ProjectCostSummary[]): ComparisonRow[] {
  const cell = (id: string | null) => {
    const option = id ? choice.options.find((o) => o.id === id) : undefined;
    if (option)
      return {
        name: option.name,
        fit: FIT_WORDS[option.fitTier],
        why: option.reasons[0] ?? "None in HeyPsych’s records",
        tradeoff: option.tradeoff ?? "None in HeyPsych’s records",
        replaces: option.replaces.length
          ? option.replaces.map((slug) => choice.currentFit.find((f) => f.slug === slug)?.name ?? slug).join(" and ")
          : option.takesFrom.length
            ? `${option.takesFrom.map((slug) => choice.currentFit.find((f) => f.slug === slug)?.name ?? slug).join(" and ")}, for this work only`
            : "Nothing: added beside",
      };
    if (choice.currentFit.length === 0) return { name: "Nothing yet", fit: "", why: "", tradeoff: "", replaces: "" };
    const f = choice.currentFit;
    return {
      name: f.map((x) => x.name).join(" and "),
      fit: f.map((x) => (x.fitTier ? FIT_WORDS[x.fitTier] : "Not rated")).join(", "),
      why: f.map((x) => x.reasons[0]).filter(Boolean).join("; ") || "None in HeyPsych’s records",
      tradeoff: f.map((x) => x.tradeoff).filter(Boolean).join("; ") || "None in HeyPsych’s records",
      replaces: "",
    };
  };
  const cells = columnIds.map(cell);
  const row = (id: string, label: string, meaning: string, pick: (c: ReturnType<typeof cell>) => string): ComparisonRow => ({
    id,
    group: "choice",
    label,
    meaning,
    values: cells.map(pick),
    numbers: cells.map(() => null),
    higherIsBetter: null,
  });
  return [
    row("choice-tool", "Does this work", "The tool that would do this part of the work.", (c) => c.name),
    row("choice-fit", "Fit for this practice", "From its documented features, eligibility and price for a practice like this one.", (c) => c.fit || "—"),
    row("choice-why", "What it brings", "The strongest documented reason it suits this practice.", (c) => c.why || "—"),
    row("choice-tradeoff", "Trade-off", "Its most material documented limitation.", (c) => c.tradeoff || "—"),
    row("choice-replaces", "Replaces", "The tools it would take the place of; the rest of their work is filled by another tool.", (c) => c.replaces || "—"),
    ...(costs
      ? [
          {
            id: "choice-price",
            group: "choice" as const,
            label: "Published price",
            meaning: "At this headcount, from its lowest published plan to its highest. Which plan this work needs is not in HeyPsych’s records.",
            values: columnIds.map((id, i) => {
              const option = id ? choice.options.find((o) => o.id === id) : undefined;
              const slugs = option ? [option.slug] : choice.current;
              if (!slugs.length) return "—";
              return slugs.map((slug) => `${slugs.length > 1 ? `${choice.currentFit.find((f) => f.slug === slug)?.name ?? slug}: ` : ""}${priceRangeText(costs[i]?.lines.find((l) => l.productSlug === slug))}`).join("; ");
            }),
            numbers: columnIds.map(() => null),
            higherIsBetter: null,
          },
        ]
      : []),
  ];
}

/** The parts of the work a clinician can choose a tool for, in the order they meet them. */
export const CHOOSABLE_JOBS: WorldObjectId[] = ["ai_scribe", "clinical_computer", "prescribing_station", "reception_calendar", "intake_tablet", "telehealth_display", "communication_phone", "payment_terminal", "billing_ledger", "practice_sign", "assessment_kit", "accounting_folder"];
