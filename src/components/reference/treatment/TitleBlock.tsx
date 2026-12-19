/**
 * The opening of a treatment reference: where you are, what it is called,
 * the names and kind on one line, one lede that adds to the title, and, beside
 * it, what deserves attention first. For a medicine that is every boxed
 * warning and its serious risks; for a therapy or procedure, what a course is
 * like (how many sessions, how often, what happens in one). Nothing here is
 * repeated in the guide below it.
 */

import Link from "next/link";
import { FlaskConical } from "lucide-react";
import { reviewAttribution, reviewedByLine, updatedLine } from "@/domains/review/attribution";
import { Breadcrumbs } from "@/components/directory/DirectoryIntro";
import type { IllustrationId } from "@/lib/illustrations/registry";
import type { TreatmentV3 } from "@/lib/schemas/treatment-v3";
import type { TreatmentKind } from "@/domains/visual/treatment-visuals";

export const KIND_HUB: Record<TreatmentKind, { label: string; href: string; art: IllustrationId }> = {
  medication: { label: "Medications", href: "/treatments/medications", art: "treatment-medication" },
  therapy: { label: "Therapies", href: "/treatments/therapy", art: "treatment-therapy" },
  procedure: { label: "Procedures", href: "/treatments/interventional", art: "treatment-procedures" },
  supplement: { label: "Supplements", href: "/treatments/supplements", art: "treatment-complementary" },
  complementary: { label: "Complementary approaches", href: "/treatments/alternative", art: "treatment-complementary" },
  investigational: { label: "Investigational", href: "/treatments/investigational", art: "treatment-procedures" },
};

/** "Reviewed by the HeyPsych Medical Review Board · January 2026" when the board's review resolves; otherwise when it was last updated. */
function reviewLine(t: TreatmentV3): string | null {
  // The board's review, named members only when they are on its roster (src/domains/review/attribution.ts).
  const a = reviewAttribution(t.editorial);
  const by = reviewedByLine(a);
  if (by) return [by, updatedLine(a)].filter(Boolean).join(" · ");
  const iso = t.editorial?.lastUpdated ?? null;
  const d = iso ? new Date(iso) : null;
  return d && !Number.isNaN(d.getTime()) ? `Updated ${d.toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" })}` : null;
}

export function TitleBlock({
  treatment,
  kind,
  title,
  context,
  lede,
  status,
  aside,
}: {
  treatment: TreatmentV3;
  kind: TreatmentKind;
  title: string;
  /** "Zoloft · SSRI antidepressant · Prescription · Generic available", as parts. */
  context: string[];
  lede: string | null;
  /** A research or regulatory status a reader needs first. */
  status: { label: string; text: string } | null;
  /** What deserves attention first: the safety card or the course card. */
  aside: React.ReactNode;
}) {
  const hub = KIND_HUB[kind];
  const review = reviewLine(treatment);
  return (
    <header className="mx-auto max-w-[1320px] px-5 pb-9 pt-6 sm:px-8 sm:pb-12 sm:pt-8">
      <Breadcrumbs trail={[{ label: "Treatment", href: "/treatments" }, { label: hub.label, href: hub.href }]} current={title} />
      {/* No picture on a single treatment: the kind's scene would repeat on hundreds of pages and could
          read as a claim about what the treatment does (docs/active/PRODUCT.md §4). */}
      <div className={`mt-6 grid gap-x-14 gap-y-8 xl:gap-x-20 ${aside ? "lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:items-start" : ""}`}>
        <div className="min-w-0 lg:pt-2">
          <h1 itemProp="name headline" className={`hp-display ${title.length > 26 ? "max-w-[18ch]" : ""}`} style={title.length > 26 ? { fontSize: "clamp(2.5rem, 1.6rem + 3vw, 4.25rem)" } : undefined}>
            {title}
          </h1>
          {context.length > 0 && (
            // Each part's dot sits in the gap before it; the first part on any line has its dot clipped, so a wrapped line never starts with one.
            <p className="mt-4 overflow-hidden text-[17px] leading-snug text-label-secondary sm:text-[19px]">
              <span className="-ml-6 flex flex-wrap gap-y-1">
                {context.map((c) => (
                  <span key={c} className="relative ml-6 before:absolute before:-left-[15px] before:text-label-quaternary before:content-['·']">
                    {c}
                  </span>
                ))}
              </span>
            </p>
          )}
          {lede && (
            <p itemProp="abstract" className="hp-lede mt-5 max-w-[40rem] text-label-primary">
              {lede}
            </p>
          )}
          {status && (
            <p className="mt-5 flex max-w-[40rem] gap-3 text-[15.5px] leading-relaxed text-label-primary">
              <FlaskConical aria-hidden className="mt-1 h-[18px] w-[18px] shrink-0 text-mist-700" />
              <span>
                <strong className="font-semibold">{status.label}.</strong> {status.text}
              </span>
            </p>
          )}
          {review && (
            <p className="mt-6 text-[13.5px] text-label-tertiary">
              {review} ·{" "}
              <Link href="/about/review-methodology" className="inline-flex min-h-6 items-center underline decoration-separator-opaque underline-offset-4 hover:text-label-secondary">
                How we review
              </Link>
            </p>
          )}
        </div>
        {aside && <div className="min-w-0">{aside}</div>}
      </div>
    </header>
  );
}
