/**
 * The map's visual language for each branch: one muted hue for wayfinding
 * (never meaning by itself; every branch is also named and iconed) and one
 * icon. Kept in one place so every surface draws a branch the same way.
 */

import { DoorOpen, HeartHandshake, Layers3, UsersRound, Wallet, Users } from "lucide-react";
import type { BranchId } from "@/domains/architect/plan";

/** `ink` is the hue darkened enough to carry white text (WCAG AA at small sizes). */
export const BRANCH_STYLE: Record<BranchId, { hue: string; ink: string; tint: string; icon: typeof Users }> = {
  clients: { hue: "#4E7F8C", ink: "#36606B", tint: "rgba(78,127,140,0.12)", icon: Users },
  care: { hue: "#5E8F75", ink: "#3F6B55", tint: "rgba(94,143,117,0.13)", icon: HeartHandshake },
  tools: { hue: "#456C7E", ink: "#2F4C59", tint: "rgba(69,108,126,0.12)", icon: Layers3 },
  team: { hue: "#82677F", ink: "#634E61", tint: "rgba(130,103,127,0.12)", icon: UsersRound },
  opening: { hue: "#9A7A52", ink: "#6E5536", tint: "rgba(154,122,82,0.13)", icon: DoorOpen },
  money: { hue: "#A27B3E", ink: "#735524", tint: "rgba(162,123,62,0.13)", icon: Wallet },
};

/** Where each branch sits around the practice, in degrees (0 = right, clockwise). */
export const BRANCH_ANGLE: Record<BranchId, number> = {
  clients: -122,
  care: -58,
  tools: 0,
  team: 58,
  opening: 122,
  money: 180,
};

export const STATE_DOT: Record<string, string> = {
  covered: "#5E8F75",
  partial: "#C69E58",
  open: "#AD655E",
  outside: "#A3A69F",
  fact: "#A3A69F",
};
