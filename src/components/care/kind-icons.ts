/**
 * One icon per kind of help, used wherever a kind is named in Find care: the
 * "Who does what" explanation and every app or online service row. The same
 * kind looks the same from the hub to a need page, so an app is never
 * mistaken for a therapist and peer support never for coaching. Icons speed
 * recognition; the kind is always named in words beside them.
 */

import { BookOpen, Building2, ClipboardPlus, Compass, MessagesSquare, Phone, Smartphone, Stethoscope, Users, type LucideIcon } from "lucide-react";
import type { KindOfHelpId } from "@/domains/patient-support/kinds-of-help";
import type { CareGroupId, CareKindId } from "@/domains/patient-tools/finder/model";

export const KIND_OF_HELP_ICON: Record<KindOfHelpId, LucideIcon> = {
  learning: BookOpen,
  "self-guided": Smartphone,
  "prescription-apps": ClipboardPlus,
  peer: Users,
  coaching: Compass,
  therapy: MessagesSquare,
  psychiatry: Stethoscope,
  specialized: Building2,
  crisis: Phone,
};

/** The finder's kinds (each app or service offers one). */
export const CARE_KIND_ICON: Record<CareKindId, LucideIcon> = {
  "self-guided": Smartphone,
  peer: Users,
  coaching: Compass,
  therapy: MessagesSquare,
  psychiatry: Stethoscope,
  "therapy-psychiatry": Stethoscope,
};

/** The groups options are shown in, side by side. */
export const CARE_GROUP_ICON: Record<CareGroupId, LucideIcon> = {
  "self-guided": Smartphone,
  peer: Users,
  therapy: MessagesSquare,
  psychiatry: Stethoscope,
};
