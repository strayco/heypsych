/**
 * Video sessions as an operational choice, not a box ticked.
 *
 * Five things are kept apart: whether HeyPsych's rules recommend video for
 * this practice (relevance engine), which of its tools can do it (practice
 * map), whether that is in the plan HeyPsych prices or a paid add-on
 * (catalog records), and whether the practice actually sees clients online
 * (its delivery). Starting video in a practice whose subscription already
 * includes it costs nothing new: that is a finding, and the work of offering
 * it is still listed. Nothing here prices or estimates; prices come from the
 * records the cost engine reads, and a price that is not published is said
 * to be unknown.
 */

import { isCapabilityApplicable } from "../adapters/profile-to-fingerprint";
import type { ProductArchitectureMetadata } from "../schemas/product-metadata";
import { ATLAS_STAGES } from "@/domains/landscape/atlas";
import { formatDollars } from "@/domains/practice-economics";
import type { PracticeSnapshot } from "./consequences";
import { list } from "./language";

export interface VideoCarrier {
  slug: string;
  name: string;
  /** In the plan HeyPsych prices, or bought on top of it. */
  access: "included" | "add-on";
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

export function videoStatus(s: PracticeSnapshot, metadataMap: Map<string, ProductArchitectureMetadata>): VideoStatus {
  const station = s.map.stations.find((x) => x.objectId === "telehealth_display");
  const name = (slug: string) => s.map.lanes.find((l) => l.slug === slug)?.name ?? slug;
  const carriers = (station?.carriers ?? []).map((slug): VideoCarrier => {
    const cap = metadataMap.get(slug)?.capabilities.find((c) => c.capabilityId === "telehealth");
    const addon = !!cap && (cap.requiresAddon || cap.strength === "addon");
    return { slug, name: name(slug), access: addon ? "add-on" : "included", addonPriceCents: addon ? (cap?.addonPriceCents ?? null) : null };
  });
  const delivery = s.project.profile.delivery;
  return { recommended: isCapabilityApplicable("telehealth", s.project.profile), carriers, delivering: delivery === "hybrid" || delivery === "telehealth" };
}

/** Video status in a few words, for the function that does it. */
export function videoStatusText(v: VideoStatus): string {
  const names = list(v.carriers.map((c) => c.name));
  const access = !v.carriers.length
    ? "No tool here does video sessions."
    : v.carriers.every((c) => c.access === "included")
      ? `${names} ${v.carriers.length === 1 ? "includes" : "include"} video in the plan HeyPsych prices.`
      : v.carriers
          .map((c) => (c.access === "included" ? `${c.name} includes video` : c.addonPriceCents !== null ? `video is a ${formatDollars(c.addonPriceCents)} a month add-on in ${c.name}` : `video is an add-on in ${c.name} whose price is not published`))
          .join("; ")
          .replace(/^./, (x) => x.toUpperCase()) + ".";
  return `${access} ${v.delivering ? "You see clients online." : "Not in use: you see clients in person."}${v.recommended && !v.delivering ? " HeyPsych’s rules recommend having it for every practice." : ""}`;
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
  const subscription = !c.length
    ? "No tool in this practice does video sessions yet: choosing one is a new cost, shown once you choose it."
    : c.every((x) => x.access === "included")
      ? `No new subscription cost: ${names} already ${c.length === 1 ? "includes" : "include"} video sessions in the plan HeyPsych prices.`
      : c
          .filter((x) => x.access === "add-on")
          .map((x) => (x.addonPriceCents !== null ? `Video is a paid add-on in ${x.name} (${formatDollars(x.addonPriceCents)} a month), already counted in your software because the setup includes video.` : `Video is a paid add-on in ${x.name} whose price is not published, so software is a floor.`))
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
