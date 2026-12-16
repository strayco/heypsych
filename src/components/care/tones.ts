/**
 * Colour for structure and category on the care and practice-software pages.
 *
 * Each tone is one of the brand families, used as a quiet ground with a
 * readable ink (all pairs meet WCAG AA for text). Practice software takes
 * its tones from the stages of the work on /explore (access: botanical,
 * delivering care: mist, getting paid: terracotta, running the practice:
 * teal), so a job reads the same colour wherever it appears. Class names are
 * written out in full so Tailwind sees them.
 */

import type { WaveTone } from "@/components/illustrations/Waves";

export type CareTone = "evergreen" | "botanical" | "mist" | "terracotta" | "teal" | "sky" | "ochre";

export interface ToneClasses {
  /** A large tinted ground (panels, tiles). */
  ground: string;
  /** A deeper tint (icon wells, selected chips). */
  well: string;
  /** Icon colour on the ground or well. */
  icon: string;
  /** Text colour that reads on the ground. */
  ink: string;
  /** A small solid marker. */
  dot: string;
  /** Hover ring for tiles on this ground. */
  ring: string;
  /** The matching banner palette. */
  wave: WaveTone;
}

export const TONES: Record<CareTone, ToneClasses> = {
  evergreen: {
    ground: "bg-evergreen-50",
    well: "bg-evergreen-100",
    icon: "text-evergreen-700",
    ink: "text-evergreen-800",
    dot: "bg-evergreen-500",
    ring: "hover:ring-evergreen-300",
    wave: "sage",
  },
  botanical: {
    ground: "bg-botanical-50",
    well: "bg-botanical-100",
    icon: "text-botanical-700",
    ink: "text-botanical-800",
    dot: "bg-botanical-400",
    ring: "hover:ring-botanical-300",
    wave: "sage",
  },
  mist: {
    ground: "bg-mist-50",
    well: "bg-mist-100",
    icon: "text-mist-600",
    ink: "text-mist-700",
    dot: "bg-mist-400",
    ring: "hover:ring-mist-300",
    wave: "mist",
  },
  terracotta: {
    ground: "bg-terracotta-50",
    well: "bg-terracotta-100",
    icon: "text-terracotta-600",
    ink: "text-terracotta-700",
    dot: "bg-terracotta-300",
    ring: "hover:ring-terracotta-200",
    wave: "terracotta",
  },
  teal: {
    ground: "bg-teal-50",
    well: "bg-teal-100",
    icon: "text-teal-700",
    ink: "text-teal-800",
    dot: "bg-teal-400",
    ring: "hover:ring-teal-300",
    wave: "sage",
  },
  sky: {
    ground: "bg-sky-50",
    well: "bg-sky-100",
    icon: "text-sky-600",
    ink: "text-sky-700",
    dot: "bg-sky-400",
    ring: "hover:ring-sky-300",
    wave: "sky",
  },
  ochre: {
    ground: "bg-caution-50",
    well: "bg-caution-100",
    icon: "text-caution-700",
    ink: "text-caution-800",
    dot: "bg-caution-400",
    ring: "hover:ring-caution-300",
    wave: "ochre",
  },
};

/** Shared button styles, so every page in these areas acts the same way. */
export const BUTTON = {
  primary:
    "inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full bg-evergreen-700 px-5 py-2.5 text-[15px] font-semibold text-white transition-colors hover:bg-evergreen-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-canvas",
  secondary:
    "inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full bg-white px-5 py-2.5 text-[15px] font-medium text-label-primary ring-1 ring-separator-opaque transition-colors hover:ring-label-tertiary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-canvas",
  warm:
    "inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full bg-terracotta-600 px-5 py-2.5 text-[15px] font-semibold text-white transition-colors hover:bg-terracotta-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-evergreen-800",
  quiet:
    "inline-flex min-h-[40px] items-center gap-1.5 rounded-full px-1 text-[15px] font-medium text-evergreen-700 underline decoration-evergreen-200 underline-offset-4 transition-colors hover:decoration-evergreen-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent",
} as const;

/** The page container every page body shares with the header. */
export const CONTAINER = "mx-auto max-w-[1320px] px-5 sm:px-8";
