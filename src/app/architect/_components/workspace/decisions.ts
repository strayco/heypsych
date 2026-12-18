/**
 * The decisions a clinician can bring to the practice, as the panel offers
 * them: a few that matter for this practice first, the rest on request.
 * Each turns the practice to its question (what opening takes, when it
 * draws level with a job) or previews its change across the practice
 * (insurance, telehealth, another clinician, other software). Nothing
 * changes until a change is applied.
 */

import { Calculator, ClipboardCheck, DoorOpen, Repeat, ShieldCheck, Sparkles, Sprout, UserPlus, Users, Video } from "lucide-react";
import type { EntryId } from "@/domains/architect/plan";
import type { PracticeProfile } from "@/domains/architect/schemas/practice-project";
import type { IconType } from "./stage-ui";

export const DECISION_UI: Record<EntryId, { label: string; icon: IconType; note: string }> = {
  insurance: { label: "Accept insurance", icon: ShieldCheck, note: "Claims, slower payment, the money" },
  telehealth: { label: "Offer telehealth", icon: Video, note: "What seeing clients online changes" },
  "add-clinician": { label: "Add a clinician", icon: UserPlus, note: "What one more adds after their pay" },
  "choose-tool": { label: "Replace software", icon: Repeat, note: "Options for one part of the work" },
  admin: { label: "Reduce admin work", icon: ClipboardCheck, note: "The work your tools leave to you" },
  improve: { label: "Improve the setup", icon: Sparkles, note: "Gaps, double spending, better setups" },
  "leave-job": { label: "Leave a job", icon: DoorOpen, note: "When it draws level with your job" },
  costs: { label: "See what it costs", icon: Calculator, note: "Where the money goes each month" },
  group: { label: "Plan a group practice", icon: Users, note: "Three clinicians, after paying two" },
  start: { label: "Start a practice", icon: Sprout, note: "What opening takes" },
};

/** Most relevant first; decisions the practice has already made step back. */
const ORDER: EntryId[] = ["insurance", "telehealth", "add-clinician", "choose-tool", "admin", "leave-job", "costs", "improve", "group", "start"];

/** Decisions this practice has already made, in words ("it takes insurance already"). */
export function decisionsMade(p: Pick<PracticeProfile, "payment" | "delivery" | "stage">): Partial<Record<EntryId, string>> {
  return {
    ...(p.payment === "both" || p.payment === "insurance" ? { insurance: "It takes insurance already" } : {}),
    ...(p.delivery === "hybrid" || p.delivery === "telehealth" ? { telehealth: "It sees clients online already" } : {}),
  };
}

/** The decisions offered first (three) and the rest, in order. */
export function decisionLists(made: Partial<Record<EntryId, string>>, active: EntryId): { first: EntryId[]; rest: EntryId[] } {
  const open = ORDER.filter((id) => !made[id]);
  const first = open.slice(0, 3);
  // The decision the practice was opened for stays in reach.
  if (!first.includes(active) && !made[active] && active !== "start") first.splice(2, 1, active);
  const rest = ORDER.filter((id) => !first.includes(id));
  return { first, rest };
}
