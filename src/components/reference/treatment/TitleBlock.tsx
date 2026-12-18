/**
 * The opening of a treatment reference: where you are, what it is called and
 * what kind of treatment it is, one sentence on what it is, the few facts a
 * reader scans in seconds, and anything that must be known before reading on
 * (a boxed warning, a research status), calm but not missable.
 */

import { reviewAttribution, reviewedByLine, updatedLine } from "@/domains/review/attribution";
import Link from "next/link";
import { Check, FlaskConical, ShieldAlert } from "lucide-react";
import { Breadcrumbs } from "@/components/directory/DirectoryIntro";
import type { IllustrationId } from "@/lib/illustrations/registry";
import type { TreatmentV3 } from "@/lib/schemas/treatment-v3";
import type { ConditionUse } from "@/domains/treatments/experience/model";
import { conditionLabel, type TreatmentKind } from "@/domains/visual/treatment-visuals";

export const KIND_HUB: Record<TreatmentKind, { label: string; href: string; art: IllustrationId }> = {
  medication: { label: "Medications", href: "/treatments/medications", art: "treatment-medication" },
  therapy: { label: "Therapies", href: "/treatments/therapy", art: "treatment-therapy" },
  procedure: { label: "Procedures", href: "/treatments/interventional", art: "treatment-procedures" },
  supplement: { label: "Supplements", href: "/treatments/supplements", art: "treatment-complementary" },
  complementary: { label: "Complementary approaches", href: "/treatments/alternative", art: "treatment-complementary" },
  investigational: { label: "Investigational", href: "/treatments/investigational", art: "treatment-procedures" },
};

export interface Fact {
  id: string;
  label: string;
  value: React.ReactNode;
}

/** "Reviewed by Dr. John Lee · November 2025" only when the reviewer resolves; otherwise when it was last updated. */
function reviewLine(t: TreatmentV3): string | null {
  // The board's review, named members only when they are on its roster (src/domains/review/attribution.ts).
  const a = reviewAttribution(t.editorial);
  const by = reviewedByLine(a);
  if (by) return [by, updatedLine(a)].filter(Boolean).join(" · ");
  const iso = t.editorial?.lastUpdated ?? null;
  const d = iso ? new Date(iso) : null;
  return d && !Number.isNaN(d.getTime()) ? `Updated ${d.toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" })}` : null;
}

/** "✓ Major depressive disorder, ✓ OCD, ✓ Panic disorder and 7 more". */
export function UsesFact({ uses, approved, total }: { uses: ConditionUse[]; approved: boolean; total: number }) {
  const shown = uses.slice(0, 3);
  const more = total - shown.length;
  return (
    <>
      {shown.map((u, i) => (
        <span key={u.slug + u.name} className="whitespace-normal">
          {approved && <Check aria-hidden className="mr-1 inline h-4 w-4 -translate-y-px text-evergreen-700" />}
          {conditionLabel(u.name)}
          {i < shown.length - 1 ? ", " : ""}
        </span>
      ))}
      {more > 0 && (
        <>
          {" "}
          <a href="#uses" className="hp-link whitespace-nowrap">
            and {more} more
          </a>
        </>
      )}
      {approved && <span className="mt-1 block text-[13px] text-label-tertiary">✓ FDA-approved use</span>}
    </>
  );
}

export function TitleBlock({
  treatment,
  kind,
  title,
  aka,
  definition,
  facts,
  boxed,
  status,
}: {
  treatment: TreatmentV3;
  kind: TreatmentKind;
  title: string;
  /** "Zoloft · SSRI antidepressant" */
  aka: string | null;
  definition: string | null;
  facts: Fact[];
  /** A boxed warning in plain words. */
  boxed: string | null;
  status: { label: string; text: string } | null;
}) {
  const hub = KIND_HUB[kind];
  const review = reviewLine(treatment);
  return (
    <header className="mx-auto max-w-[1320px] px-5 pb-10 pt-6 sm:px-8 sm:pt-8">
      <Breadcrumbs trail={[{ label: "Treatment", href: "/treatments" }, { label: hub.label, href: hub.href }]} current={title} />
      {/* No picture on a single treatment: the kind's scene would repeat on hundreds of pages and could
          read as a claim about what the treatment does. On a wide screen the facts a reader scans first sit
          beside the name instead (docs/active/PRODUCT.md §4); on a phone they follow it. */}
      <div className={`mt-6 grid gap-x-16 gap-y-9 ${facts.length > 0 ? "lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] lg:items-end" : ""}`}>
        <div className="min-w-0">
          <h1 itemProp="name headline" className={`hp-display ${title.length > 26 ? "max-w-[18ch]" : ""}`} style={title.length > 26 ? { fontSize: "clamp(2.5rem, 1.6rem + 3vw, 4.25rem)" } : undefined}>
            {title}
          </h1>
          {aka && <p className="mt-3 text-[19px] leading-snug text-label-secondary sm:text-[22px]">{aka}</p>}
          {definition && (
            <p itemProp="abstract" className="hp-lede mt-5 max-w-[44rem] text-label-primary">
              {definition}
            </p>
          )}
        </div>

        {facts.length > 0 && (
          <dl className="grid gap-x-10 gap-y-5 border-t border-separator pt-6 sm:grid-cols-2 lg:grid-cols-1 lg:gap-y-0 lg:divide-y lg:divide-separator lg:rounded-[22px] lg:border-t-0 lg:bg-white lg:px-6 lg:py-1 lg:ring-1 lg:ring-separator">
            {facts.map((f) => (
              <div key={f.id} className="min-w-0 lg:py-4">
                <dt className="text-[13.5px] font-semibold text-label-tertiary">{f.label}</dt>
                <dd className="mt-1.5 text-[16.5px] leading-snug text-label-primary">{f.value}</dd>
              </div>
            ))}
          </dl>
        )}
      </div>

      {boxed && (
        <div role="note" aria-label="Boxed warning" className="mt-7 flex max-w-[58rem] gap-3.5 rounded-[20px] bg-caution-50 px-5 py-4 ring-1 ring-caution-200">
          <ShieldAlert aria-hidden className="mt-0.5 h-5 w-5 shrink-0 text-caution-700" />
          <p className="text-[15.5px] leading-relaxed text-label-primary">
            <strong className="font-semibold">Boxed warning, the FDA’s most serious kind.</strong> {boxed}{" "}
            <a href="#risks" className="hp-link whitespace-nowrap font-medium">
              Risks and what to watch for
            </a>
          </p>
        </div>
      )}

      {status && (
        <div role="note" className="mt-7 flex max-w-[58rem] gap-3.5 rounded-[20px] bg-mist-50 px-5 py-4 ring-1 ring-mist-200">
          <FlaskConical aria-hidden className="mt-0.5 h-5 w-5 shrink-0 text-mist-700" />
          <p className="text-[15.5px] leading-relaxed text-label-primary">
            <strong className="font-semibold">{status.label}.</strong> {status.text}
          </p>
        </div>
      )}

      {review && (
        <p className="mt-6 text-[13.5px] text-label-tertiary">
          {review} ·{" "}
          <Link href="/about/review-methodology" className="underline decoration-separator-opaque underline-offset-4 hover:text-label-secondary">
            How we review
          </Link>
        </p>
      )}
    </header>
  );
}
