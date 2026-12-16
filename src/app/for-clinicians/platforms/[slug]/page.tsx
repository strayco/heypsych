// src/app/for-clinicians/platforms/[slug]/page.tsx
// Individual provider platform detail page

import { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import {
  ProviderPlatformService,
  type ProviderPlatform,
} from "@/lib/platforms/provider-platform-service";

interface PageProps {
  params: Promise<{ slug: string }>;
}

export async function generateStaticParams() {
  const slugs = await ProviderPlatformService.getAllSlugs();
  return slugs.map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const platform = await ProviderPlatformService.getBySlug(slug);

  if (!platform) {
    return { title: "Platform Not Found" };
  }

  return {
    title: platform.seo?.title || `${platform.name} Review | HeyPsych`,
    description:
      platform.seo?.meta_description ||
      platform.short_description ||
      `${platform.name} platform review for therapists.`,
  };
}

export default async function PlatformDetailPage({ params }: PageProps) {
  const { slug } = await params;
  const platform = await ProviderPlatformService.getBySlug(slug);

  if (!platform) {
    notFound();
  }

  const pricing = platform.pricing;
  const company = platform.company_info as any;
  const faqs = platform.seo?.faqs;
  const fairness = (platform as any).fairness_rating;
  const gotchas = (platform as any).hidden_gotchas;

  return (
    <div className="mx-auto max-w-[1320px] px-5 pb-24 pt-8 sm:px-8 sm:pt-12 [&>*]:max-w-[920px]">
      {/* Breadcrumb */}
      <nav className="text-sm text-label-tertiary mb-6">
        <Link href="/for-clinicians/platforms" className="hover:text-label-secondary">
          Platforms
        </Link>
        <span className="mx-2">/</span>
        <span className="text-label-primary">{platform.name}</span>
      </nav>

      {/* Header */}
      <header className="mb-8">
        <h1 className="hp-title mb-4 text-[40px] sm:text-[54px]">{platform.name}</h1>
        {platform.one_liner && (
          <p className="hp-lede">{platform.one_liner}</p>
        )}
      </header>

      {/* Key Info Card */}
      <div className="bg-ivory rounded-[24px] p-6 mb-8">
        <div className="grid md:grid-cols-3 gap-6">
          {pricing?.starting_price_display && (
            <div>
              <p className="text-sm text-label-tertiary mb-1">Cost to join</p>
              <p className="font-semibold text-lg">{pricing.starting_price_display}</p>
            </div>
          )}
          {pricing?.model && (
            <div>
              <p className="text-sm text-label-tertiary mb-1">Pricing model</p>
              <p className="font-semibold text-lg capitalize">
                {pricing.model.replace(/-/g, " ")}
              </p>
            </div>
          )}
          {company?.founded_year && (
            <div>
              <p className="text-sm text-label-tertiary mb-1">Founded</p>
              <p className="font-semibold text-lg">{company.founded_year}</p>
            </div>
          )}
        </div>
      </div>

      {/* Description */}
      {platform.long_description && (
        <section className="mb-8">
          <h2 className="hp-heading mb-4 text-[26px] sm:text-[30px]">Overview</h2>
          <p className="text-label-secondary leading-relaxed">{platform.long_description}</p>
        </section>
      )}

      {/* Best For / Not For */}
      <div className="grid md:grid-cols-2 gap-8 mb-8">
        {platform.best_for && platform.best_for.length > 0 && (
          <section>
            <h2 className="hp-heading mb-4 text-[22px]">Best for</h2>
            <ul className="space-y-2">
              {platform.best_for.map((item, i) => (
                <li key={i} className="flex items-start text-label-secondary">
                  <span className="text-botanical-600 mr-3 mt-1">✓</span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </section>
        )}

        {platform.not_for && platform.not_for.length > 0 && (
          <section>
            <h2 className="hp-heading mb-4 text-[22px]">Not ideal for</h2>
            <ul className="space-y-2">
              {platform.not_for.map((item, i) => (
                <li key={i} className="flex items-start text-label-secondary">
                  <span className="text-caution-600 mr-3 mt-1">!</span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>

      {/* Pricing Details */}
      {pricing?.notes && (
        <section className="mb-8">
          <h2 className="hp-heading mb-4 text-[26px] sm:text-[30px]">Pricing details</h2>
          <p className="text-label-secondary">{pricing.notes}</p>
        </section>
      )}

      {/* Fairness Rating */}
      {fairness && (
        <section className="mb-8">
          <h2 className="hp-heading mb-4 text-[26px] sm:text-[30px]">HeyPsych Fairness Rating</h2>
          <div className="bg-ivory rounded-[24px] p-6">
            <div className="flex items-center gap-4 mb-6">
              <div className={`text-4xl font-bold px-4 py-2 rounded-lg ${
                fairness.grade === 'A' ? 'bg-botanical-100 text-botanical-800' :
                fairness.grade === 'B' ? 'bg-sky-100 text-sky-800' :
                fairness.grade?.startsWith('C') ? 'bg-caution-100 text-caution-800' :
                fairness.grade === 'D' ? 'bg-terracotta-100 text-terracotta-800' :
                'bg-terracotta-200 text-terracotta-900'
              }`}>
                {fairness.grade}
              </div>
              <div>
                <p className="text-2xl font-semibold text-label-primary">{fairness.overall_score}/100</p>
                <p className="text-sm text-label-tertiary">Overall fairness score</p>
              </div>
            </div>

            {fairness.breakdown && (
              <div className="space-y-3">
                {Object.entries(fairness.breakdown).map(([key, data]: [string, any]) => (
                  <div key={key} className="flex items-center justify-between">
                    <div className="flex-1">
                      <p className="text-sm font-medium text-label-secondary capitalize">
                        {key.replace(/_/g, ' ')}
                      </p>
                      <p className="text-xs text-label-tertiary">{data.notes}</p>
                    </div>
                    <div className="flex items-center gap-2 ml-4">
                      <div className="w-24 bg-fill-tertiary rounded-full h-2">
                        <div
                          className={`h-2 rounded-full ${
                            data.score >= 70 ? 'bg-botanical-500' :
                            data.score >= 50 ? 'bg-caution-400' :
                            data.score >= 30 ? 'bg-terracotta-400' :
                            'bg-terracotta-600'
                          }`}
                          style={{ width: `${data.score}%` }}
                        />
                      </div>
                      <span className="text-sm font-medium w-8 text-right">{data.score}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {fairness.methodology && (
              <p className="text-xs text-label-tertiary mt-4 pt-4 border-t border-separator">{fairness.methodology}</p>
            )}
          </div>
        </section>
      )}

      {/* Hidden Gotchas */}
      {gotchas && Object.keys(gotchas).length > 0 && (
        <section className="mb-8">
          <h2 className="hp-heading mb-4 text-[26px] sm:text-[30px]">What to watch out for</h2>
          <div className="space-y-4">
            {Object.entries(gotchas).map(([key, data]: [string, any]) => (
              <div key={key} className="rounded-[20px] bg-caution-50 p-4">
                <h3 className="font-semibold text-caution-900 mb-2 capitalize">
                  {key.replace(/_/g, ' ')}
                </h3>
                {data.issue && <p className="text-caution-800 text-sm mb-1"><strong>Issue:</strong> {data.issue}</p>}
                {data.impact && <p className="text-caution-800 text-sm mb-1"><strong>Impact:</strong> {data.impact}</p>}
                {data.mitigation && <p className="text-caution-800 text-sm"><strong>Mitigation:</strong> {data.mitigation}</p>}
                {data.context && <p className="text-caution-700 text-sm italic">{data.context}</p>}
                {data.note && <p className="text-caution-700 text-sm italic">{data.note}</p>}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* FAQs */}
      {faqs && faqs.length > 0 && (
        <section className="mb-8">
          <h2 className="hp-heading mb-4 text-[26px] sm:text-[30px]">
            Frequently asked questions
          </h2>
          <div className="space-y-6">
            {faqs.map((faq, i) => (
              <div key={i}>
                <h3 className="font-semibold text-label-primary mb-2">{faq.q}</h3>
                <p className="text-label-secondary">{faq.a}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Company Info */}
      {company && (
        <section className="bg-ivory rounded-[24px] p-6 mb-8">
          <h2 className="mb-4 text-[17px] font-semibold text-label-primary">Company info</h2>
          <dl className="grid grid-cols-2 gap-4 text-sm mb-6">
            {company.headquarters && (
              <>
                <dt className="text-label-tertiary">Headquarters</dt>
                <dd className="text-label-primary">{company.headquarters}</dd>
              </>
            )}
            {company.employee_count && (
              <>
                <dt className="text-label-tertiary">Employees</dt>
                <dd className="text-label-primary">{company.employee_count}</dd>
              </>
            )}
            {company.funding_status && (
              <>
                <dt className="text-label-tertiary">Funding status</dt>
                <dd className="text-label-primary">{company.funding_status}</dd>
              </>
            )}
            {company.funding?.total_raised && (
              <>
                <dt className="text-label-tertiary">Total raised</dt>
                <dd className="text-label-primary font-medium">{company.funding.total_raised}</dd>
              </>
            )}
            {company.funding?.valuation && (
              <>
                <dt className="text-label-tertiary">Valuation</dt>
                <dd className="text-label-primary font-medium">{company.funding.valuation}</dd>
              </>
            )}
            {company.funding?.latest_round && (
              <>
                <dt className="text-label-tertiary">Latest round</dt>
                <dd className="text-label-primary">{company.funding.latest_round}{company.funding.latest_round_amount ? ` (${company.funding.latest_round_amount})` : ''}</dd>
              </>
            )}
            {company.clinician_founded !== undefined && (
              <>
                <dt className="text-label-tertiary">Clinician-founded</dt>
                <dd className={company.clinician_founded ? "text-botanical-700 font-medium" : "text-label-secondary"}>
                  {company.clinician_founded ? "Yes ✓" : "No"}
                </dd>
              </>
            )}
          </dl>

          {/* Founders */}
          {company.founders && company.founders.length > 0 && (
            <div className="border-t border-separator pt-4">
              <h3 className="text-sm font-semibold text-label-secondary mb-3">Founders</h3>
              <div className="space-y-3">
                {company.founders.map((founder: any, i: number) => (
                  <div key={i} className="flex items-start gap-3">
                    <div className={`w-2 h-2 rounded-full mt-2 ${founder.is_clinician ? 'bg-botanical-500' : 'bg-label-quaternary'}`} />
                    <div>
                      <p className="font-medium text-label-primary">
                        {founder.name}
                        {founder.credentials && <span className="text-label-tertiary ml-1">({founder.credentials.join(', ')})</span>}
                      </p>
                      <p className="text-sm text-label-secondary">{founder.title}</p>
                      {founder.background && <p className="text-xs text-label-tertiary">{founder.background}</p>}
                      {founder.status === 'departed' && <span className="text-xs text-label-tertiary italic">(departed)</span>}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Investors */}
          {company.funding?.key_investors && company.funding.key_investors.length > 0 && (
            <div className="border-t border-separator pt-4 mt-4">
              <h3 className="text-sm font-semibold text-label-secondary mb-2">Key investors</h3>
              <p className="text-sm text-label-secondary">{company.funding.key_investors.join(', ')}</p>
            </div>
          )}

          {/* Context note */}
          {company.funding?.context && (
            <p className="text-xs text-label-tertiary mt-4 pt-4 border-t italic">{company.funding.context}</p>
          )}
        </section>
      )}

      {/* Back link */}
      <div className="mt-12 pt-8 border-t border-separator">
        <Link
          href="/for-clinicians/platforms"
          className="inline-flex min-h-[40px] items-center font-medium text-evergreen-700 hover:underline"
        >
          ← Compare all platforms
        </Link>
      </div>
    </div>
  );
}
