/**
 * A practice product's profile, answering in order: what it does, who it
 * suits, what it replaces and what runs beside it, what it costs for this
 * practice (the cost engine, at a headcount chosen on the page), strengths
 * and limitations, what to confirm before signing, alternatives, how it
 * would change a practice (Practice Architect), and where every fact comes
 * from. The long-form guide folds away at the end.
 *
 * Each fact appears once. Compliance and capability claims are the
 * vendor's unless a source says otherwise; EPCS always reads "requires
 * verification"; a BAA is described exactly as the record states it.
 */

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { ProductMonogram } from "@/components/catalog/ProductChip";
import { CoverageBadge } from "@/components/catalog/CoverageStatus";
import { Breadcrumbs } from "@/components/directory/DirectoryIntro";
import { GuideChapters, type GuideChapter } from "@/components/guide/GuideChapters";
import type { ClinicianToolExperience as Model } from "@/domains/tools/clinician-experience/model";
import { provenanceLabel } from "@/domains/tools/clinician-experience/model";
import { formatCents } from "@/domains/tools/clinician-experience/format";
import type { ProfileCoverage } from "@/domains/landscape/profile";
import type { SpecializedRecommendation } from "@/lib/tools/alternatives";
import type { Outbound } from "@/lib/commercial/outbound";
import type { PublicConsensus } from "@/domains/consensus/public";
import { TrackedOutboundLink } from "@/components/tools/clinician/TrackedOutboundLink";
import { ConsensusScore } from "@/components/tools/clinician/consensus/ConsensusScore";
import { PricingTable } from "./ClinicianToolIslands";
import { planRows } from "./plans";

const CONTAINER = "mx-auto max-w-[1320px] px-4 sm:px-8";
const BUTTON = {
  primary:
    "inline-flex min-h-[48px] items-center justify-center gap-2 rounded-full bg-evergreen-800 px-6 py-3 text-[15.5px] font-semibold text-white transition-colors hover:bg-evergreen-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-canvas",
  secondary:
    "inline-flex min-h-[48px] items-center justify-center gap-2 rounded-full bg-white px-5 py-3 text-[15.5px] font-medium text-label-primary ring-1 ring-separator-opaque transition-colors hover:ring-label-tertiary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-canvas",
  quiet:
    "inline-flex min-h-[44px] items-center gap-1.5 px-1 text-[15px] font-medium text-evergreen-700 underline decoration-evergreen-200 underline-offset-4 transition-colors hover:decoration-evergreen-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent",
} as const;

function Section({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="scroll-mt-24 border-t border-separator py-12 sm:py-14">
      <div className="grid gap-5 lg:grid-cols-[minmax(0,17rem)_minmax(0,1fr)] lg:gap-14">
        <h2 id={`${id}-title`} className="hp-heading">
          {title}
        </h2>
        <div className="min-w-0">{children}</div>
      </div>
    </section>
  );
}

export interface AlternativeLink {
  slug: string;
  name: string;
  href: string;
  oneLiner: string | null;
  price: string | null;
}

/** A need the product covers, and the specialist products a practice would otherwise buy for it. */
export interface Replaces {
  id: string;
  title: string;
  instead: { name: string; href: string }[];
}

const BAA_SENTENCE = {
  yes: "Its record says the vendor signs a business associate agreement.",
  no: "Its record says the vendor does not sign a business associate agreement.",
  unknown: "Its record does not say whether the vendor signs a business associate agreement.",
  na: "A business associate agreement does not apply to it.",
} as const;

const STATE_TEXT = { yes: "Yes", no: "No", unknown: "Not stated", na: "Does not apply" } as const;

/** "15 September 2026" from a record's ISO date. */
function day(iso: string | null): string | null {
  if (!iso) return null;
  const d = new Date(`${iso.slice(0, 10)}T00:00:00Z`);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
}

function soft(s: string): string {
  return s.length > 1 && s[1] === s[1].toLowerCase() ? s[0].toLowerCase() + s.slice(1) : s;
}

export function ClinicianToolExperience({
  tool: x,
  slug,
  category,
  categorySlug,
  visit,
  alternatives,
  recommendations,
  recommendationHref,
  comparisons,
  guide,
  consensus = null,
  coverage = null,
  isPlatform = false,
  replaces = [],
  architectHref,
  compareHref,
  maxProviders,
  lastReviewed,
}: {
  tool: Model;
  slug: string;
  category: { label: string; href: string };
  categorySlug: string;
  /** Where "Visit" goes, resolved server-side (partner links carry a disclosure). */
  visit: Outbound | null;
  alternatives: AlternativeLink[];
  recommendations: SpecializedRecommendation[];
  recommendationHref: (slug: string, primaryCategory: string) => string;
  comparisons: { slug: string; label: string }[];
  guide: GuideChapter[];
  /** Approved HeyPsych Consensus Score; nothing renders without one. */
  consensus?: PublicConsensus | null;
  /** Every need in the atlas, with what this product's record says about it. */
  coverage?: ProfileCoverage | null;
  /** Runs most of a practice, by the atlas's rule. */
  isPlatform?: boolean;
  replaces?: Replaces[];
  /** Practice Architect, choosing a tool for this product's job. */
  architectHref: string;
  /** This product beside its closest alternatives. */
  compareHref: string | null;
  maxProviders: number;
  lastReviewed: string | null;
}) {
  const baa = x.compliance.find((c) => c.id === "baa");
  const others = x.compliance.filter((c) => c.id !== "baa");
  const plans = planRows(x.pricing);
  const lowest = plans.find((o) => o.estimate)?.name ?? null;
  const { minCents } = x.pricing.range;
  const priceFact = x.pricing.unit ? (minCents !== null && minCents > 0 ? `From ${formatCents(minCents)} ${x.pricing.unit}` : `${x.pricing.headline} ${x.pricing.unit}`) : x.pricing.headline;
  const covered = coverage?.covered ?? [];
  const extra = coverage?.extra ?? [];
  const notListed = coverage?.notListed ?? [];

  return (
    <div>
      {/* Opening ------------------------------------------------------------ */}
      <header className={`${CONTAINER} pb-10 pt-8 sm:pb-12 sm:pt-12`}>
        <Breadcrumbs trail={[{ label: "Practice", href: "/practice" }, { label: "All practice software", href: "/tools/for-clinicians" }, { label: category.label, href: category.href }]} />
        <div className="mt-7 flex items-center gap-3">
          <ProductMonogram slug={slug} name={x.name} size={44} />
          {x.company && x.company !== x.name && <p className="text-[15px] font-medium text-label-secondary">{x.company}</p>}
        </div>
        <h1 className="hp-title mt-4">{x.name}</h1>
        {x.oneLiner && <p className="hp-lede mt-4 max-w-[46rem]">{x.oneLiner}</p>}
        <ul className="mt-5 flex flex-wrap gap-x-5 gap-y-1.5 text-[15px] text-label-secondary">
          <li>{category.label}</li>
          <li className="hp-figures font-medium text-label-primary">{priceFact}</li>
          {x.pricing.freeTier ? <li>Free plan</li> : x.pricing.trialDays > 0 ? <li>{x.pricing.trialDays}-day free trial</li> : null}
          {baa && baa.state !== "na" && <li>{baa.state === "yes" ? "Signs a BAA" : baa.state === "no" ? "No BAA" : "BAA not stated"}</li>}
        </ul>
        <div className="mt-7 flex flex-wrap items-center gap-3">
          {compareHref && (
            <Link href={compareHref} className={BUTTON.primary}>
              Compare with alternatives <ArrowRight aria-hidden className="h-4 w-4" />
            </Link>
          )}
          {visit && (
            <TrackedOutboundLink href={visit.href} rel={visit.rel} productSlug={slug} kind="visit" partner={visit.partner} className={BUTTON.secondary}>
              Visit {x.name} <span aria-hidden="true">↗</span>
            </TrackedOutboundLink>
          )}
          <a href="#cost" className={BUTTON.quiet}>
            What it costs
          </a>
        </div>
        {visit?.partner && <p className="mt-3 text-[13px] text-label-tertiary">Partner link: we may earn a commission if you sign up. It doesn’t affect what we list or in what order.</p>}
      </header>

      <div className={CONTAINER}>
        {/* 1. What it does ---------------------------------------------------- */}
        {coverage && covered.length + extra.length > 0 && (
          <Section id="does" title="What it does">
            <p className="max-w-[46rem] text-[17px] leading-relaxed text-label-primary">
              {isPlatform
                ? `${x.name} runs most of a practice in one system. Its record lists this work:`
                : `${x.name} does ${covered.length + extra.length === 1 ? "one part" : "part"} of the work of a practice. Its record lists:`}
            </p>
            <ul className="mt-5 grid gap-x-8 gap-y-4 sm:grid-cols-2 xl:grid-cols-3">
              {[...covered, ...extra].map((n) => (
                <li key={n.id} className="min-w-0">
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                    <Link href={`/practice#${n.id}`} prefetch={false} className="text-[16px] font-semibold text-label-primary hover:text-evergreen-800 hover:underline hover:decoration-separator-opaque hover:underline-offset-4">
                      {n.title}
                    </Link>
                    <CoverageBadge status={n.status} label={n.label ?? undefined} />
                  </div>
                  {n.detail.length > 0 && <p className="mt-1 text-[14px] leading-snug text-label-secondary">{n.detail.join(". ")}.</p>}
                </li>
              ))}
            </ul>
            <p className="mt-5 text-[13.5px] text-label-tertiary">From the capabilities in HeyPsych’s record for {x.name}, as the vendor states them. Each need opens in the technology landscape.</p>
          </Section>
        )}

        {/* 2. Who it suits ------------------------------------------------------- */}
        {(x.fit.length > 0 || x.bestFor.length > 0) && (
          <Section id="fit" title="Who it suits">
            {x.fit.length > 0 && (
              <ul className="space-y-5">
                {x.fit.map((f) => (
                  <li key={f.id} className="max-w-[46rem]">
                    <p className="hp-subheading">{f.label.replace(/^Best for /, "")}</p>
                    <p className="mt-1 text-[16.5px] leading-relaxed text-label-primary">{f.note}</p>
                  </li>
                ))}
              </ul>
            )}
            {x.fit.length > 0 && <p className="mt-4 text-[13.5px] text-label-tertiary">Our reviewers’ notes on the record.</p>}
            {x.fit.length === 0 && x.bestFor.length > 0 && <p className="text-[16px] text-label-secondary">Our reviewers haven’t positioned it by kind of practice yet; its record names who it is for under strengths below.</p>}
            {consensus && (
              <div className="mt-8">
                <ConsensusScore consensus={consensus} name={x.name} />
              </div>
            )}
          </Section>
        )}

        {/* 3. What it replaces, and what runs beside it ---------------------------- */}
        {coverage && (replaces.length > 0 || notListed.length > 0 || x.integrations.length > 0) && (
          <Section id="alongside" title="What it replaces, and what runs beside it">
            <div className="grid gap-8 xl:grid-cols-2 xl:gap-10">
              {replaces.length > 0 && (
                <div>
                  <h3 className="hp-subheading">Could replace</h3>
                  <p className="mt-1 text-[15px] leading-relaxed text-label-secondary">Work its record lists that practices otherwise buy separately.</p>
                  <ul className="mt-3 space-y-2.5">
                    {replaces.map((r) => (
                      <li key={r.id} className="text-[15.5px] leading-relaxed text-label-primary">
                        <span className="font-medium">{r.title}</span>
                        <span className="text-label-secondary">
                          , such as{" "}
                          {r.instead.map((p, i) => (
                            <span key={p.href}>
                              {i > 0 && (i === r.instead.length - 1 ? " or " : ", ")}
                              <Link href={p.href} prefetch={false} className="hp-link">
                                {p.name}
                              </Link>
                            </span>
                          ))}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {notListed.length > 0 && (
                <div>
                  <h3 className="hp-subheading">Runs beside it</h3>
                  <p className="mt-1 text-[15px] leading-relaxed text-label-secondary">Its record lists nothing for this work, so practices using {x.name} cover it another way.</p>
                  <ul className="mt-3 flex flex-wrap gap-1.5">
                    {notListed.map((n) => (
                      <li key={n.id}>
                        <Link
                          href={`/practice#${n.id}`}
                          prefetch={false}
                          className="inline-flex min-h-[44px] items-center rounded-full bg-white px-3.5 text-[15px] font-medium text-label-primary ring-1 ring-separator transition-shadow hover:shadow-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                        >
                          {n.title}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
            {x.integrations.length > 0 && (
              <div className="mt-8">
                <h3 className="hp-subheading">Connects with</h3>
                <ul className="mt-3 grid gap-x-8 gap-y-2.5 sm:grid-cols-2 xl:grid-cols-3">
                  {x.integrations.map((i) => (
                    <li key={i.name} className="text-[15px] leading-snug">
                      <span className="font-medium text-label-primary">{i.name}</span>
                      {i.notes && <span className="text-label-secondary"> · {i.notes}</span>}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </Section>
        )}

        {/* 4. What it costs ---------------------------------------------------------- */}
        <Section id="cost" title="What it costs">
          {lowest && plans.length > 1 && (
            <p className="mb-5 max-w-[46rem] text-[16px] leading-relaxed text-label-primary">
              “From” is the lowest plan, {lowest}. What each plan includes is the vendor’s description, so check that the plan you price includes the work you need.
            </p>
          )}
          <PricingTable pricing={x.pricing} maxProviders={maxProviders} />
          {(x.pricing.addOns.length > 0 || x.pricing.fees.length > 0) && (
            <div className="mt-6 grid gap-6 sm:grid-cols-2">
              {x.pricing.addOns.length > 0 && (
                <div>
                  <h3 className="hp-subheading">Add-ons</h3>
                  <ul className="mt-2 space-y-2.5">
                    {x.pricing.addOns.map((a) => (
                      <li key={a.id} className="text-[15px] leading-snug">
                        <span className="font-medium text-label-primary">{a.label}</span>
                        {a.price && <span className="text-label-secondary"> · {a.price}</span>}
                        {a.description && <span className="mt-0.5 block text-[14px] text-label-secondary">{a.description}</span>}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {x.pricing.fees.length > 0 && (
                <div>
                  <h3 className="hp-subheading">Fees</h3>
                  <dl className="mt-2 space-y-2">
                    {x.pricing.fees.map((f) => (
                      <div key={f.label} className="text-[15px] leading-snug">
                        <dt className="font-medium text-label-primary">{f.label}</dt>
                        <dd className="text-label-secondary">{f.value}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
              )}
            </div>
          )}
          {x.pricing.notes && <p className="mt-5 max-w-[46rem] text-[15px] leading-relaxed text-label-secondary">{x.pricing.notes}</p>}
          <p className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13.5px] text-label-tertiary">
            <span>Not in these figures: add-ons, card and claim fees, taxes and discounts.</span>
            {x.pricing.trialDays > 0 && <span>{x.pricing.trialDays}-day free trial.</span>}
            <span>{x.pricing.lastVerified ? `Prices checked ${day(x.pricing.lastVerified)}.` : "Prices not yet checked by HeyPsych."}</span>
            {x.pricing.url && (
              <TrackedOutboundLink href={x.pricing.url} rel="noopener noreferrer" productSlug={slug} kind="pricing" className="inline-flex min-h-[44px] items-center font-medium text-evergreen-700 underline decoration-evergreen-200 underline-offset-4">
                Vendor pricing <span aria-hidden="true">↗</span>
              </TrackedOutboundLink>
            )}
          </p>
        </Section>

        {/* 5. Strengths and limitations ------------------------------------------------ */}
        {(x.bestFor.length > 0 || x.notFor.length > 0) && (
          <Section id="strengths" title="Strengths and limitations">
            <div className="grid gap-4 md:grid-cols-2">
              {x.bestFor.length > 0 && (
                <div className="rounded-[22px] bg-botanical-50 px-5 py-5 sm:px-6">
                  <h3 className="hp-subheading">A good fit for</h3>
                  <ul className="mt-3 space-y-2">
                    {x.bestFor.map((b) => (
                      <li key={b} className="flex gap-2.5 text-[15.5px] leading-snug text-label-primary">
                        <span aria-hidden className="mt-[8px] h-1.5 w-1.5 shrink-0 rounded-full bg-botanical-500" />
                        {b}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {x.notFor.length > 0 && (
                <div className="rounded-[22px] bg-caution-50 px-5 py-5 sm:px-6">
                  <h3 className="hp-subheading">Probably not for</h3>
                  <ul className="mt-3 space-y-2">
                    {x.notFor.map((b) => (
                      <li key={b} className="flex gap-2.5 text-[15.5px] leading-snug text-label-primary">
                        <span aria-hidden className="mt-[8px] h-1.5 w-1.5 shrink-0 rounded-full bg-caution-500" />
                        {b}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
            <p className="mt-4 text-[13.5px] text-label-tertiary">From the product’s record in HeyPsych’s catalog.</p>
          </Section>
        )}

        {/* 6. Before you sign ---------------------------------------------------------- */}
        <Section id="confirm" title="Confirm before you sign">
          <ul className="max-w-[52rem] divide-y divide-[var(--color-separator)] border-y border-separator">
            {baa && (
              <li className="py-4">
                <p className="text-[16px] font-semibold text-label-primary">Business associate agreement</p>
                <p className="mt-1 text-[15.5px] leading-relaxed text-label-secondary">
                  {BAA_SENTENCE[baa.state]}{" "}
                  {baa.source ? (
                    <a href={baa.source.url} target="_blank" rel="noopener noreferrer" className="hp-link">
                      {provenanceLabel(baa.source.status)}
                      {baa.source.date ? ` ${day(baa.source.date)}` : ""} <span aria-hidden="true">↗</span>
                    </a>
                  ) : (
                    baa.state === "yes" && <span>The vendor states it; there is no source on file.</span>
                  )}{" "}
                  Ask which plans include it. A signed BAA is one requirement of HIPAA, not compliance on its own.
                </p>
              </li>
            )}
            {x.epcs && (
              <li className="py-4">
                <p className="text-[16px] font-semibold text-label-primary">{x.epcs.headline}</p>
                <p className="mt-1 text-[15.5px] leading-relaxed text-label-secondary">{x.epcs.detail}</p>
              </li>
            )}
            <li className="py-4">
              <p className="text-[16px] font-semibold text-label-primary">Price and plan</p>
              <p className="mt-1 text-[15.5px] leading-relaxed text-label-secondary">
                {x.pricing.lastVerified ? `HeyPsych last checked the vendor’s prices on ${day(x.pricing.lastVerified)}.` : "HeyPsych has not checked the vendor’s prices yet."} Confirm the current price, which plan includes the work you need, and any fees for card payments, claims or messages.
              </p>
            </li>
            <li className="py-4">
              <p className="text-[16px] font-semibold text-label-primary">Security attestations</p>
              <ul className="mt-1 flex flex-wrap gap-x-6 gap-y-1 text-[15.5px] text-label-secondary">
                {others.map((c) => (
                  <li key={c.id}>
                    {c.label}: <span className="font-medium text-label-primary">{STATE_TEXT[c.state]}</span>
                    {c.detail ? ` (${c.detail})` : ""}
                    {c.source && (
                      <a href={c.source.url} target="_blank" rel="noopener noreferrer" className="ml-1.5 text-[13.5px] text-label-tertiary underline decoration-separator-opaque underline-offset-2 hover:text-evergreen-700">
                        {provenanceLabel(c.source.status)}
                        {c.source.date ? ` ${day(c.source.date)}` : ""} <span aria-hidden="true">↗</span>
                      </a>
                    )}
                  </li>
                ))}
              </ul>
              <p className="mt-1 text-[14px] text-label-tertiary">“Not stated” means the record has no answer either way.</p>
            </li>
          </ul>
        </Section>

        {/* 7. Alternatives -------------------------------------------------------------- */}
        {(recommendations.length > 0 || alternatives.length > 0) && (
          <Section id="alternatives" title="Alternatives worth considering">
            <ul className="overflow-hidden rounded-[22px] bg-white ring-1 ring-separator">
              {recommendations.map((rec) => (
                <li key={rec.segment} className="border-t border-separator first:border-t-0">
                  <Link href={recommendationHref(rec.tool.slug, rec.tool.primary_category)} className="group flex min-h-[64px] items-start gap-4 px-4 py-4 sm:px-5">
                    <span className="min-w-0 flex-1">
                      <span className="block text-[16.5px] font-semibold text-label-primary group-hover:text-evergreen-800">{rec.tool.name}</span>
                      <span className="mt-0.5 block text-[14.5px] leading-snug text-label-secondary">
                        <span className="font-medium text-label-primary">{rec.label.replace(/^Best /, "").replace(/^for /, "For ")}.</span> {rec.reason}
                      </span>
                    </span>
                    <ArrowRight aria-hidden className="mt-1 h-4 w-4 shrink-0 text-label-quaternary transition-transform group-hover:translate-x-0.5 group-hover:text-evergreen-700" />
                  </Link>
                </li>
              ))}
              {alternatives.map((alt) => (
                <li key={alt.slug} className="border-t border-separator first:border-t-0">
                  <Link href={alt.href} className="group flex min-h-[64px] items-start gap-4 px-4 py-4 sm:px-5">
                    <span className="min-w-0 flex-1">
                      <span className="block text-[16.5px] font-semibold text-label-primary group-hover:text-evergreen-800">{alt.name}</span>
                      {alt.oneLiner && <span className="mt-0.5 block text-[14.5px] leading-snug text-label-secondary">{alt.oneLiner}</span>}
                    </span>
                    <span className="hidden shrink-0 pt-0.5 text-right text-[14px] font-medium text-label-primary sm:block">{alt.price ?? "Price not published"}</span>
                    <ArrowRight aria-hidden className="mt-1 h-4 w-4 shrink-0 text-label-quaternary transition-transform group-hover:translate-x-0.5 group-hover:text-evergreen-700" />
                  </Link>
                </li>
              ))}
            </ul>
            <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-1">
              {compareHref && (
                <Link href={compareHref} className={BUTTON.quiet}>
                  Compare {x.name} with the first two <ArrowRight aria-hidden className="h-4 w-4" />
                </Link>
              )}
              <Link href={`/tools/alternatives/${slug}`} className={BUTTON.quiet}>
                All {x.name} alternatives
              </Link>
            </div>
            {comparisons.length > 0 && (
              <div className="mt-6">
                <h3 className="hp-subheading">Written head-to-heads</h3>
                <ul className="mt-1 flex flex-wrap gap-x-6">
                  {comparisons.map((c) => (
                    <li key={c.slug}>
                      <Link href={`/tools/compare/${c.slug}`} prefetch={false} className="inline-flex min-h-[44px] items-center text-[15px] text-label-secondary hover:text-label-primary hover:underline hover:underline-offset-4">
                        {c.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </Section>
        )}

        {/* 8. In your practice ------------------------------------------------------------ */}
        <section aria-labelledby="architect-title" className="my-4 rounded-[30px] bg-evergreen-800 px-6 py-8 text-white sm:px-10 sm:py-10">
          <div className="grid items-center gap-6 lg:grid-cols-[minmax(0,1fr)_auto] lg:gap-10">
            <div>
              <h2 id="architect-title" className="hp-heading text-white">
                How it would change your practice
              </h2>
              <p className="mt-2 max-w-[44rem] text-[16px] leading-relaxed text-white/80">
                Practice Architect puts the options for {soft(category.label)} into a whole practice: what each covers, what it replaces, and what it costs at your headcount.
              </p>
            </div>
            <Link
              href={architectHref}
              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-full bg-white px-6 py-3 text-[15.5px] font-semibold text-evergreen-800 transition-colors hover:bg-botanical-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-evergreen-800"
            >
              Plan it in Practice Architect <ArrowRight aria-hidden className="h-4 w-4" />
            </Link>
          </div>
        </section>

        {/* 9. Sources -------------------------------------------------------------------- */}
        <Section id="sources" title="Where this comes from">
          <ul className="max-w-[52rem] space-y-2 text-[15px] leading-relaxed text-label-secondary">
            {lastReviewed && <li>HeyPsych last reviewed this record on {lastReviewed}.</li>}
            <li>
              Prices: {x.pricing.lastVerified ? `the vendor’s pricing page, checked ${day(x.pricing.lastVerified)}` : "the vendor’s published prices, not yet checked by HeyPsych"}
              {x.pricing.url && (
                <>
                  {" "}
                  (
                  <a href={x.pricing.url} target="_blank" rel="noopener noreferrer" className="hp-link">
                    source <span aria-hidden="true">↗</span>
                  </a>
                  )
                </>
              )}
              .
            </li>
            {x.compliance
              .filter((c) => c.source)
              .map((c) => (
                <li key={c.id}>
                  {c.label}: {provenanceLabel(c.source!.status).toLowerCase()}
                  {c.source!.date ? `, ${day(c.source!.date)}` : ""} (
                  <a href={c.source!.url} target="_blank" rel="noopener noreferrer" className="hp-link">
                    source <span aria-hidden="true">↗</span>
                  </a>
                  ).
                </li>
              ))}
            <li>Who it suits: our reviewers’ notes. Capabilities and integrations: as the vendor states them.</li>
            <li>
              Something wrong or out of date?{" "}
              <Link href="/tools/claim" className="hp-link">
                Send a correction with a public source
              </Link>
              .
            </li>
          </ul>
        </Section>

        {/* The full guide ----------------------------------------------------------------- */}
        {guide.length > 0 && (
          <section id="full-guide" aria-labelledby="full-guide-title" className="scroll-mt-24 border-t border-separator py-12 sm:py-14">
            <h2 id="full-guide-title" className="hp-heading">
              The full guide to {x.name}
            </h2>
            <p className="mt-2 max-w-[44rem] text-[15.5px] leading-relaxed text-label-secondary">The long form, for anyone who wants it: the record’s description, who uses it, the company and common questions.</p>
            <div className="mt-6">
              <GuideChapters chapters={guide} groupOrder={["About", "Questions"]} subject={x.name} />
            </div>
          </section>
        )}

        <footer className="mb-16 border-t border-separator pt-6">
          <p className="max-w-3xl text-[13.5px] leading-relaxed text-label-tertiary">
            Details come from the vendor and public sources and can change. Check pricing, BAA terms and compliance with the vendor before you buy.{" "}
            <Link href={`/tools/for-clinicians/${categorySlug}`} className="underline decoration-separator-opaque underline-offset-4 hover:text-label-secondary">
              More {soft(category.label)}
            </Link>
          </p>
        </footer>
      </div>
    </div>
  );
}
