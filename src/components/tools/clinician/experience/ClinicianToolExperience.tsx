/**
 * Clinician tool experience
 *
 * The profile of a practice tool, built to decide with. It opens with what
 * the product does for which practice (the reviewers' notes), its published
 * price (a range when plans differ; a missing price is "not published"), and
 * its trade-offs, then the ways to act: compare options in Practice
 * Architect, see where it sits in the landscape, or visit the vendor. Below:
 * what it covers in the work of a practice, who it suits, what it costs,
 * what it does, compliance with sources, integrations, alternatives and the
 * full guide.
 *
 * Compliance and capability claims are vendor-reported unless a source says
 * otherwise; EPCS always reads "requires verification".
 */

import Link from "next/link";
import { AlertTriangle, ArrowLeft, ArrowRight, Check, Minus, X } from "lucide-react";
import { ProductMonogram } from "@/components/catalog/ProductChip";
import { GuideChapters, type GuideChapter } from "@/components/guide/GuideChapters";
import type { ClinicianToolExperience as Model } from "@/domains/tools/clinician-experience/model";
import { provenanceLabel } from "@/domains/tools/clinician-experience/model";
import type { SpecializedRecommendation } from "@/lib/tools/alternatives";
import { FitExplorer, PricingExplorer } from "./ClinicianToolIslands";
import type { Outbound } from "@/lib/commercial/outbound";
import { TrackedOutboundLink } from "@/components/tools/clinician/TrackedOutboundLink";
import type { PublicConsensus } from "@/domains/consensus/public";
import { ConsensusScore } from "@/components/tools/clinician/consensus/ConsensusScore";
import { CoverageMap } from "@/components/care/CoverageMap";
import type { ProductCoverage } from "@/components/care/coverage";
import { PairList } from "@/components/care/Pairs";
import { BUTTON, CONTAINER } from "@/components/care/tones";

function Section({ id, title, intro, children }: { id: string; title: string; intro?: string; children: React.ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="scroll-mt-[136px] border-t border-separator py-12 first:border-t-0 sm:py-16">
      <div className="grid gap-6 lg:grid-cols-[minmax(0,0.3fr)_minmax(0,1fr)] lg:gap-14">
        <div>
          <h2 id={`${id}-title`} className="hp-heading text-[28px] sm:text-[32px]">
            {title}
          </h2>
          {intro && <p className="mt-2.5 max-w-[24rem] text-[15.5px] leading-relaxed text-label-secondary">{intro}</p>}
        </div>
        <div className="min-w-0">{children}</div>
      </div>
    </section>
  );
}

const STATE_TEXT = { yes: "Yes", no: "No", unknown: "Not stated", na: "Not applicable" } as const;

export interface AlternativeLink {
  slug: string;
  name: string;
  href: string;
  oneLiner: string | null;
  price: string | null;
}

/**
 * Published price: the cost engine's range at one provider (the model's
 * headline), with how many plans it spans. Never $0 for a missing price.
 */
function priceSummary(p: Model["pricing"]): { headline: string; unit: string | null; plans: string | null; listed: string | null } {
  // A row the vendor prices per additional provider belongs to its plan; it isn't a plan.
  const plans = p.options.filter((o) => !o.estimate || o.estimate.plan === o.name);
  const n = plans.length;
  const priced = plans.filter((o) => o.estimate).length;
  if (p.unit) {
    return {
      headline: p.headline,
      unit: p.unit,
      plans: n > 1 ? (priced === n ? `${n} plans, lowest to highest` : priced > 0 ? `${priced} of ${n} plans list a monthly price` : `${n} plans`) : null,
      // Without plan prices, the vendor's own line when it qualifies the figure ("billed annually").
      listed: priced === 0 && p.display && /[(+]|billed|annual|\bor\b/i.test(p.display) ? p.display.replace(/^from\s+/i, "") : null,
    };
  }
  return { headline: p.headline, unit: null, plans: n > 1 && p.display ? `${n} plans` : null, listed: null };
}

function plainSegment(label: string): string {
  return label.replace(/^Best (for )?/, "").replace(/ Option$/, "");
}

export function ClinicianToolExperience({
  tool: x,
  slug,
  category,
  visit,
  alternatives,
  recommendations,
  recommendationHref,
  comparisons,
  related,
  guide,
  consensus = null,
  coverage = null,
}: {
  /** Approved HeyPsych Consensus Score; nothing renders without one. */
  consensus?: PublicConsensus | null;
  /** Where it sits in the work of a practice, from the atlas; null when the catalog has no record of it. */
  coverage?: ProductCoverage | null;
  /** Related tools in the same category, rendered by the page. */
  related?: React.ReactNode;
  tool: Model;
  slug: string;
  category: { label: string; href: string };
  /** Where "Visit" goes, resolved server-side (partner links carry a disclosure). */
  visit: Outbound | null;
  alternatives: AlternativeLink[];
  recommendations: SpecializedRecommendation[];
  recommendationHref: (slug: string, primaryCategory: string) => string;
  comparisons: { slug: string; label: string }[];
  guide: GuideChapter[];
}) {
  const price = priceSummary(x.pricing);
  const firstFit = x.fit[0] ?? null;
  const otherFits = x.fit.slice(1).map((f) => plainSegment(f.label));
  const baa = x.compliance.find((c) => c.id === "baa");
  const soc2 = x.compliance.find((c) => c.id === "soc2");

  const nav = [
    coverage ? { id: "covers", label: "What it covers" } : null,
    x.fit.length > 0 || x.bestFor.length > 0 || x.notFor.length > 0 ? { id: "fit", label: "Who it's for" } : null,
    consensus ? { id: "reviews", label: "What reviewers say" } : null,
    { id: "pricing", label: "Pricing" },
    x.capabilities.length > 0 ? { id: "features", label: "What it does" } : null,
    { id: "compliance", label: "Compliance" },
    x.integrations.length > 0 ? { id: "integrations", label: "Integrations" } : null,
    { id: "alternatives", label: "Alternatives" },
    guide.length > 0 ? { id: "full-guide", label: "Full guide" } : null,
  ].filter((n): n is { id: string; label: string } => Boolean(n));

  return (
    <div>
      {/* Opening ------------------------------------------------------------ */}
      <header className={`${CONTAINER} pb-10 pt-8 sm:pb-12 sm:pt-12`}>
        <Link
          href={category.href}
          className="inline-flex min-h-[32px] items-center gap-1.5 text-[14px] font-medium text-evergreen-700 hover:underline focus-visible:rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          <ArrowLeft aria-hidden className="h-4 w-4" /> {category.label}
        </Link>
        <div className="mt-6 flex items-center gap-3.5">
          <ProductMonogram slug={slug} name={x.name} size={52} />
          {x.company && x.company !== x.name && <p className="text-[14.5px] font-medium text-label-secondary">{x.company}</p>}
        </div>
        <h1 className="hp-title mt-4 text-[42px] sm:text-[56px] lg:text-[64px]">{x.name}</h1>
        {x.oneLiner && <p className="mt-4 max-w-[46rem] text-[19px] leading-snug text-label-primary sm:text-[21px]">{x.oneLiner}</p>}

        {/* What a buyer decides on: fit, price, trade-offs. */}
        <div className="mt-8 grid gap-3 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,0.9fr)_minmax(0,1fr)]">
          <a href="#fit" className="group flex flex-col rounded-[24px] bg-botanical-50 p-5 ring-1 ring-transparent transition-shadow hover:ring-botanical-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent sm:p-6">
            <p className="hp-eyebrow text-botanical-800">Who it&rsquo;s for</p>
            {firstFit ? (
              <>
                <p className="mt-2.5 text-[17px] font-semibold leading-snug text-label-primary">{firstFit.label}</p>
                <p className="mt-1.5 line-clamp-4 text-[15px] leading-relaxed text-label-secondary">{firstFit.note}</p>
                {otherFits.length > 0 && (
                  <p className="mt-3 text-[13.5px] text-label-secondary">
                    <span className="font-medium text-label-primary">Also suits</span> {otherFits.join(" · ")}
                  </p>
                )}
              </>
            ) : x.bestFor.length > 0 ? (
              <ul className="mt-2.5 space-y-1.5">
                {x.bestFor.slice(0, 3).map((b) => (
                  <li key={b} className="flex gap-2 text-[15px] leading-snug text-label-primary">
                    <Check aria-hidden className="mt-[3px] h-4 w-4 shrink-0 text-botanical-700" />
                    {b}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2.5 text-[15px] text-label-secondary">Our reviewers haven&rsquo;t positioned it by practice yet.</p>
            )}
            <span className="mt-auto inline-flex items-center gap-1 pt-4 text-[13.5px] font-medium text-botanical-800 group-hover:underline">
              How it fits each practice <ArrowRight aria-hidden className="h-3.5 w-3.5" />
            </span>
          </a>

          <a href="#pricing" className="group flex flex-col rounded-[24px] bg-white p-5 ring-1 ring-separator transition-shadow hover:ring-separator-opaque focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent sm:p-6">
            <p className="hp-eyebrow">Published price</p>
            <p className={`mt-2.5 font-semibold leading-tight tracking-[-0.01em] text-label-primary tabular-nums ${price.headline.length > 16 ? "text-[20px]" : "text-[32px] sm:text-[36px]"}`}>{price.headline}</p>
            {price.unit && <p className="mt-1 text-[14.5px] text-label-secondary">{price.unit}</p>}
            <ul className="mt-3 space-y-1 text-[13.5px] text-label-secondary">
              {price.listed && <li>Listed as {price.listed}</li>}
              {price.plans && <li>{price.plans}</li>}
              {x.pricing.model && <li>{x.pricing.model}</li>}
              {x.pricing.trialDays > 0 && <li>{x.pricing.trialDays}-day free trial</li>}
              {x.pricing.freeTier && <li>Free plan</li>}
            </ul>
            <p className="mt-3 text-[12.5px] text-label-tertiary">{x.pricing.lastVerified ? `Prices checked ${x.pricing.lastVerified}` : "Price not yet checked by HeyPsych. Confirm with the vendor."}</p>
            <span className="mt-auto inline-flex items-center gap-1 pt-4 text-[13.5px] font-medium text-evergreen-700 group-hover:underline">
              Plans and add-ons <ArrowRight aria-hidden className="h-3.5 w-3.5" />
            </span>
          </a>

          <a href="#compliance" className="group flex flex-col rounded-[24px] bg-caution-50 p-5 ring-1 ring-transparent transition-shadow hover:ring-caution-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent sm:p-6">
            <p className="hp-eyebrow text-caution-800">Trade-offs</p>
            <ul className="mt-2.5 space-y-2.5 text-[14.5px] leading-snug text-label-primary">
              {x.notFor[0] && (
                <li>
                  <span className="block text-[12.5px] font-medium text-caution-800">Probably not for</span>
                  {x.notFor[0]}
                </li>
              )}
              {baa && baa.state !== "na" && (
                <li className="flex gap-2">
                  {baa.state === "yes" ? (
                    <Check aria-hidden className="mt-[2px] h-4 w-4 shrink-0 text-botanical-700" />
                  ) : baa.state === "no" ? (
                    <X aria-hidden className="mt-[2px] h-4 w-4 shrink-0 text-terracotta-600" />
                  ) : (
                    <Minus aria-hidden className="mt-[2px] h-4 w-4 shrink-0 text-label-tertiary" />
                  )}
                  <span>
                    {baa.state === "yes" ? "Signs a BAA" : baa.state === "no" ? "No BAA" : "BAA not stated"}
                    {baa.state === "yes" && <span className="text-label-secondary">{baa.source ? ` · ${provenanceLabel(baa.source.status).toLowerCase()}` : " · vendor-stated"}</span>}
                  </span>
                </li>
              )}
              {soc2 && soc2.state === "yes" && (
                <li className="flex gap-2">
                  <Check aria-hidden className="mt-[2px] h-4 w-4 shrink-0 text-botanical-700" />
                  <span>SOC 2{soc2.detail ? ` ${soc2.detail}` : ""}</span>
                </li>
              )}
              {x.epcs && (
                <li className="flex gap-2">
                  <AlertTriangle aria-hidden className="mt-[2px] h-4 w-4 shrink-0 text-caution-700" />
                  <span>{x.epcs.headline}</span>
                </li>
              )}
            </ul>
            <span className="mt-auto inline-flex items-center gap-1 pt-4 text-[13.5px] font-medium text-caution-800 group-hover:underline">
              Compliance and sources <ArrowRight aria-hidden className="h-3.5 w-3.5" />
            </span>
          </a>
        </div>

        <div className="mt-6 flex flex-wrap items-center gap-3">
          <Link href="/architect?plan=choose-tool" className={BUTTON.primary}>
            Compare options in Practice Architect <ArrowRight aria-hidden className="h-4 w-4" />
          </Link>
          {visit && (
            <TrackedOutboundLink href={visit.href} rel={visit.rel} productSlug={slug} kind="visit" partner={visit.partner} className={BUTTON.secondary}>
              Visit {x.name} <span aria-hidden="true">↗</span>
            </TrackedOutboundLink>
          )}
          <span className="flex flex-wrap items-center gap-x-5 gap-y-1 px-1">
            <Link href={coverage ? "#covers" : "/practice"} className={BUTTON.quiet}>
              See it in the landscape
            </Link>
            <Link href={`/tools/alternatives/${slug}`} className={BUTTON.quiet}>
              Alternatives
            </Link>
            {x.pricing.url && (
              <TrackedOutboundLink href={x.pricing.url} rel="noopener noreferrer" productSlug={slug} kind="pricing" className={BUTTON.quiet}>
                Vendor pricing <span aria-hidden="true">↗</span>
              </TrackedOutboundLink>
            )}
          </span>
        </div>
        {visit?.partner && <p className="mt-3 text-[12.5px] text-label-tertiary">Partner link: we may earn a commission if you sign up. It doesn&rsquo;t affect what we recommend.</p>}
      </header>

      {nav.length > 1 && (
        <nav aria-label="On this page" className="sticky top-[68px] z-20 border-y border-separator bg-canvas/95 backdrop-blur">
          <ul className={`${CONTAINER} flex gap-1 overflow-x-auto py-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden`}>
            {nav.map((item) => (
              <li key={item.id} className="shrink-0">
                <a
                  href={`#${item.id}`}
                  className="flex min-h-[40px] items-center rounded-full px-3.5 text-[14px] font-medium text-label-secondary hover:bg-fill-quaternary hover:text-label-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                >
                  {item.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      )}

      <div className={CONTAINER}>
        {coverage && (
          <Section
            id="covers"
            title="What it covers"
            intro={
              coverage.isPlatform
                ? `${x.name} runs most of a practice. What it does fully is work you wouldn’t need another tool for.`
                : `Where ${x.name} sits in the work of a practice, and what a practice would still need elsewhere.`
            }
          >
            <CoverageMap coverage={coverage} name={x.name} />
          </Section>
        )}

        {(x.fit.length > 0 || x.bestFor.length > 0 || x.notFor.length > 0) && (
          <Section id="fit" title="Who it's for" intro={x.fit.length > 1 ? "Choose a kind of practice to read our reviewers’ note on it." : undefined}>
            <FitExplorer fit={x.fit} bestFor={x.bestFor} notFor={x.notFor} toolName={x.name} />
          </Section>
        )}

        {consensus && (
          <Section id="reviews" title="What reviewers say" intro="A summary of independent review sources, not our own testing.">
            <ConsensusScore consensus={consensus} name={x.name} />
          </Section>
        )}

        <Section id="pricing" title="What it costs" intro={x.pricing.options.length > 1 ? "Choose a plan to see it, with an estimate where the price is per provider." : undefined}>
          <PricingExplorer pricing={x.pricing} />
        </Section>

        {x.capabilities.length > 0 && (
          <Section id="features" title="What it does" intro="As the vendor describes it.">
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {x.capabilities.map((group) => (
                <div key={group.id} className="rounded-[20px] bg-white p-5 ring-1 ring-separator">
                  <h3 data-heading="sans" className="text-[14.5px] font-semibold text-label-primary">
                    {group.label}
                  </h3>
                  <ul className="mt-2.5 space-y-1.5">
                    {group.items.map((item) => (
                      <li key={item} className="flex gap-2.5 text-[14.5px] leading-snug text-label-secondary">
                        <span aria-hidden="true" className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-evergreen-500" />
                        {item}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </Section>
        )}

        <Section id="compliance" title="Compliance" intro="What the vendor states, with sources where we have them. Confirm before signing a BAA.">
          <ul className="grid gap-3 sm:grid-cols-2">
            {x.compliance.map((item) => (
              <li key={item.id} className="flex items-start justify-between gap-4 rounded-[20px] bg-white p-5 ring-1 ring-separator">
                <div className="min-w-0">
                  <p className="text-[15.5px] font-semibold text-label-primary">{item.label}</p>
                  {item.source ? (
                    <a href={item.source.url} target="_blank" rel="noopener noreferrer" className="mt-1 inline-block text-[13px] text-label-tertiary underline decoration-separator-opaque underline-offset-2 hover:text-evergreen-700">
                      {provenanceLabel(item.source.status)}
                      {item.source.date ? ` · ${item.source.date}` : ""} <span aria-hidden="true">↗</span>
                    </a>
                  ) : (
                    item.state === "yes" && <p className="mt-1 text-[13px] text-label-tertiary">Vendor-stated, no source on file</p>
                  )}
                </div>
                <span
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1 text-[13px] font-medium ${
                    item.state === "yes" ? "bg-botanical-100 text-botanical-800" : item.state === "no" ? "bg-terracotta-50 text-terracotta-700" : "bg-fill-quaternary text-label-secondary"
                  }`}
                >
                  {item.state === "yes" ? <Check aria-hidden className="h-3.5 w-3.5" strokeWidth={2.5} /> : item.state === "no" ? <X aria-hidden className="h-3.5 w-3.5" /> : null}
                  {STATE_TEXT[item.state]}
                  {item.detail ? ` · ${item.detail}` : ""}
                </span>
              </li>
            ))}
          </ul>
          {x.epcs && (
            <div className="mt-3 flex gap-3 rounded-[20px] bg-caution-50 p-5">
              <AlertTriangle aria-hidden className="mt-0.5 h-5 w-5 shrink-0 text-caution-700" />
              <div>
                <p className="text-[15px] font-semibold text-label-primary">{x.epcs.headline}</p>
                <p className="mt-1 text-[14px] leading-relaxed text-label-secondary">{x.epcs.detail}</p>
              </div>
            </div>
          )}
        </Section>

        {x.integrations.length > 0 && (
          <Section id="integrations" title="Works with">
            <ul className="flex flex-wrap gap-2">
              {x.integrations.map((i) => (
                <li key={i.name} className="rounded-[16px] bg-white px-4 py-2.5 ring-1 ring-separator">
                  <p className="flex items-baseline gap-2 text-[14.5px] font-medium text-label-primary">
                    {i.name}
                    {i.type && <span className="text-[12px] font-normal text-label-tertiary">{i.type}</span>}
                  </p>
                  {i.notes && <p className="mt-0.5 max-w-[18rem] text-[12.5px] leading-snug text-label-secondary">{i.notes}</p>}
                </li>
              ))}
            </ul>
          </Section>
        )}

        <Section id="alternatives" title={`Alternatives to ${x.name}`}>
          {recommendations.length > 0 && (
            <div className="mb-5 grid gap-3 sm:grid-cols-2">
              {recommendations.map((rec) => (
                <Link
                  key={rec.segment}
                  href={recommendationHref(rec.tool.slug, rec.tool.primary_category)}
                  className="group flex gap-4 rounded-[22px] bg-botanical-50 p-5 ring-1 ring-transparent transition-shadow hover:ring-botanical-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                >
                  <ProductMonogram slug={rec.tool.slug} name={rec.tool.name} size={44} />
                  <span className="min-w-0">
                    <span className="hp-eyebrow block text-botanical-800">{rec.label}</span>
                    <span className="mt-1 block text-[18px] font-semibold text-label-primary group-hover:text-evergreen-800">{rec.tool.name}</span>
                    <span className="mt-1 block text-[14px] leading-snug text-label-secondary">{rec.reason}</span>
                  </span>
                </Link>
              ))}
            </div>
          )}
          {alternatives.length > 0 && (
            <ul className="overflow-hidden rounded-[22px] bg-white ring-1 ring-separator">
              {alternatives.map((alt) => (
                <li key={alt.slug} className="border-t border-separator first:border-t-0">
                  <Link href={alt.href} className="group flex min-h-[64px] items-center gap-4 px-4 py-3.5 sm:px-5">
                    <ProductMonogram slug={alt.slug} name={alt.name} size={38} />
                    <span className="min-w-0 flex-1">
                      <span className="block text-[16px] font-semibold text-label-primary group-hover:text-evergreen-800">{alt.name}</span>
                      {alt.oneLiner && <span className="line-clamp-1 text-[14px] text-label-secondary">{alt.oneLiner}</span>}
                    </span>
                    <span className="hidden shrink-0 text-right text-[13.5px] font-medium text-label-primary sm:block">{alt.price ?? "Price not published"}</span>
                    <ArrowRight aria-hidden className="h-4 w-4 shrink-0 text-label-quaternary transition-transform group-hover:translate-x-0.5 group-hover:text-evergreen-700" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
          {comparisons.length > 0 && (
            <div className="mt-6">
              <h3 data-heading="sans" className="text-[14.5px] font-semibold text-label-secondary">
                Side by side
              </h3>
              <div className="mt-3">
                <PairList pairs={comparisons.map((c) => ({ href: `/tools/compare/${c.slug}`, label: c.label, slugs: { [x.name]: slug } }))} />
              </div>
            </div>
          )}
          <div className="mt-5 flex flex-wrap gap-x-6 gap-y-2">
            <Link href={`/tools/alternatives/${slug}`} className={BUTTON.quiet}>
              All {x.name} alternatives <ArrowRight aria-hidden className="h-4 w-4" />
            </Link>
            {comparisons.length > 0 && (
              <Link href="/tools/compare" className={BUTTON.quiet}>
                All comparisons
              </Link>
            )}
          </div>
          {related}
        </Section>

        {guide.length > 0 && (
          <section id="full-guide" aria-labelledby="full-guide-title" className="scroll-mt-[136px] border-t border-separator py-12 sm:py-16">
            <h2 id="full-guide-title" className="hp-heading text-[28px] sm:text-[32px]">
              {guide.length > 2 ? "The full guide" : `More about ${x.name}`}
            </h2>
            {guide.length > 2 && <p className="mt-2 text-[16px] text-label-secondary">Everything we know about {x.name}, section by section.</p>}
            <div className="mt-7">
              <GuideChapters chapters={guide} groupOrder={["About", "Buying", "Questions"]} subject={x.name} />
            </div>
          </section>
        )}

        <footer className="mb-16 border-t border-separator pt-6">
          <p className="max-w-3xl text-[13px] leading-relaxed text-label-tertiary">
            Details come from the vendor and public sources and can change. Check pricing, BAA terms and compliance directly with the vendor before you buy.
          </p>
        </footer>
      </div>
    </div>
  );
}
