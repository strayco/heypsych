/**
 * Video sessions as an operational choice, not a box ticked.
 *
 * Five things are kept apart: whether HeyPsych's rules recommend video for
 * this practice (relevance engine), which of its tools can do it (practice
 * map), whether that is in the plan the setup is priced on or a paid add-on
 * (the cost engine's priced plan, read with `planIncludes`, and the catalog
 * records), and whether the practice actually sees clients online (its
 * delivery). Starting video in a practice whose priced plan already includes
 * it, at the same plan and price before and after, costs nothing new: that
 * is a finding, and the work of offering it is still listed. When starting
 * video moves a tool to another plan or price, that move is the finding.
 * Nothing here prices or estimates; prices come from the cost engine, and a
 * price that is not published is said to be unknown.
 */

import { isCapabilityApplicable } from "../adapters/profile-to-fingerprint";
import { planIncludes } from "../engines/cost-engine";
import type { ProductArchitectureMetadata } from "../schemas/product-metadata";
import type { ProjectCostLine } from "../services/project-summary-service";
import { ATLAS_STAGES } from "@/domains/landscape/atlas";
import { formatDollars } from "@/domains/practice-economics";
import type { PracticeSnapshot } from "./consequences";
import { list } from "./language";

export interface VideoCarrier {
  slug: string;
  name: string;
  /**
   * In the plan the setup is priced on, bought on top of it, left out of that
   * plan by its own limits, or not knowable (the plan is not in the record).
   */
  access: "included" | "add-on" | "not-in-plan" | "unknown";
  /** The published plan the setup is priced on, when the cost engine names one (cheaper plans were ruled out). */
  plan?: string;
  /** The add-on's recorded price a month, or null when it is not published. */
  addonPriceCents: number | null;
}

export interface VideoStatus {
  /** HeyPsych's rules count video as work this practice needs or should have. */
  recommended: boolean;
  /** The tools in this practice that can do video sessions. */
  carriers: VideoCarrier[];
  /** The practice sees clients online. */
  delivering: boolean;
}

const lineOf = (s: PracticeSnapshot, slug: string): ProjectCostLine | undefined => s.model.cost.lines.find((l) => l.productSlug === slug);

export function videoStatus(s: PracticeSnapshot, metadataMap: Map<string, ProductArchitectureMetadata>): VideoStatus {
  const station = s.map.stations.find((x) => x.objectId === "telehealth_display");
  const name = (slug: string) => s.map.lanes.find((l) => l.slug === slug)?.name ?? slug;
  const carriers = (station?.carriers ?? []).map((slug): VideoCarrier => {
    const metadata = metadataMap.get(slug);
    const cap = metadata?.capabilities.find((c) => c.capabilityId === "telehealth");
    const addon = !!cap && (cap.requiresAddon || cap.strength === "addon");
    if (addon) return { slug, name: name(slug), access: "add-on", addonPriceCents: cap?.addonPriceCents ?? null };
    // The plan the setup is actually priced on. With no plan named, no plan was ruled out for the work this
    // tool carries here (video among it), so the plan priced is one that includes it.
    const plan = lineOf(s, slug)?.plan;
    const inPlan = plan ? planIncludes(metadata, plan, "telehealth") : true;
    return { slug, name: name(slug), access: inPlan === null ? "unknown" : inPlan ? "included" : "not-in-plan", ...(plan ? { plan } : {}), addonPriceCents: null };
  });
  const delivery = s.project.profile.delivery;
  return { recommended: isCapabilityApplicable("telehealth", s.project.profile), carriers, delivering: delivery === "hybrid" || delivery === "telehealth" };
}

/** Where video sits for one tool, as part of a sentence ("ICANotes includes video on its Full-Time plan, the one HeyPsych prices"). */
function accessWords(c: VideoCarrier): string {
  switch (c.access) {
    case "included":
      return c.plan ? `${c.name} includes video on its ${c.plan} plan, the one HeyPsych prices` : `${c.name} includes video in the plan HeyPsych prices`;
    case "add-on":
      return c.addonPriceCents !== null ? `video is a ${formatDollars(c.addonPriceCents)} a month add-on in ${c.name}` : `video is an add-on in ${c.name} whose price is not published`;
    case "not-in-plan":
      return `video is not in ${c.name}’s ${c.plan} plan, the one HeyPsych prices`;
    case "unknown":
      return `whether ${c.name}’s ${c.plan} plan includes video is not in HeyPsych’s records`;
  }
}

/** Video status in a few words, for the function that does it. */
export function videoStatusText(v: VideoStatus): string {
  const names = list(v.carriers.map((c) => c.name));
  const access = !v.carriers.length
    ? "No tool here does video sessions."
    : v.carriers.length > 1 && v.carriers.every((c) => c.access === "included" && !c.plan)
      ? `${names} include video in the plans HeyPsych prices.`
      : v.carriers
          .map(accessWords)
          .join("; ")
          .replace(/^./, (x) => x.toUpperCase()) + ".";
  return `${access} ${v.delivering ? "You see clients online." : "You see clients in person now."}${v.recommended && !v.delivering ? " HeyPsych’s rules recommend having it for every practice." : ""}`;
}

/** What the atlas records a practice must meet to use tools for video sessions. */
function videoRequirement(): string | null {
  for (const stage of ATLAS_STAGES) for (const area of stage.areas) if ((area.capabilities as string[]).includes("telehealth") && area.requirements?.length) return area.requirements[0];
  return null;
}

export interface VideoStart {
  /** What it does to the subscription: the finding, stated even when it is nothing. */
  subscription: string;
  /** The work of offering it, which does not go away when the software already has it. */
  work: string[];
}

/**
 * What starting video sessions takes, when a change makes a practice that
 * saw clients only in person see them online too (or only online). Null for
 * any other change.
 */
export function videoStart(before: PracticeSnapshot, after: PracticeSnapshot, metadataMap: Map<string, ProductArchitectureMetadata>): VideoStart | null {
  const b = videoStatus(before, metadataMap);
  const a = videoStatus(after, metadataMap);
  if (b.delivering || !a.delivering) return null;
  const c = a.carriers;
  const names = list(c.map((x) => x.name));
  // Before saying nothing new is paid: the plan and price each video tool is priced on, before and after.
  const moves = c
    .map((x) => ({ x, was: lineOf(before, x.slug), now: lineOf(after, x.slug) }))
    .filter(({ was, now }) => !was || !now || (was.plan ?? "") !== (now.plan ?? "") || was.monthlyCents !== now.monthlyCents || was.requiresQuote !== now.requiresQuote);
  const moved = moves.map(({ x, was, now }) => {
    const plan = now?.plan ? `its ${now.plan} plan` : "a plan that includes them";
    if (!now || now.requiresQuote) return `Video sessions put ${x.name} on ${plan}, priced by quote, so software is a floor.`;
    if (now.monthlyCents === null) return `Video sessions put ${x.name} on ${plan}, whose price is not published, so software is a floor.`;
    if (!was || was.monthlyCents === null) return `Video sessions put ${x.name} on ${plan}: ${formatDollars(now.monthlyCents)} a month.`;
    if ((was.plan ?? "") === (now.plan ?? "")) return `Video sessions change what ${x.name} costs: ${formatDollars(now.monthlyCents)} a month instead of ${formatDollars(was.monthlyCents)}.`;
    return `Video sessions move ${x.name} to ${plan}: ${formatDollars(now.monthlyCents)} a month instead of ${formatDollars(was.monthlyCents)}${was.plan ? ` on ${was.plan}` : ""}.`;
  });
  const where = c.length === 1 && c[0].plan ? `on its ${c[0].plan} plan, the one HeyPsych prices` : `in the ${c.length === 1 ? "plan" : "plans"} HeyPsych prices`;
  const subscription = !c.length
    ? "No tool in this practice does video sessions yet: choosing one is a new cost, shown once you choose it."
    : moved.length
      ? moved.join(" ")
      : c.every((x) => x.access === "included")
        ? `No new subscription cost: ${names} already ${c.length === 1 ? "includes" : "include"} video sessions ${where}.`
        : c
            .filter((x) => x.access !== "included")
            .map((x) =>
              x.access === "add-on"
                ? x.addonPriceCents !== null
                  ? `Video is a paid add-on in ${x.name} (${formatDollars(x.addonPriceCents)} a month), already counted in your software because the setup includes video.`
                  : `Video is a paid add-on in ${x.name} whose price is not published, so software is a floor.`
                : `${accessWords(x).replace(/^./, (y) => y.toUpperCase())}.`
            )
            .join(" ");
  const equipment = after.model.assumptions.startupCosts.find((s) => s.id === "equipment");
  const requirement = videoRequirement();
  const work = [
    equipment
      ? `Equipment: your setup costs include ${equipment.label.toLowerCase()} (${formatDollars(equipment.cents)}).`
      : "Equipment: a camera, a headset and a private, quiet space. They are not in your setup costs; add them there if you need to buy any.",
    "Booking: decide how clients choose a video session when they book, and how they receive the link.",
    "Starting with clients: tell them how to join, and agree what happens if the connection drops.",
    "Notes: record in each session’s note whether it was in person or by video.",
    ...(requirement ? [`The video tool: ${requirement.charAt(0).toLowerCase()}${requirement.slice(1)}`] : []),
  ];
  return { subscription, work };
}
