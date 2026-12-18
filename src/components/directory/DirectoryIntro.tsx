/**
 * The opening of a reference directory page: where you are (the same
 * breadcrumb trail as condition and treatment pages), an editorial title,
 * one plain line, then whatever the page is for (search, a primary action).
 * A wave banner in the area's tone hangs from the top corner, so each area
 * is recognisable at a glance; it is decorative and drawn from the seed.
 *
 * Server-safe: no client state, usable from server and client components.
 */

import Link from "next/link";
import type { ReactNode } from "react";
import { Waves, type WaveTone } from "@/components/illustrations/Waves";

export interface Crumb {
  label: string;
  href: string;
}

export function Breadcrumbs({ trail, current, className = "" }: { trail: Crumb[]; current?: string; className?: string }) {
  if (trail.length === 0) return null;
  return (
    <nav aria-label="Breadcrumb" className={`text-[14px] text-label-tertiary ${className}`}>
      <ol className="flex flex-wrap items-center gap-1.5">
        {trail.map((c, i) => (
          <li key={c.href} className="flex items-center gap-1.5">
            {i > 0 && <span aria-hidden>›</span>}
            {/* At least 24px tall to tap (WCAG 2.2 target size), at the same text size. */}
            <Link href={c.href} className="inline-flex min-h-6 items-center rounded font-medium text-evergreen-700 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent">
              {c.label}
            </Link>
          </li>
        ))}
        {current && (
          <li className="flex items-center gap-1.5">
            <span aria-hidden>›</span>
            <span aria-current="page" className="text-label-secondary">
              {current}
            </span>
          </li>
        )}
      </ol>
    </nav>
  );
}

export function DirectoryIntro({
  title,
  description,
  tone = "sage",
  seed,
  trail = [],
  current,
  children,
  footnote,
  aside,
  compact = false,
  quiet = true,
}: {
  title: ReactNode;
  description?: ReactNode;
  tone?: WaveTone;
  /** Varies the banner; defaults to the title. */
  seed?: string;
  /** Ancestors, from Reference down. */
  trail?: Crumb[];
  /** The current page's short name in the trail (defaults to the title). */
  current?: string;
  /** Search, filters or a primary action. */
  children?: ReactNode;
  /** One quiet line under the controls. */
  footnote?: ReactNode;
  /** Desktop-only companion on the right (an illustration, a key fact). */
  aside?: ReactNode;
  /** Less space below, when the page's first section follows closely. */
  compact?: boolean;
  /** No banner (the default): a typographic opening. The wave banner is decorative and repeats across
   * unrelated subjects (docs/active/PRODUCT.md §5), so it is opt-in with quiet={false}. */
  quiet?: boolean;
}) {
  const label = typeof title === "string" ? title : undefined;
  return (
    // Not overflow-hidden (the banner's own SVG viewport clips it), and raised above what follows,
    // so a search field's suggestions can open over the page below.
    <section className="relative isolate z-20">
      {!quiet && (
        <Waves
          tone={tone}
          seed={seed ?? label ?? "heypsych"}
          className="absolute right-0 top-0 -z-10 h-[112px] w-full opacity-60 sm:h-[240px] sm:w-[58%] sm:opacity-90 [mask-image:linear-gradient(to_right,transparent,black_45%)]"
        />
      )}
      <div className={`mx-auto max-w-[1320px] px-5 pt-6 sm:px-8 sm:pt-8 ${compact ? "pb-6 sm:pb-8" : "pb-9 sm:pb-12"}`}>
        <Breadcrumbs trail={trail} current={trail.length > 0 ? current ?? label : undefined} />
        <div className={aside ? "lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,400px)] lg:items-end lg:gap-14" : undefined}>
          <div className="min-w-0">
            <h1 className={`hp-title max-w-[22ch] text-[40px] sm:text-[54px] lg:text-[64px] ${trail.length > 0 ? "mt-5 sm:mt-6" : ""}`}>{title}</h1>
            {description && <p className="hp-lede mt-4 max-w-[44rem]">{description}</p>}
            {children && <div className="mt-7 max-w-[52rem]">{children}</div>}
            {footnote && <p className="mt-4 text-[13px] leading-relaxed text-label-tertiary">{footnote}</p>}
          </div>
          {aside && <div className="hidden lg:block">{aside}</div>}
        </div>
      </div>
    </section>
  );
}
