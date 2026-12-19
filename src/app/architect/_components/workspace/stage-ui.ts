/**
 * How the five domains of a practice look: their names, what happens in
 * each, and one line icon at one stroke weight. Presentation only; which
 * functions a domain holds and their state come from the practice map.
 */

import { ClipboardList, CreditCard, DoorClosed, Heart, Layers } from "lucide-react";
import type { JourneyStageId, MapStation } from "@/domains/architect/world/practice-map";

export type IconType = React.ComponentType<{ className?: string; "aria-hidden"?: boolean | "true" | "false"; strokeWidth?: number; style?: React.CSSProperties }>;

export const STAGE_UI: Record<JourneyStageId, { title: string; note: string; icon: IconType }> = {
  found: { title: "Access", note: "How clients find you and ask for care", icon: DoorClosed },
  welcome: { title: "Intake", note: "Booking, screening, paperwork and staying in touch", icon: ClipboardList },
  care: { title: "Care", note: "Sessions, notes and records", icon: Heart },
  paid: { title: "Billing", note: "Payments, claims and collections", icon: CreditCard },
  run: { title: "Operations", note: "Running the practice behind the care", icon: Layers },
};

/** Where each domain sits on the model's ring, in degrees clockwise from twelve: Access, then Intake, Billing, Operations and Care. */
export const DOMAIN_ANGLE: Record<JourneyStageId, number> = { found: 315, welcome: 45, paid: 120, run: 180, care: 240 };

export const STATE_WORDS: Record<MapStation["state"], { text: string; tone: string }> = {
  supported: { text: "Covered", tone: "text-botanical-700" },
  partial: { text: "Partly covered", tone: "text-caution-800" },
  open: { text: "Not decided", tone: "text-caution-800" },
  elsewhere: { text: "Handled outside software", tone: "text-label-secondary" },
  "not-needed": { text: "Not needed", tone: "text-label-tertiary" },
  external: { text: "Arranged outside software", tone: "text-label-secondary" },
};

/** A headline fragment read on its own: "$228 more a year" means the practice earns more, so it says so. */
export function plainFragment(text: string): string {
  const year = text.match(/^(\$[\d,]+) (more|less) a year$/);
  if (year) return `Earns ${year[1]} ${year[2]} a year`;
  const first = text.match(/^(\$[\d,]+) (more|less) in the first 12 months$/);
  if (first) return `Brings in ${first[1]} ${first[2]} in the first 12 months`;
  return text.replace(/^./, (c) => c.toUpperCase());
}
