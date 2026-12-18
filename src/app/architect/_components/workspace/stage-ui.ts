/**
 * How the five stages of a practice look: their names, what happens in
 * each, an icon and an illustration. Presentation only; which functions a
 * stage holds and their state come from the practice map.
 */

import { Armchair, ClipboardList, CreditCard, Settings2, Signpost } from "lucide-react";
import type { JourneyStageId, MapStation, PracticeMap } from "@/domains/architect/world/practice-map";
import type { IllustrationId } from "@/lib/illustrations/registry";

export type IconType = React.ComponentType<{ className?: string; "aria-hidden"?: boolean | "true" | "false"; strokeWidth?: number }>;

export const STAGE_UI: Record<JourneyStageId, { title: string; note: string; icon: IconType; art: IllustrationId }> = {
  found: { title: "Access", note: "How clients find you and ask for care", icon: Signpost, art: "stage-access" },
  welcome: { title: "Intake", note: "Booking, forms and staying in touch", icon: ClipboardList, art: "stage-intake" },
  care: { title: "Care", note: "Seeing clients, in person or online", icon: Armchair, art: "stage-care" },
  paid: { title: "Payment", note: "Getting paid and keeping records", icon: CreditCard, art: "stage-payment" },
  run: { title: "Operations", note: "Running the practice behind the care", icon: Settings2, art: "stage-operations" },
};

const OPEN: ReadonlySet<MapStation["state"]> = new Set(["open", "partial"]);

/** A stage's state in words: covered, or the first decision still to make. */
export function stageStatus(stage: PracticeMap["stages"][number]): { open: boolean; action: string | null; openCount: number } {
  const open = stage.stations.filter((s) => OPEN.has(s.state));
  const first = open[0];
  if (!first) return { open: false, action: null, openCount: 0 };
  return { open: true, action: first.state === "open" ? `Choose ${first.name.toLowerCase()}` : `Finish ${first.name.toLowerCase()}`, openCount: open.length };
}

export const STATE_WORDS: Record<MapStation["state"], { text: string; tone: string }> = {
  supported: { text: "Covered", tone: "text-botanical-700" },
  partial: { text: "Partly covered", tone: "text-caution-700" },
  open: { text: "Not decided", tone: "text-caution-700" },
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
