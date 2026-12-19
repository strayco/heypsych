/**
 * The natural next stage(s) of a patient journey, at the natural end of a
 * page (Understand → Assess → Explore treatment → Find care → Discover
 * resources → Continue learning). Two or three steps worded for the page,
 * never a menu of everything and never a repeat of what the page already
 * showed. Each step names its stage quietly, so a visitor knows where the
 * link leads before following it. Server-rendered plain links.
 */

import Link from "next/link";
import { ArrowRight, BookOpen, ClipboardCheck, HeartHandshake, MapPin, Pill, Sun, type LucideIcon } from "lucide-react";

export type JourneyStage = "understand" | "assess" | "treatment" | "care" | "resources" | "learning";

const STAGE: Record<JourneyStage, { label: string; icon: LucideIcon }> = {
  understand: { label: "Understand", icon: Sun },
  assess: { label: "Assess", icon: ClipboardCheck },
  treatment: { label: "Treatment", icon: Pill },
  care: { label: "Find care", icon: MapPin },
  resources: { label: "Resources", icon: HeartHandshake },
  learning: { label: "Keep learning", icon: BookOpen },
};

export interface JourneyStep {
  stage: JourneyStage;
  title: string;
  line: string;
  href: string;
}

export function JourneyNext({
  title,
  steps,
  id = "next-steps",
  layout = "row",
}: {
  title: string;
  steps: JourneyStep[];
  id?: string;
  /** "row": side by side from a tablet or laptop up; "list": one column, for a reading measure. */
  layout?: "row" | "list";
}) {
  if (steps.length === 0) return null;
  const columns = layout === "list" ? "" : steps.length >= 3 ? "lg:grid-cols-3" : "md:grid-cols-2";
  return (
    <nav aria-labelledby={`${id}-title`} className="border-t border-separator pt-10 sm:pt-12">
      <h2 id={`${id}-title`} className="hp-heading">
        {title}
      </h2>
      <ul role="list" className={`mt-6 grid gap-x-10 ${columns}`}>
        {steps.map((s) => {
          const { icon: Icon, label } = STAGE[s.stage];
          return (
            <li key={s.href} className="border-t border-separator">
              <Link href={s.href} className="group flex items-start gap-4 py-5 focus-visible:rounded-[14px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-4 focus-visible:ring-offset-canvas">
                <span aria-hidden className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-ivory text-evergreen-800 ring-1 ring-black/[0.06]">
                  <Icon className="h-[18px] w-[18px]" strokeWidth={1.7} />
                </span>
                <span className="min-w-0">
                  <span className="block text-[13.5px] font-medium text-label-tertiary">{label}</span>
                  <span className="mt-1 flex items-center gap-1.5 text-[17px] font-semibold leading-snug text-label-primary group-hover:text-evergreen-800">
                    {s.title}
                    <ArrowRight aria-hidden className="h-4 w-4 shrink-0 text-evergreen-700 transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none" />
                  </span>
                  <span className="mt-1 block text-[15px] leading-relaxed text-label-secondary">{s.line}</span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
