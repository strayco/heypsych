/**
 * Practice Launch Blueprint — composer.
 *
 * Pure: one Living Practice Model snapshot plus one catalog snapshot in, one
 * BlueprintDocument out. Every number comes from an existing engine
 * (eligibility, fit, cost, setup plan, practice economics). Every sentence is
 * a fixed template filled with computed values or catalog records, so the
 * report cannot assert anything the engines did not establish.
 */

import { profileToFingerprint } from "@/domains/architect/adapters/profile-to-fingerprint";
import {
  CLINICAL_ROLE_LABELS,
  DELIVERY_MODEL_LABELS,
  PRACTICE_SIZE_LABELS,
} from "@/domains/architect/schemas/fingerprint";
import type { ProductArchitectureMetadata } from "@/domains/architect/schemas/product-metadata";
import {
  PAYMENT_MODEL_LABELS,
  PRACTICE_SERVICE_LABELS,
  PRACTICE_STAGE_LABELS,
  PRESCRIBING_SCOPE_LABELS,
  type PracticeProject,
} from "@/domains/architect/schemas/practice-project";
import type { ArchitectProductDisplay } from "@/domains/architect/services/architect-product-service";
import {
  FIT_TIER_LABELS,
  recommendProductsForCapabilities,
  type ProductOption,
} from "@/domains/architect/services/capability-recommendation-service";
import { buildSetupPlan } from "@/domains/architect/services/setup-plan-service";
import { deriveWorldState, type WorldObjectState } from "@/domains/architect/world/world-state";
import { derivePracticeMap, JOURNEY, type PracticeMap } from "@/domains/architect/world/practice-map";
import type { WorldObjectId } from "@/domains/architect/world/object-registry";
import { isCapabilityApplicable } from "@/domains/architect/adapters/profile-to-fingerprint";
import { ATLAS_STAGES } from "@/domains/landscape/atlas";
import { CLINICIAN_JOBS } from "@/domains/tools/clinician-hub/model";
import { SCHEMA_TO_TAXONOMY_CATEGORY } from "@/lib/schemas/clinician-tool-v4";
import {
  ASSUMPTION_LABELS,
  ECONOMICS_MODEL_VERSION,
  compareFigures,
  computeEconomics,
  formatDollars,
  formatPercent,
  formatSessions,
  sensitivity,
  withAddedClinicians,
  type EconomicsAssumptions,
  type EconomicsFigures,
  type MetricDelta,
  type TechnologyCost,
} from "@/domains/practice-economics";
import { assumptionsFor, clinicianHeadcount, technologyCostFor } from "@/domains/practice-economics/bridge";
import { explainCostChange } from "@/domains/architect/services/cost-explanation";
import { EQUAL_PRIORITIES, fitFloorText } from "@/domains/architect/engines/architecture-optimizer";
import { buildArchitectureDecision, type ArchitectureDecision } from "@/domains/decision/architecture-decision";
import {
  BLUEPRINT_METHODOLOGY_VERSION,
  type Block,
  type BlueprintDocument,
  type BlueprintSection,
  type Cell,
  type Provenance,
} from "./types";

export const BLUEPRINT_EVALUATOR_VERSION = "architect-capability-recommendation@1";

export interface ComposeBlueprintParams {
  project: PracticeProject;
  metadataMap: Map<string, ProductArchitectureMetadata>;
  displayMap: Map<string, ArchitectProductDisplay>;
  catalogVersion: string;
  id: string;
  generatedAt: string;
  sample?: boolean;
}

const LIMITATIONS = [
  "This Blueprint is a planning model, not financial, tax, legal, billing or clinical advice. Review it with an accountant and, where relevant, an attorney before you commit money.",
  "Revenue and costs follow from the assumptions listed in this report. If an assumption is wrong, the result is wrong; example values are labelled wherever they remain.",
  "Software prices come from vendors' published pricing as recorded in the HeyPsych catalog on the date shown. Vendors change prices and plans; confirm before you sign.",
  "Tool recommendations come from HeyPsych's catalog and rules, not from testing every product in your workflow. A product's absence does not mean it is unsuitable.",
  "Compliance items (BAA, EPCS, state rules) are listed as checks to complete, never as established. HeyPsych does not certify compliance.",
  "The model covers practices in the United States.",
];

// ============================================================================
// SMALL HELPERS
// ============================================================================

const dollars = (c: number) => formatDollars(c);
const signedDollars = (c: number) => (c > 0 ? `+${formatDollars(c)}` : formatDollars(c));

function profileHref(slug: string, display?: ArchitectProductDisplay): string {
  const category = display?.category as keyof typeof SCHEMA_TO_TAXONOMY_CATEGORY | undefined;
  const segment = (category && SCHEMA_TO_TAXONOMY_CATEGORY[category]) ?? display?.category ?? "ehr-practice-management";
  return `/tools/for-clinicians/${segment}/${slug}`;
}

function formatDay(iso: string): string {
  const d = new Date(iso.length === 10 ? `${iso}T00:00:00Z` : iso);
  return d.toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" });
}

function provenanceOf(a: EconomicsAssumptions, key: keyof typeof ASSUMPTION_LABELS): Provenance {
  return a.confirmed.includes(key) ? "yours" : "example";
}

function monthLabel(m: number | null): string {
  return m === null ? "Not within 24 months" : `Month ${m}`;
}

function formatDelta(d: MetricDelta): Cell[] {
  const fmt = (v: number | null): string => {
    if (v === null) return "—";
    switch (d.unit) {
      case "cents":
        return dollars(v);
      case "sessions":
        return formatSessions(v);
      case "share":
        return formatPercent(v);
      case "month":
        return `Month ${v}`;
    }
  };
  let change = "No change";
  if (d.delta === null) change = d.base === d.variant ? "No change" : "Changes";
  else if (Math.abs(d.delta) > (d.unit === "share" ? 0.0005 : d.unit === "sessions" ? 0.05 : 0)) {
    switch (d.unit) {
      case "cents":
        change = signedDollars(d.delta);
        break;
      case "sessions":
        change = `${d.delta > 0 ? "+" : "−"}${formatSessions(Math.abs(d.delta))} a week`;
        break;
      case "share":
        change = `${d.delta > 0 ? "+" : "−"}${formatPercent(Math.abs(d.delta), 1)} points`.replace("% points", " points");
        break;
      case "month":
        change = `${d.delta > 0 ? "+" : "−"}${Math.abs(d.delta)} ${Math.abs(d.delta) === 1 ? "month" : "months"}`;
        break;
    }
  }
  return [d.label, fmt(d.base), fmt(d.variant), { text: change, strong: change !== "No change" }];
}

// ============================================================================
// SECTIONS
// ============================================================================

function practiceSection(project: PracticeProject, a: EconomicsAssumptions): BlueprintSection {
  const p = project.profile;
  const headcount = clinicianHeadcount(a);
  return {
    id: "practice",
    title: "Your practice",
    intro: "The configuration every number in this Blueprint is computed from.",
    blocks: [
      {
        type: "facts",
        items: [
          { label: "Objective", value: p.stage ? PRACTICE_STAGE_LABELS[p.stage] : "Not stated", provenance: "yours" },
          { label: "Clinical roles", value: p.roles.map((r) => CLINICAL_ROLE_LABELS[r]).join(", ") || "Not stated", provenance: "yours" },
          { label: "Practice size", value: p.size ? PRACTICE_SIZE_LABELS[p.size] : "Not stated", provenance: "yours" },
          { label: "Clinicians in the financial model", value: String(headcount), provenance: provenanceOf(a, "clinicians") },
          { label: "States served", value: p.states.join(", ") || "Not stated", provenance: "yours" },
          { label: "Delivery", value: p.delivery ? DELIVERY_MODEL_LABELS[p.delivery] : "Not stated", provenance: "yours" },
          { label: "How you get paid", value: p.payment ? PAYMENT_MODEL_LABELS[p.payment] : "Not stated", provenance: "yours" },
          { label: "Services", value: p.services.map((s) => PRACTICE_SERVICE_LABELS[s]).join(", ") || "Not stated", provenance: "yours" },
          ...(p.prescribing ? [{ label: "Prescribing", value: PRESCRIBING_SCOPE_LABELS[p.prescribing], provenance: "yours" as const }] : []),
        ],
      },
    ],
  };
}

interface ProductContext {
  option?: ProductOption;
  /** Every function this product covers. */
  objectNames: string[];
  /** The role it fills (catalog category); alternatives are ranked for everything it does here. */
  homeName: string;
}

/** The five stages a client passes through, as Practice Architect names them. */
const STAGE_NAMES: Record<string, string> = { found: "Access", welcome: "Intake", care: "Care", paid: "Payment", run: "Operations" };

function architectureSection(
  objects: WorldObjectState[],
  map: PracticeMap,
  costBySlug: Map<string, { monthlyCents: number | null; requiresQuote: boolean }>,
  displayMap: Map<string, ArchitectProductDisplay>
): BlueprintSection {
  const rows: Cell[][] = [];
  const open: string[] = [];
  const seenCost = new Set<string>();
  const byId = new Map(objects.map((o) => [o.definition.objectId as WorldObjectId, o]));
  // In the order a client meets the practice, stage by stage; anything outside the journey last.
  const ordered: { stage: string; o: WorldObjectState }[] = [
    ...JOURNEY.flatMap((st) => st.objectIds.filter((id) => byId.has(id)).map((id) => ({ stage: STAGE_NAMES[st.id], o: byId.get(id)! }))),
    ...objects.filter((o) => !JOURNEY.some((st) => st.objectIds.includes(o.definition.objectId as WorldObjectId))).map((o) => ({ stage: "", o })),
  ];
  let lastStage = "";
  for (const { stage, o } of ordered) {
    let status: Cell;
    let tool: Cell = "—";
    let cost = "—";
    if (o.state === "configured") {
      const primary = o.assignments[0];
      const existing = o.assignments.length > 0 && o.assignments.every((x) => x.source === "existing");
      const suggested = o.assignments.every((x) => x.suggested);
      status = existing ? { text: "You use it now", tone: "positive" } : suggested ? { text: "Suggested, not yet confirmed", tone: "caution" } : { text: "Chosen", tone: "positive" };
      tool = {
        text: o.assignments.map((x) => x.productName).join(" + "),
        href: primary ? profileHref(primary.productSlug, displayMap.get(primary.productSlug)) : undefined,
      };
      const slugs = [...new Set(o.assignments.map((x) => x.productSlug))];
      const firstTime = slugs.filter((s) => !seenCost.has(s));
      if (firstTime.length === 0) cost = "Included above";
      else {
        const parts = firstTime.map((s) => {
          seenCost.add(s);
          const c = costBySlug.get(s);
          if (!c) return "Unknown";
          if (c.requiresQuote) return "Quote";
          return c.monthlyCents === null ? "Not published" : `${dollars(c.monthlyCents)}/mo`;
        });
        cost = parts.join(" + ");
      }
    } else if (o.state === "handled-elsewhere") {
      status = "Handled outside your software";
    } else if (o.state === "not-needed") {
      status = "Not needed";
    } else {
      status = { text: "Open: no tool or decision yet", tone: "negative" };
      open.push(o.definition.name);
    }
    rows.push([stage !== lastStage ? { text: stage, strong: true } : "", { text: o.definition.name, strong: true }, tool, status, cost]);
    lastStage = stage;
  }

  const overlaps = objects.filter((o) => o.hasOverlap);
  const partial = map.stations.filter((s) => s.state === "partial" && s.missingParts.length > 0);
  const blocks: Block[] = [
    {
      type: "table",
      columns: [{ label: "Stage" }, { label: "Function" }, { label: "Tool" }, { label: "Status" }, { label: "Monthly", align: "right" }],
      rows,
      note: "A tool that covers several functions is listed once in the cost column and counted once in every total.",
    },
  ];
  if (open.length > 0) {
    blocks.push({
      type: "callout",
      tone: "caution",
      title: `${open.length} ${open.length === 1 ? "function is" : "functions are"} still open`,
      text: `${open.join(", ")}. Choose a tool or mark it handled elsewhere in Practice Architect; the costs in this Blueprint do not include it.`,
    });
  }
  if (partial.length > 0) {
    blocks.push({
      type: "list",
      style: "bullet",
      items: partial.map((s) => ({ text: `${s.name}: partly covered`, detail: `no tool here does ${s.missingParts.join(", ").toLowerCase()}, by HeyPsych's records` })),
    });
  }
  for (const o of overlaps) {
    blocks.push({
      type: "callout",
      tone: "caution",
      title: `Possible duplicate spend: ${o.definition.name}`,
      text: `${o.overlappingProductNames.join(" and ")} both cover this. If one already does the job, removing the other lowers your software cost.`,
    });
  }
  return {
    id: "architecture",
    title: "The practice, stage by stage",
    intro: "Each function your practice needs, in the order a client meets it, the tool covering it, and its status.",
    blocks,
  };
}

/**
 * What to know before choosing tools for the work this practice needs: the
 * requirements the practice landscape records for each kind of work, and
 * HeyPsych's pages on each job. Recorded facts and links only.
 */
function learningSection(project: PracticeProject, map: PracticeMap): BlueprintSection | null {
  const stations = new Set(map.stations.filter((s) => !s.isExternal || s.objectId === "insurance_frame").map((s) => s.objectId as string));
  const needed = new Map<string, string[]>();
  for (const stage of ATLAS_STAGES) {
    for (const area of stage.areas) {
      if (!area.requirements?.length) continue;
      const applies = area.capabilities.some((c) => isCapabilityApplicable(c, project.profile)) && (!area.job || stations.has(area.job));
      if (!applies) continue;
      for (const r of area.requirements) needed.set(r, [...(needed.get(r) ?? []), area.title.toLowerCase()]);
    }
  }
  const jobs = CLINICIAN_JOBS.filter((j) => stations.has(j.object));
  if (needed.size === 0 && jobs.length === 0) return null;
  const blocks: Block[] = [];
  if (needed.size) {
    blocks.push({ type: "list", style: "bullet", items: [...needed].map(([text, areas]) => ({ text, detail: `applies to ${areas.join(", ")}` })) });
  }
  if (jobs.length) {
    blocks.push({ type: "paragraph", text: "HeyPsych's guides to the jobs in this practice, with the products that do each and how they compare:" });
    blocks.push({ type: "sources", items: [...jobs.map((j) => ({ label: `${j.name}: ${j.kind}`, url: `/tools/for-clinicians/${j.slug}` })), { label: "Every part of a practice's work and what does it", url: "/practice" }] });
  }
  return { id: "learning", title: "Worth knowing before you choose", intro: "Requirements recorded for the kinds of work this practice needs, and where to read more.", blocks };
}

function alternativesSection(
  contexts: Map<string, ProductContext>,
  alternativesBySlug: Map<string, ProductOption[]>,
  costBySlug: Map<string, { monthlyCents: number | null; requiresQuote: boolean }>,
  displayMap: Map<string, ArchitectProductDisplay>
): BlueprintSection | null {
  const rows: Cell[][] = [];
  for (const [slug, ctx] of contexts) {
    {
      const assignment = { productSlug: slug, productName: displayMap.get(slug)?.name ?? slug };
      const current = costBySlug.get(slug);
      for (const alt of alternativesBySlug.get(slug) ?? []) {
        let delta = "Price not comparable";
        if (alt.cost.requiresQuote) delta = "Quote required";
        else if (alt.cost.minMonthlyCents !== null && current && current.monthlyCents !== null && !current.requiresQuote) {
          const d = alt.cost.minMonthlyCents - current.monthlyCents;
          // Says what moves: the alternative's cost ("Costs $120 more a month"), never a bare "+$120/mo".
          delta = d === 0 ? "Same listed price" : `Costs ${formatDollars(Math.abs(d))} ${d > 0 ? "more" : "less"} a month`;
        } else if (alt.cost.minMonthlyCents !== null) {
          delta = `${dollars(alt.cost.minMonthlyCents)} a month`;
        }
        rows.push([
          ctx.homeName,
          assignment.productName,
          { text: alt.productName, href: profileHref(alt.productSlug, displayMap.get(alt.productSlug)) },
          FIT_TIER_LABELS[alt.fitTier],
          delta,
          alt.tradeoff ?? alt.reasons[0] ?? "—",
        ]);
      }
    }
  }
  if (rows.length === 0) return null;
  return {
    id: "alternatives",
    title: "Alternatives worth comparing",
    intro: "For each tool you chose, the next options HeyPsych's rules rank for your practice. Cost differences use listed prices at your headcount.",
    blocks: [
      {
        type: "table",
        columns: [
          { label: "Role" },
          { label: "Your choice" },
          { label: "Alternative" },
          { label: "Fit" },
          { label: "Cost difference", align: "right" },
          { label: "Main trade-off or reason" },
        ],
        rows,
        note: "Fit is a tier from HeyPsych's eligibility and fit rules, separate from how well documented a product is. Commercial relationships never affect this ranking.",
      },
    ],
  };
}

function technologySection(
  summary: ReturnType<typeof technologyCostFor>["summary"],
  displayMap: Map<string, ArchitectProductDisplay>,
  headcount: number
): BlueprintSection {
  const rows: Cell[][] = summary.lines.map((line) => {
    const display = displayMap.get(line.productSlug);
    const verified = display?.priceVerifiedOn;
    const price = line.requiresQuote
      ? "Quote required"
      : line.monthlyCents === null
        ? line.priceDisplayText ?? "Not published"
        : `${dollars(line.monthlyCents)}`;
    return [
      { text: line.productName, href: profileHref(line.productSlug, display) },
      price,
      verified ? { text: `Checked ${formatDay(verified)}`, tone: "positive" } : { text: "Not yet checked by HeyPsych", tone: "caution" },
      line.note ?? (line.isEstimate ? "Estimated from your headcount" : "—"),
    ];
  });
  const unpriced = summary.unknownCount + summary.quoteCount;
  return {
    id: "technology",
    title: "Technology costs",
    intro: `Priced for ${headcount} ${headcount === 1 ? "clinician" : "clinicians"}, using the lowest published plan that fits.`,
    blocks: [
      {
        type: "table",
        columns: [{ label: "Tool" }, { label: "Monthly", align: "right" }, { label: "Price status" }, { label: "Basis" }],
        rows,
        footer: [
          { text: "Known monthly total", strong: true },
          { text: dollars(summary.knownMonthlyCents), strong: true },
          unpriced > 0 ? { text: `+ ${unpriced} without a published price`, tone: "caution" } : "",
          "",
        ],
      },
      // Assumptions not already printed beside a tool.
      ...(() => {
        const shown = new Set(summary.lines.map((l) => l.note).filter(Boolean));
        const extra = summary.assumptions.filter((t) => !shown.has(t));
        return extra.length ? [{ type: "list" as const, style: "bullet" as const, items: extra.map((t) => ({ text: t })) }] : [];
      })(),
    ],
  };
}

function economicsSection(a: EconomicsAssumptions, f: EconomicsFigures): BlueprintSection {
  const prov = (k: keyof typeof ASSUMPTION_LABELS) => provenanceOf(a, k);
  const facts: Extract<Block, { type: "facts" }>["items"] = [];
  for (const g of a.clinicians) {
    const pay =
      g.pay.kind === "owner"
        ? "Owner (paid from profit)"
        : g.pay.kind === "percent-of-collections"
          ? `${formatPercent(g.pay.rate)} of collections`
          : g.pay.kind === "per-session"
            ? `${dollars(g.pay.cents)} per session`
            : `${dollars(g.pay.annualCents)} salary + ${formatPercent(g.pay.burdenRate)}`;
    facts.push({
      label: `${g.label} (${g.count})`,
      value: `${formatSessions(g.sessionsPerWeek)} sessions a week, ${g.weeksPerYear} weeks a year · ${pay}`,
      provenance: prov("clinicians"),
    });
  }
  for (const p of a.payers) {
    facts.push({
      label: `${p.label} (${formatPercent(p.share)} of sessions)`,
      value: `${dollars(p.ratePerSessionCents)} per session · ${formatPercent(p.collectionRate)} collected${p.paymentLagMonths ? ` · paid after ${p.paymentLagMonths} ${p.paymentLagMonths === 1 ? "month" : "months"}` : ""}`,
      provenance: prov("payers"),
    });
  }
  facts.push({
    label: "No-shows and late cancellations",
    value: `${formatPercent(a.noShowRate)} of booked sessions${a.lateFee ? ` · ${dollars(a.lateFee.cents)} fee, collected ${formatPercent(a.lateFee.collectedShare)} of the time` : " · no late fee"}`,
    provenance: prov("attendance"),
  });

  const ann = f.annual;
  const statement: Cell[][] = [
    ...ann.byPayer.map((p) => [`Collected: ${p.label}`, `${formatSessions(p.deliveredSessions)} sessions`, dollars(p.collectedCents)] as Cell[]),
    ...(ann.lateFeeCents > 0 ? [["Late-cancellation fees", "", dollars(ann.lateFeeCents)] as Cell[]] : []),
    [{ text: "Revenue", strong: true }, "", { text: dollars(ann.revenueCents), strong: true }],
    ...ann.expenses.map((e) => [`${e.label}${e.kind === "variable" ? " (variable)" : ""}`, e.note ?? "", `−${dollars(e.annualCents)}`] as Cell[]),
    [{ text: "Total expenses", strong: true }, "", { text: `−${dollars(ann.totalExpensesCents)}`, strong: true }],
  ];

  const blocks: Block[] = [
    { type: "facts", items: facts },
    {
      type: "table",
      caption: "A year at full caseload",
      columns: [{ label: "" }, { label: "Basis" }, { label: "Amount", align: "right" }],
      rows: statement,
      footer: [
        { text: "Operating profit (before owner pay and income tax)", strong: true },
        ann.operatingMargin !== null ? `${formatPercent(ann.operatingMargin)} margin` : "",
        { text: dollars(ann.operatingProfitCents), strong: true, tone: ann.operatingProfitCents >= 0 ? "positive" : "negative" },
      ],
      note: `Billed ${dollars(ann.billedCents)}; ${dollars(ann.uncollectedCents)} is not collected (denials, write-offs, unpaid balances). That shortfall is already reflected in revenue and is not counted again as an expense.`,
    },
  ];

  if (ann.byClinician.length > 1 || ann.byClinician.some((c) => !c.isOwner)) {
    blocks.push({
      type: "table",
      caption: "By clinician group",
      columns: [{ label: "Group" }, { label: "Sessions a year", align: "right" }, { label: "Collected", align: "right" }, { label: "Pay", align: "right" }, { label: "Contribution", align: "right" }],
      rows: ann.byClinician.map((c) => [
        `${c.label} (${c.count})`,
        formatSessions(c.deliveredSessions),
        dollars(c.collectedCents),
        c.isOwner ? "From profit" : dollars(c.payCents),
        dollars(c.contributionCents),
      ]),
      note: "Contribution is what each group's sessions leave after their own pay, before shared fixed costs.",
    });
  }

  if (ann.ownerTarget) {
    const gap = ann.ownerTarget.gapCents;
    blocks.push({
      type: "callout",
      tone: gap >= 0 ? "positive" : "caution",
      title: gap >= 0 ? "Covers your income target" : "Short of your income target",
      text: `Your target is ${dollars(ann.ownerTarget.targetCents)} a year. At full caseload the practice leaves ${dollars(ann.operatingProfitCents)} before tax, ${gap >= 0 ? `${dollars(gap)} above` : `${dollars(-gap)} below`} it.`,
    });
  }

  return {
    id: "economics",
    title: "Financial model",
    intro: "Assumptions first, then the year they produce. Labels show which values are yours and which are still examples.",
    blocks,
  };
}

function breakEvenSection(f: EconomicsFigures): BlueprintSection {
  const be = f.breakEven;
  const blocks: Block[] = [];
  if (be.sessionsPerWeek === null || !f.perSession) {
    blocks.push({
      type: "callout",
      tone: "negative",
      title: "No break-even at these assumptions",
      text: "Each session costs as much as it brings in, or there are no sessions, so adding volume does not cover fixed costs. Revisit fees, pay splits or variable costs.",
    });
  } else {
    blocks.push({
      type: "metrics",
      items: [
        { label: "Break-even", value: `${formatSessions(be.sessionsPerWeek)} sessions a week`, detail: `across the practice, ${formatPercent(be.shareOfCapacity ?? 0)} of full caseload` },
        { label: "Break-even revenue", value: dollars(be.revenueCents ?? 0), detail: "a year" },
        { label: "Each session contributes", value: dollars(Math.round(f.perSession.contributionCents)), detail: `${dollars(Math.round(f.perSession.revenueCents))} revenue less ${dollars(Math.round(f.perSession.variableCostCents))} variable cost` },
        ...(be.withOwnerTarget && be.withOwnerTarget.sessionsPerWeek !== null
          ? [{ label: "To also pay your target income", value: `${formatSessions(be.withOwnerTarget.sessionsPerWeek)} sessions a week` }]
          : []),
      ],
    });
    blocks.push({
      type: "paragraph",
      text: `Fixed costs are ${dollars(f.annual.fixedCents)} a year. Sessions are counted as delivered (attended); with ${formatSessions(f.volume.deliveredPerWeek)} delivered a week at full caseload, booking about ${formatSessions(be.sessionsPerWeek / (f.volume.deliveredPerYear / Math.max(1, f.volume.bookedPerYear)))} a week reaches break-even at your no-show rate.`,
    });
  }
  return { id: "break-even", title: "Break-even", blocks };
}

function startupSection(a: EconomicsAssumptions, f: EconomicsFigures): BlueprintSection {
  const s = f.startup;
  const blocks: Block[] = [
    {
      type: "metrics",
      items: [
        { label: "Startup capital", value: dollars(s.totalCents), detail: "one-time costs + ramp-up shortfall + reserve" },
        { label: "First month cash flow is positive", value: monthLabel(s.firstPositiveMonth) },
        { label: "Startup costs paid back", value: monthLabel(s.paybackMonth) },
      ],
    },
    {
      type: "table",
      columns: [{ label: "" }, { label: "Amount", align: "right" }],
      rows: [
        ...a.startupCosts.map((i) => [i.label, dollars(i.cents)] as Cell[]),
        [`Operating shortfall while the caseload builds (${a.rampMonths} ${a.rampMonths === 1 ? "month" : "months"} from ${formatPercent(a.startingCaseloadShare)})`, dollars(s.rampShortfallCents)],
        [`Reserve: ${a.reserveMonths} ${a.reserveMonths === 1 ? "month" : "months"} of fixed costs (what continues if sessions stop)`, dollars(s.reserveCents)],
      ],
      footer: [{ text: "Total", strong: true }, { text: dollars(s.totalCents), strong: true }],
      note: "Does not include your personal living costs while the caseload builds, or loan interest.",
    },
    { type: "cashflow", months: f.monthly.map((m) => ({ month: m.month, netCents: m.netCents, cumulativeCents: m.cumulativeCents })), startupCents: s.oneTimeCents },
    {
      type: "table",
      caption: "First 12 months",
      columns: [{ label: "Month" }, { label: "Caseload", align: "right" }, { label: "Cash in", align: "right" }, { label: "Costs", align: "right" }, { label: "Net", align: "right" }, { label: "Running total", align: "right" }],
      rows: f.monthly.slice(0, 12).map((m) => [
        String(m.month),
        formatPercent(m.caseloadShare),
        dollars(m.cashInCents),
        dollars(m.costsCents),
        { text: dollars(m.netCents), tone: m.netCents < 0 ? "negative" : "neutral" },
        dollars(m.cumulativeCents),
      ]),
    },
  ];
  return {
    id: "startup",
    title: "Startup capital and the first 24 months",
    intro: "Cash, not accounting profit: insurance payments arrive after the delay you set, and costs are paid when they fall due.",
    blocks,
  };
}

function sensitivitySection(a: EconomicsAssumptions, tech: TechnologyCost, f: EconomicsFigures): BlueprintSection {
  const drivers = sensitivity(a, tech);
  const base = f.annual.operatingProfitCents;
  return {
    id: "sensitivity",
    title: "What moves your result most",
    intro: `Operating profit is ${dollars(base)}. Each row moves one assumption and re-runs the full model.`,
    blocks: [
      {
        type: "table",
        columns: [{ label: "Assumption" }, { label: "If lower", align: "right" }, { label: "If higher", align: "right" }, { label: "Largest change", align: "right" }],
        rows: drivers.map((d) => [
          { text: d.label, strong: true },
          `${d.lowerChange}: ${dollars(d.profitIfLowerCents)}`,
          `${d.higherChange}: ${dollars(d.profitIfHigherCents)}`,
          dollars(d.swingCents),
        ]),
        note: "Ranked by how far each change moves operating profit. Focus verification on the top rows.",
      },
    ],
  };
}

function scenariosSection(
  project: PracticeProject,
  a: EconomicsAssumptions,
  f: EconomicsFigures,
  metadataMap: Map<string, ProductArchitectureMetadata>
): BlueprintSection {
  const blocks: Block[] = [];
  const columns = [{ label: "" }, { label: "Now", align: "right" as const }, { label: "Scenario", align: "right" as const }, { label: "Change", align: "right" as const }];

  // 1. Add one clinician: second-order effect on per-seat software pricing.
  const added = withAddedClinicians(a, 1, { sessionsPerWeek: 25, weeksPerYear: 46, splitRate: 0.6 });
  const before = technologyCostFor(project, metadataMap, clinicianHeadcount(a));
  const after = technologyCostFor(project, metadataMap, clinicianHeadcount(added));
  const addedResult = computeEconomics(added, after.technology);
  if (addedResult.status === "complete") {
    const template = a.clinicians.find((g) => g.pay.kind !== "owner");
    const why = explainCostChange(before.summary, after.summary, {
      headcountBefore: clinicianHeadcount(a),
      headcountAfter: clinicianHeadcount(added),
    });
    blocks.push({
      type: "table",
      caption: "Add one clinician",
      columns,
      rows: compareFigures(f, addedResult.figures).map(formatDelta),
      note: `${
        template
          ? `The new clinician is modelled like your ${template.label.toLowerCase()}.`
          : "Modelled as a contractor on a 60% split of collections, 25 sessions a week for 46 weeks (example terms)."
      } ${why.summary}`,
    });
  }

  // 2. The caseload builds twice as slowly (new practices only).
  if (a.rampMonths > 0) {
    const slower = { ...a, rampMonths: Math.min(24, a.rampMonths * 2) };
    const slowResult = computeEconomics(slower, f.technology);
    if (slowResult.status === "complete") {
      const deltas = compareFigures(f, slowResult.figures).filter((d) => ["startup", "payback"].includes(d.id));
      if (deltas.some((d) => d.delta !== 0)) {
        blocks.push({
          type: "table",
          caption: `The caseload takes ${slower.rampMonths} months to fill instead of ${a.rampMonths}`,
          columns,
          rows: deltas.map(formatDelta),
          note: "A slower start changes cash needs, not the full-caseload year.",
        });
      } else {
        blocks.push({
          type: "paragraph",
          text: `If the caseload took ${slower.rampMonths} months to fill instead of ${a.rampMonths}, startup capital and the payback month would not change in this model.`,
        });
      }
    }
  }

  // 3. Insurance mix: move a fifth of sessions to the other payer type.
  const privateP = a.payers.find((p) => p.kind === "private-pay");
  const insuranceP = a.payers.find((p) => p.kind === "insurance");
  if (privateP && insuranceP && privateP.share >= 0.2) {
    const shift = 0.2;
    const shifted = {
      ...a,
      payers: a.payers.map((p) =>
        p.id === privateP.id ? { ...p, share: p.share - shift } : p.id === insuranceP.id ? { ...p, share: p.share + shift } : p
      ),
    };
    const shiftResult = computeEconomics(shifted, f.technology);
    if (shiftResult.status === "complete") {
      blocks.push({
        type: "table",
        caption: `${formatPercent(shift)} of sessions move from ${privateP.label.toLowerCase()} to ${insuranceP.label.toLowerCase()}`,
        columns,
        rows: compareFigures(f, shiftResult.figures)
          .filter((d) => ["revenue", "profit", "break-even", "startup"].includes(d.id))
          .map(formatDelta),
      });
    }
  }

  return {
    id: "scenarios",
    title: "What if",
    intro: "Each scenario changes one thing and re-runs the same model. Rows that do not change are shown, so you can see what a decision leaves alone.",
    blocks,
  };
}

function procurementSection(
  objects: WorldObjectState[],
  contexts: Map<string, ProductContext>,
  metadataMap: Map<string, ProductArchitectureMetadata>,
  displayMap: Map<string, ArchitectProductDisplay>,
  costBySlug: Map<string, { monthlyCents: number | null; requiresQuote: boolean }>,
  project: PracticeProject
): BlueprintSection {
  const items: { text: string; detail?: string; tone?: "caution" | "neutral" | "negative" }[] = [];
  const billsInsurance = project.profile.payment === "insurance" || project.profile.payment === "both";
  for (const [slug, ctx] of contexts) {
    const meta = metadataMap.get(slug);
    const display = displayMap.get(slug);
    const name = display?.name ?? slug;
    const checks: string[] = [];
    const baa = meta?.compliance?.baaAvailable;
    if (baa === true) checks.push("Vendor states it signs a BAA. Get the signed BAA before entering any client information.");
    else if (baa === false) checks.push("The catalog records that this vendor does not sign a BAA. Do not store client information in it.");
    else checks.push("Whether it signs a BAA is not confirmed. Ask, and get it signed before entering any client information.");
    const cost = costBySlug.get(slug);
    if (cost?.requiresQuote) checks.push("Pricing is by quote: ask for the total at your headcount, setup fees and contract length.");
    else if (!display?.priceVerifiedOn) checks.push("HeyPsych has not checked this price against the vendor's page. Confirm the current plan and price.");
    if (ctx.option) {
      for (const u of ctx.option.uncertainties) checks.push(u.headline ? `${u.headline}. ${u.detail ?? u.reason}` : u.reason);
      for (const c of [...ctx.option.coversRequested, ...ctx.option.coversAdditional]) {
        if (c.awaitingVerification) checks.push(`${c.capabilityName}: listed by the vendor but not yet verified by HeyPsych. Confirm it works for your licenses and states.`);
        if (c.requiresAddon) checks.push(`${c.capabilityName} is a paid add-on${c.addonPriceCents ? ` (${dollars(c.addonPriceCents)}/mo)` : ""}; budget for it.`);
      }
    }
    if (meta && meta.capabilityMapStatus !== "reviewed-complete") {
      checks.push(`Ask for a demo using your own workflow (${ctx.objectNames.join(", ")}): HeyPsych has not yet completed a full feature review of this product.`);
    }
    if (billsInsurance && ctx.objectNames.some((n) => /billing|claims|insurance/i.test(n))) {
      checks.push("Ask which clearinghouse it uses, whether ERA/EOB posting is automatic, and what claims cost per month at your volume.");
    }
    items.push({ text: name, detail: [...new Set(checks)].join(" ") , tone: "neutral" });
  }
  const blocks: Block[] = [
    {
      type: "list",
      style: "check",
      items,
    },
  ];
  if (objects.some((o) => o.state === "configured" && o.assignments.some((x) => x.suggested))) {
    blocks.unshift({
      type: "callout",
      tone: "caution",
      title: "Some tools are still draft suggestions",
      text: "Practice Architect placed them as a starting point. Compare the alternatives before you commit.",
    });
  }
  return {
    id: "procurement",
    title: "Before you sign",
    intro: "Questions to settle with each vendor, from what HeyPsych could and could not confirm.",
    blocks,
  };
}

function setupsSection(decision: ArchitectureDecision): BlueprintSection | null {
  if (decision.alternatives.length === 0) return null;
  const top = decision.alternatives.slice(0, 4);
  const rows: Cell[][] = top.map((a) => [
    { text: a.products.map((p) => p.name).join(" + "), strong: a.isCurrent },
    a.isCurrent ? "Your setup" : a.labels.join(", ") || "—",
    `${dollars(a.objectives.knownMonthlyCents)}${a.objectives.unpricedCount ? ` + ${a.objectives.unpricedCount} unpriced` : ""}`,
    String(a.objectives.vendorCount),
    `${a.coverage.full} of ${a.coverage.needed}`,
    fitFloorText(a.objectives.fitFloor),
    a.isCurrent ? "—" : a.tradeoffs.join("; ") || "Same on every count",
  ]);
  const blocks: Block[] = [
    {
      type: "table",
      columns: [
        { label: "Setup" },
        { label: "Why it is shown" },
        { label: "Software / month", align: "right" },
        { label: "Vendors", align: "right" },
        { label: "Fully covered", align: "right" },
        { label: "Fit" },
        { label: "Against your setup" },
      ],
      rows,
      note: `${decision.search.claim} Shown: the top ${top.length} of ${decision.search.frontierSize} setups that no other beats on every count, at equal priorities.`,
    },
  ];
  if (decision.current?.beatenOnEveryCount) {
    blocks.push({ type: "callout", tone: "caution", title: "A setup beats yours on every count", text: "At least one complete setup is as good as your current tools on cost, vendors, coverage, fit and known prices, and better on one. Compare them in Practice Architect before you sign." });
  }
  return { id: "setups", title: "Complete setups compared", intro: "Your tools as a whole, against the other complete setups for this practice.", blocks };
}

// ============================================================================
// COMPOSER
// ============================================================================

export function composeBlueprint(params: ComposeBlueprintParams): BlueprintDocument {
  const { project, metadataMap, displayMap } = params;
  const assumptions = assumptionsFor(project);
  const headcount = clinicianHeadcount(assumptions);
  const { technology, summary } = technologyCostFor(project, metadataMap, headcount);
  const result = computeEconomics(assumptions, technology);

  const world = deriveWorldState(project);
  const objects = world.objects.filter((o) => o.state !== "not-applicable");
  const fingerprint = profileToFingerprint({ ...project.profile, providerCount: headcount });
  const products = [...metadataMap.entries()].map(([slug, metadata]) => ({
    metadata,
    name: displayMap.get(slug)?.name ?? slug,
    tagline: displayMap.get(slug)?.tagline,
  }));

  const costBySlug = new Map(summary.lines.map((l) => [l.productSlug, { monthlyCents: l.monthlyCents, requiresQuote: l.requiresQuote }]));

  // One recommendation run per chosen product, over everything it does in
  // this practice (its assigned capabilities): its own evaluation
  // (uncertainties, coverage) and the alternatives that could fill the same
  // role. The role is named by the product's catalog category.
  const contexts = new Map<string, ProductContext>();
  const alternativesBySlug = new Map<string, ProductOption[]>();
  const assignedSlugs = project.assignments.map((x) => x.productSlug);
  const internal = objects.filter((o) => o.state === "configured" && !o.definition.isExternal);
  for (const assignment of project.assignments) {
    const covering = internal.filter((o) => o.assignments.some((x) => x.productSlug === assignment.productSlug));
    if (covering.length === 0 || assignment.capabilityIds.length === 0) continue;
    const rec = recommendProductsForCapabilities({
      capabilityIds: assignment.capabilityIds,
      fingerprint,
      products,
      assignedSlugs,
      alternativeCount: 3,
    });
    const all = [rec.recommended, ...rec.alternatives, ...rec.others].filter((x): x is ProductOption => !!x);
    contexts.set(assignment.productSlug, {
      objectNames: covering.map((o) => o.definition.name),
      homeName: displayMap.get(assignment.productSlug)?.categoryLabel ?? covering[0].definition.name,
      option: all.find((x) => x.productSlug === assignment.productSlug),
    });
    alternativesBySlug.set(
      assignment.productSlug,
      all.filter((x) => !assignedSlugs.includes(x.productSlug)).slice(0, 2)
    );
  }

  const sections: BlueprintSection[] = [];
  const headline: BlueprintDocument["headline"] = [];
  const findings: { text: string; tone?: "positive" | "caution" | "negative" | "neutral" }[] = [];

  if (result.status === "complete") {
    const f = result.figures;
    headline.push(
      {
        label: "Operating profit",
        value: dollars(f.annual.operatingProfitCents),
        detail: "a year at full caseload, before owner pay and tax",
        tone: f.annual.operatingProfitCents >= 0 ? "positive" : "negative",
      },
      {
        label: "Break-even",
        value: f.breakEven.sessionsPerWeek === null ? "Not reached" : `${formatSessions(f.breakEven.sessionsPerWeek)} sessions`,
        detail:
          f.breakEven.shareOfCapacity !== null
            ? `a week across the practice, ${formatPercent(f.breakEven.shareOfCapacity)} of full caseload`
            : "costs are not covered at any volume",
      },
      { label: "Startup capital", value: dollars(f.startup.totalCents), detail: `payback: ${monthLabel(f.startup.paybackMonth).toLowerCase()}` },
      {
        label: "Practice software",
        value: `${dollars(technology.knownMonthlyCents)}/month`,
        detail:
          technology.unpricedCount > 0
            ? `+ ${technology.unpricedCount} without a published price`
            : technology.toolCount === 0
              ? "no tools chosen yet"
              : `${technology.toolCount} ${technology.toolCount === 1 ? "tool" : "tools"}`,
      }
    );

    const drivers = sensitivity(assumptions, technology);
    if (f.breakEven.shareOfCapacity !== null && f.breakEven.shareOfCapacity > 0.8) {
      findings.push({ text: `Thin margin: you need ${formatPercent(f.breakEven.shareOfCapacity)} of a full caseload just to cover costs.`, tone: "caution" });
    } else if (f.breakEven.shareOfCapacity !== null) {
      findings.push({ text: `Costs are covered at ${formatPercent(f.breakEven.shareOfCapacity)} of a full caseload (${formatSessions(f.breakEven.sessionsPerWeek ?? 0)} sessions a week).`, tone: "positive" });
    }
    if (drivers[0]) {
      const d = drivers[0];
      findings.push({ text: `Your result is most sensitive to ${d.label.toLowerCase()}: a change of this size moves operating profit by up to ${dollars(d.swingCents)} a year. Verify it first.` });
    }
    if (f.startup.rampShortfallCents > 0) {
      findings.push({ text: `While the caseload builds, operating costs exceed cash in by up to ${dollars(f.startup.rampShortfallCents)}. That is part of the startup capital.`, tone: "caution" });
    }
  } else {
    findings.push({ text: `The financial model could not run: ${result.issues.map((i) => i.message).join(" ")}`, tone: "negative" });
  }
  const open = objects.filter((o) => o.state === "unconfigured");
  if (open.length > 0) findings.push({ text: `${open.length} ${open.length === 1 ? "function has no tool or decision yet, so its cost is" : "functions have no tool or decision yet, so their cost is"} not included.`, tone: "caution" });
  if (technology.unpricedCount > 0) findings.push({ text: `${technology.unpricedCount} chosen ${technology.unpricedCount === 1 ? "tool has" : "tools have"} no published price. Get quotes before you sign.`, tone: "caution" });
  if (result.status === "complete" && result.examples.length > 0) {
    findings.push({
      text: `${result.examples.length} assumption ${result.examples.length === 1 ? "group is" : "groups are"} still example values: ${result.examples.map((k) => ASSUMPTION_LABELS[k].toLowerCase()).join(", ")}. Replace them with your own to make this Blueprint yours.`,
      tone: "caution",
    });
  }

  sections.push({
    id: "summary",
    title: "At a glance",
    blocks: [{ type: "list", style: "bullet", items: findings }],
  });
  sections.push(practiceSection(project, assumptions));
  const practiceMap = derivePracticeMap(project, metadataMap);
  sections.push(architectureSection(objects, practiceMap, costBySlug, displayMap));
  const setups = setupsSection(
    buildArchitectureDecision({
      project,
      metadataMap,
      displayMap,
      catalogVersion: params.catalogVersion,
      now: params.generatedAt,
      priorities: EQUAL_PRIORITIES,
    })
  );
  if (setups) sections.push(setups);
  const alternatives = alternativesSection(contexts, alternativesBySlug, costBySlug, displayMap);
  if (alternatives) sections.push(alternatives);
  sections.push(technologySection(summary, displayMap, headcount));

  if (result.status === "complete") {
    const f = result.figures;
    sections.push(economicsSection(assumptions, f));
    sections.push(breakEvenSection(f));
    sections.push(startupSection(assumptions, f));
    sections.push(sensitivitySection(assumptions, technology, f));
    sections.push(scenariosSection(project, assumptions, f, metadataMap));
  }

  sections.push(procurementSection(objects, contexts, metadataMap, displayMap, costBySlug, project));

  const plan = buildSetupPlan(project, world);
  sections.push({
    id: "implementation",
    title: "Implementation sequence",
    intro: "In dependency order: decisions before verification, verification before contracts, setup before moving data.",
    blocks: plan.groups.flatMap((g): Block[] => [
      { type: "paragraph", text: `${g.title}. ${g.description}` },
      { type: "list", style: "numbered", items: g.tasks.map((t) => ({ text: t.title, detail: t.detail })) },
    ]),
  });

  const learning = learningSection(project, practiceMap);
  if (learning) sections.push(learning);

  const sourceItems: Extract<Block, { type: "sources" }>["items"] = [];
  for (const line of summary.lines) {
    const display = displayMap.get(line.productSlug);
    sourceItems.push({
      label: `${line.productName}: HeyPsych profile`,
      url: profileHref(line.productSlug, display),
      checked: display?.priceVerifiedOn ? formatDay(display.priceVerifiedOn) : undefined,
      note: display?.priceVerifiedOn ? "Price checked against the vendor's page" : "Price as listed by the vendor; not yet checked by HeyPsych",
    });
    if (display?.websiteUrl) sourceItems.push({ label: `${line.productName}: vendor website`, url: display.websiteUrl });
  }
  sourceItems.push({ label: "How HeyPsych reviews tools", url: "/about/review-methodology" });

  const assumptionBlocks: Block[] = [];
  if (result.status === "complete") {
    if (result.examples.length) {
      assumptionBlocks.push({
        type: "list",
        style: "bullet",
        items: result.examples.map((k) => ({ text: `${ASSUMPTION_LABELS[k]}: example value`, tone: "caution" as const })),
      });
    }
    if (result.excluded.length) {
      assumptionBlocks.push({ type: "paragraph", text: "Not included in the numbers:" });
      assumptionBlocks.push({
        type: "list",
        style: "bullet",
        items: result.excluded.map((e) => ({ text: e.label, detail: e.reason })),
      });
    }
    assumptionBlocks.push({ type: "paragraph", text: "How the model works:" });
    assumptionBlocks.push({ type: "list", style: "bullet", items: result.caveats.map((c) => ({ text: c })) });
  }
  assumptionBlocks.push({ type: "paragraph", text: "Limitations:" });
  assumptionBlocks.push({ type: "list", style: "bullet", items: LIMITATIONS.map((t) => ({ text: t })) });

  sections.push({ id: "sources", title: "Sources", blocks: [{ type: "sources", items: sourceItems }] });
  sections.push({ id: "assumptions", title: "Assumptions, unknowns and limitations", blocks: assumptionBlocks });

  return {
    kind: "practice-launch-blueprint",
    id: params.id,
    title: "Practice Launch Blueprint",
    practiceName: project.name,
    generatedAt: params.generatedAt,
    sample: params.sample ?? false,
    versions: {
      methodology: BLUEPRINT_METHODOLOGY_VERSION,
      economicsModel: ECONOMICS_MODEL_VERSION,
      catalog: params.catalogVersion,
      evaluator: BLUEPRINT_EVALUATOR_VERSION,
    },
    headline,
    sections,
  };
}
