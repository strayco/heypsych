/**
 * PageIntro
 *
 * The opening of a section of HeyPsych: an editorial title, one plain line
 * about what is here, an optional control (usually search), and a banner of
 * layered bands in the section's palette, hanging from the top corner. The
 * banner is decorative and identical on every visit (it is drawn from the
 * page title), so each area is recognisable without a picture that could
 * misrepresent anything.
 *
 * `object` names the section (it once chose an isometric object; now it
 * chooses the palette), so existing pages keep their meaning.
 */

import Link from "next/link";
import type { ReactNode } from "react";
import { Waves, type WaveTone } from "@/components/illustrations/Waves";

export interface PageIntroCrumb {
  label: string;
  href: string;
}

type SectionId = "conditions" | "treatments" | "tools" | "care" | "clinician" | "notebook" | "reading" | "armchair" | "doorway";

const TONE: Record<SectionId, WaveTone> = {
  conditions: "sky",
  treatments: "sage",
  tools: "mist",
  care: "terracotta",
  clinician: "sage",
  notebook: "sky",
  reading: "ochre",
  armchair: "terracotta",
  doorway: "mist",
};

interface PageIntroProps {
  title: ReactNode;
  description?: ReactNode;
  /** The section this page belongs to, which sets the banner's palette. */
  object?: SectionId;
  /** A link back up one level, shown above the title. */
  parent?: PageIntroCrumb;
  /** Search, filters, or a primary action. */
  children?: ReactNode;
  /** Extra line under the controls: counts, freshness, disclaimers. */
  footnote?: ReactNode;
  /** Narrow layouts for reading pages. */
  width?: "wide" | "reading";
}

export function PageIntro({ title, description, object, parent, children, footnote, width = "wide" }: PageIntroProps) {
  const max = width === "reading" ? "max-w-[920px]" : "max-w-[1320px]";
  const seed = typeof title === "string" ? title : object ?? "heypsych";
  return (
    <section className="relative isolate overflow-hidden">
      <Waves tone={TONE[object ?? "reading"] ?? "sage"} seed={seed} className="absolute right-0 top-0 -z-10 h-[120px] w-full opacity-60 sm:h-[240px] sm:w-[58%] sm:opacity-90 [mask-image:linear-gradient(to_right,transparent,black_45%)]" />
      <div className={`mx-auto ${max} px-5 pb-10 pt-8 sm:px-8 sm:pb-12 sm:pt-12 lg:pt-14`}>
        {parent && (
          <Link href={parent.href} className="mb-5 inline-flex items-center gap-1.5 text-[14px] font-medium text-evergreen-700 hover:underline focus-visible:rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent">
            <span aria-hidden="true">←</span> {parent.label}
          </Link>
        )}
        <h1 className="hp-title max-w-[22ch] text-[40px] sm:text-[54px] lg:text-[64px]">{title}</h1>
        {description && <p className="hp-lede mt-4 max-w-[44rem]">{description}</p>}
        {children && <div className="mt-8 max-w-[52rem]">{children}</div>}
        {footnote && <p className="mt-4 text-[13px] leading-relaxed text-label-tertiary">{footnote}</p>}
      </div>
    </section>
  );
}
