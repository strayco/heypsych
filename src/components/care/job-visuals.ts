/**
 * How each practice-software job is drawn: an icon and a tone. Tones follow
 * the stages of the work on /explore, so "Write notes faster" sits in the
 * same colour as delivering care there, and "Get paid" in getting paid.
 * Decorative only: every job is always named in words.
 */

import {
  AudioLines,
  Gauge,
  GraduationCap,
  Handshake,
  LayoutDashboard,
  Receipt,
  ShieldCheck,
  Signpost,
  Video,
  type LucideIcon,
} from "lucide-react";
import type { CareTone } from "./tones";

export interface JobVisual {
  icon: LucideIcon;
  tone: CareTone;
  /** The area of /explore holding this work (opens it: /explore#records). */
  area: string;
}

const VISUALS: Record<string, JobVisual> = {
  "ehr-practice-management": { icon: LayoutDashboard, tone: "evergreen", area: "records" },
  "malpractice-insurance": { icon: ShieldCheck, tone: "teal", area: "compliance" },
  "ai-scribe-documentation": { icon: AudioLines, tone: "mist", area: "ai-notes" },
  "billing-rcm": { icon: Receipt, tone: "terracotta", area: "insurance" },
  "provider-networks": { icon: Handshake, tone: "terracotta", area: "credentialing" },
  "marketing-patient-acquisition": { icon: Signpost, tone: "botanical", area: "being-found" },
  "telehealth-communication": { icon: Video, tone: "mist", area: "telehealth" },
  "measurement-outcomes": { icon: Gauge, tone: "mist", area: "measurement" },
  "credentialing-workforce": { icon: GraduationCap, tone: "teal", area: "licensure" },
};

const FALLBACK: JobVisual = { icon: LayoutDashboard, tone: "evergreen", area: "records" };

export function jobVisual(slug: string): JobVisual {
  return VISUALS[slug] ?? FALLBACK;
}
