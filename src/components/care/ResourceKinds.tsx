/**
 * The resources hub's few main routes (docs/active/PRODUCT.md §3, Hub): what
 * a visitor can do with HeyPsych's resources, each with the two or three
 * places most people go first. Screeners to bring to an appointment, support
 * lines and groups, apps and online care for the days in between, and
 * guides to keep learning (journey: Find care → Discover resources →
 * Continue learning). Server-rendered plain links; no counts, no ranking.
 */

import Link from "next/link";
import { ArrowRight, BookOpen, ClipboardCheck, HeartHandshake, Smartphone, type LucideIcon } from "lucide-react";

interface Kind {
  id: string;
  title: string;
  line: string;
  href: string;
  icon: LucideIcon;
  first: { label: string; href: string }[];
}

export const RESOURCE_KINDS: Kind[] = [
  {
    id: "screeners",
    title: "Screeners",
    line: "Short questionnaires to take before an appointment and bring with you. None of them diagnoses.",
    href: "/resources/assessments-screeners",
    icon: ClipboardCheck,
    first: [
      { label: "PHQ-9, depression", href: "/resources/phq-9" },
      { label: "GAD-7, anxiety", href: "/resources/gad-7" },
      { label: "ASRS, adult ADHD", href: "/resources/asrs-v1-1" },
    ],
  },
  {
    id: "support",
    title: "Support lines and groups",
    line: "Crisis and support lines, organizations, and groups of people who have been there.",
    href: "/resources/support-community",
    icon: HeartHandshake,
    first: [
      { label: "Crisis lines", href: "/resources/support-community/immediate-crisis" },
      { label: "Organizations and communities", href: "/resources/support-community/organizations-communities" },
    ],
  },
  {
    id: "apps",
    title: "Apps and online care",
    line: "Self-guided apps, peer support, and therapy and psychiatry online, with what each costs and how it handles your data.",
    href: "/tools",
    icon: Smartphone,
    first: [
      { label: "Sleep", href: "/tools/sleep" },
      { label: "Anxiety and stress", href: "/tools/anxiety-stress" },
      { label: "Low mood", href: "/tools/mood-depression" },
    ],
  },
  {
    id: "guides",
    title: "Guides",
    line: "Plain-language guides to conditions, treatments and getting care.",
    href: "/learn",
    icon: BookOpen,
    first: [
      { label: "Your first therapy session", href: "/learn/how-to-find-therapist#your-first-appointment" },
      { label: "Finding a therapist", href: "/learn/how-to-find-therapist" },
      { label: "CBT explained", href: "/learn/cbt-explained" },
    ],
  },
];

export function ResourceKinds({ kinds = RESOURCE_KINDS }: { kinds?: Kind[] }) {
  return (
    <ul role="list" className="grid gap-x-12 border-t border-separator md:grid-cols-2">
      {kinds.map((k) => {
        const Icon = k.icon;
        return (
          <li key={k.id} className="border-b border-separator py-6 sm:py-7">
            <div className="flex items-start gap-4">
              <span aria-hidden className="mt-0.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-ivory text-evergreen-800 ring-1 ring-black/[0.06] shadow-[0_2px_6px_rgba(74,67,54,0.08)]">
                <Icon className="h-5 w-5" strokeWidth={1.6} />
              </span>
              <div className="min-w-0">
                <h2 className="hp-heading text-[24px] sm:text-[27px]">
                  <Link href={k.href} className="group inline-flex items-baseline gap-2 hover:text-evergreen-800 focus-visible:rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent">
                    {k.title}
                    <ArrowRight aria-hidden className="h-5 w-5 shrink-0 self-center text-evergreen-700 transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none" />
                  </Link>
                </h2>
                <p className="mt-1.5 max-w-[34rem] text-[15.5px] leading-relaxed text-label-secondary">{k.line}</p>
                <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-0.5">
                  {k.first.map((f) => (
                    <li key={f.href}>
                      <Link href={f.href} className="inline-flex min-h-9 items-center text-[15px] font-medium text-evergreen-800 underline decoration-evergreen-200 underline-offset-4 hover:decoration-evergreen-700">
                        {f.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
