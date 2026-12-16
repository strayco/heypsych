"use client";

/**
 * SupportEntry — "What brings you here?"
 *
 * The first step after a visitor chooses "Find my way" on the homepage.
 *
 * Plain-language starting points, each leading to an existing HeyPsych
 * experience. Choosing one is navigation, not assessment: nothing is scored,
 * stored, or inferred, and no option implies a diagnosis or a level of
 * urgency. Analytics records only which starting point was chosen (an id such
 * as "understand"), never anything a visitor writes or answers.
 *
 * Destinations are deliberately existing routes. "Treatment or support"
 * continues to the existing care-type choice on this page. Each starting
 * point has its own colour and icon so it can be found at a glance.
 */

import Link from "next/link";
import { ArrowRight, Compass, HeartHandshake, Lightbulb, Smartphone, Stethoscope, Sprout, type LucideIcon } from "lucide-react";
import { trackIntentSelect } from "@/lib/analytics/product-events";
import { LEAF_PATHS } from "@/components/brand/Wordmark";

export interface SupportStartingPoint {
  id: string;
  label: string;
  leadsTo: string;
  href: string;
}

export const SUPPORT_STARTING_POINTS: SupportStartingPoint[] = [
  {
    id: "support",
    label: "I'm looking for treatment or support.",
    leadsTo: "One safety question, then a next step that updates as you answer. About a minute. Your answers stay on this device.",
    href: "/find-support?need=support",
  },
  {
    id: "understand",
    label: "I'm trying to understand what I'm experiencing.",
    leadsTo: "Look up what you're noticing, in plain language.",
    href: "/symptoms",
  },
  {
    id: "someone",
    label: "I'm helping someone I care about.",
    leadsTo: "Groups and programs for families, partners, and friends.",
    href: "/resources/support-community/organizations-communities",
  },
  {
    id: "professional",
    label: "I'm looking for a mental health professional.",
    leadsTo: "Therapy and psychiatry services you can compare.",
    href: "/tools/find-support",
  },
  {
    id: "tools",
    label: "I'm exploring tools that might help.",
    leadsTo: "Apps and digital tools for things like sleep, stress, and mood.",
    href: "/tools",
  },
  {
    id: "unsure",
    label: "I'm not sure where to start.",
    leadsTo: "Short, plain-language guides to begin with.",
    href: "/learn",
  },
];

const LOOK: Record<string, { icon: LucideIcon; ground: string; well: string; icon_: string; ring: string }> = {
  support: { icon: Sprout, ground: "bg-evergreen-800", well: "bg-white/[0.12]", icon_: "text-botanical-200", ring: "" },
  understand: { icon: Lightbulb, ground: "bg-sky-50", well: "bg-sky-100", icon_: "text-sky-600", ring: "hover:ring-sky-200" },
  someone: { icon: HeartHandshake, ground: "bg-terracotta-50", well: "bg-terracotta-100", icon_: "text-terracotta-600", ring: "hover:ring-terracotta-200" },
  professional: { icon: Stethoscope, ground: "bg-botanical-50", well: "bg-botanical-100", icon_: "text-botanical-700", ring: "hover:ring-botanical-200" },
  tools: { icon: Smartphone, ground: "bg-mist-50", well: "bg-mist-100", icon_: "text-mist-600", ring: "hover:ring-mist-200" },
  unsure: { icon: Compass, ground: "bg-ivory", well: "bg-ivory-deep", icon_: "text-label-secondary", ring: "hover:ring-separator-opaque" },
};

const PLACE = ["sm:col-span-2 lg:col-span-2 lg:row-span-2", "", "", "", "", "sm:col-span-2 lg:col-span-4"];

export function SupportEntry() {
  return (
    <ul role="list" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {SUPPORT_STARTING_POINTS.map((point, i) => {
        const look = LOOK[point.id] ?? LOOK.unsure;
        const Icon = look.icon;
        const primary = i === 0;
        const wide = i === SUPPORT_STARTING_POINTS.length - 1;
        return (
          <li key={point.id} className={PLACE[i] ?? ""}>
            <Link
              href={point.href}
              onClick={() => trackIntentSelect(`find_support:${point.id}`)}
              className={`group relative isolate flex h-full overflow-hidden rounded-[26px] ring-1 ring-transparent transition-[box-shadow,transform] duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-canvas motion-reduce:transition-none ${look.ground} ${look.ring} ${
                primary ? "flex-col justify-between p-6 shadow-elevated hover:-translate-y-0.5 sm:p-8" : wide ? "items-center gap-4 px-5 py-4 sm:px-6" : "items-start gap-4 p-5 hover:-translate-y-0.5 sm:flex-col sm:gap-0 sm:p-6"
              } motion-reduce:hover:translate-y-0`}
            >
              {primary && (
                <svg aria-hidden className="pointer-events-none absolute -bottom-16 -right-8 h-[260px] w-[260px] opacity-[0.12] sm:h-[320px] sm:w-[320px]" viewBox="0 0 64 64">
                  <path fill="#8AB98C" d={LEAF_PATHS.sage} />
                  <path fill="#FFFFFF" d={LEAF_PATHS.evergreen} />
                </svg>
              )}
              <span className={`relative flex shrink-0 items-center justify-center rounded-[14px] ${look.well} ${look.icon_} ${primary ? "h-12 w-12" : "h-11 w-11"}`}>
                <Icon aria-hidden className={primary ? "h-6 w-6" : "h-5 w-5"} />
              </span>
              <span className={`relative min-w-0 flex-1 ${primary ? "mt-8 sm:mt-12" : wide ? "" : "sm:mt-5"}`}>
                <span className={`block font-semibold leading-snug ${primary ? "hp-title text-[28px] text-white sm:text-[36px]" : "text-[17px] text-label-primary group-hover:text-evergreen-800"}`}>{point.label}</span>
                <span className={`mt-2 block leading-relaxed ${primary ? "max-w-[30rem] text-[16px] text-white/80" : "text-[14.5px] text-label-secondary"}`}>{point.leadsTo}</span>
              </span>
              {primary ? (
                <span className="relative mt-6 inline-flex min-h-[48px] w-fit items-center gap-2 rounded-full bg-white px-5 text-[15px] font-semibold text-evergreen-800">
                  Start here <ArrowRight aria-hidden className="h-4 w-4 transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none" />
                </span>
              ) : (
                <ArrowRight aria-hidden className={`h-5 w-5 shrink-0 text-label-tertiary transition-transform group-hover:translate-x-0.5 group-hover:text-evergreen-700 motion-reduce:transition-none ${wide ? "" : "mt-3 sm:mt-auto sm:self-end"}`} />
              )}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
