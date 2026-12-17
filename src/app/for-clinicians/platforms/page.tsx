// src/app/for-clinicians/platforms/page.tsx
// Provider platforms comparison page - "where to work" decisions for therapists

import { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { ProductMonogram } from "@/components/catalog/ProductChip";
import {
  ProviderPlatformService,
  PLATFORM_TYPES,
  type ProviderPlatform,
} from "@/lib/platforms/provider-platform-service";

export const metadata: Metadata = {
  alternates: { canonical: "/for-clinicians/platforms" },
  title: "Compare Therapist Platforms: Headway vs Grow vs Alma vs Rula",
  description:
    "Compare provider platforms for therapists. Headway, Grow Therapy, Alma, Rula, SonderMind - credentialing speed, pay rates, fee structures, and what you own.",
};

function PlatformCard({ platform }: { platform: ProviderPlatform }) {
  const pricing = platform.pricing;

  return (
    <div className="flex flex-col rounded-[24px] bg-white p-6 ring-1 ring-separator transition-shadow hover:shadow-elevated">
      <div className="mb-3 flex items-center gap-3">
        <ProductMonogram slug={platform.slug} name={platform.name} size={40} />
        <h3 className="text-[19px] font-semibold text-label-primary">{platform.name}</h3>
      </div>

      {platform.one_liner && (
        <p className="text-label-secondary text-sm mb-4">{platform.one_liner}</p>
      )}

      {/* Key Info */}
      <div className="space-y-2 mb-4">
        {pricing?.starting_price_display && (
          <div className="flex items-center text-sm">
            <span className="text-label-tertiary w-24">Cost:</span>
            <span className="font-medium">{pricing.starting_price_display}</span>
          </div>
        )}
        {pricing?.model && (
          <div className="flex items-center text-sm">
            <span className="text-label-tertiary w-24">Model:</span>
            <span className="capitalize">{pricing.model.replace(/-/g, " ")}</span>
          </div>
        )}
      </div>

      {/* Best For */}
      {platform.best_for && platform.best_for.length > 0 && (
        <div className="mb-4">
          <p className="text-xs text-label-tertiary uppercase tracking-wide mb-2">
            Best for
          </p>
          <ul className="text-sm text-label-secondary space-y-1">
            {platform.best_for.slice(0, 2).map((item, i) => (
              <li key={i} className="flex items-start">
                <span className="text-botanical-600 mr-2">+</span>
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Not For */}
      {platform.not_for && platform.not_for.length > 0 && (
        <div className="mb-4">
          <p className="text-xs text-label-tertiary uppercase tracking-wide mb-2">
            Not ideal for
          </p>
          <ul className="text-sm text-label-secondary space-y-1">
            {platform.not_for.slice(0, 2).map((item, i) => (
              <li key={i} className="flex items-start">
                <span className="text-caution-600 mr-2">-</span>
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <Link
        href={`/for-clinicians/platforms/${platform.slug}`}
        className="mt-auto inline-flex min-h-[40px] items-center pt-2 text-[15px] font-medium text-evergreen-700 hover:underline"
      >
        View details →
      </Link>
    </div>
  );
}

export default async function PlatformsPage() {
  const contractorPlatforms = await ProviderPlatformService.getTherapistContractorPlatforms();
  const w2Platforms = await ProviderPlatformService.getByType("w2-employer");
  const dtcPlatforms = await ProviderPlatformService.getByType("dtc-provider");
  const b2bPlatforms = await ProviderPlatformService.getByType("b2b-employer");

  return (
    <div className="mx-auto max-w-[1320px] px-5 pb-24 pt-8 sm:px-8 sm:pt-12 lg:pt-14">
      {/* Header */}
      <div className="mb-12">
        <h1 className="hp-title mb-4 text-[40px] sm:text-[54px]">
          Compare Provider Platforms
        </h1>
        <p className="hp-lede max-w-3xl">
          Thinking about joining Headway, Grow, Alma, or another platform?
          These aren&apos;t software tools—they&apos;re &quot;where to work&quot; decisions that affect
          your income, autonomy, and practice ownership.
        </p>
      </div>

      {/* How these platforms work */}
      <div className="bg-ivory rounded-[24px] p-6 mb-6">
        <h2 className="font-semibold text-label-primary mb-2">
          How these platforms work
        </h2>
        <p className="text-label-secondary text-sm">
          With platforms like Headway, Grow, Alma, and Rula, you work as a contractor
          using their insurance credentials. If you leave, those credentials
          and client relationships typically stay with the platform. This is different
          from building your own independent practice with your own panels.
        </p>
      </div>

      {/* Practice Architect CTA */}
      <div className="rounded-[24px] bg-evergreen-800 text-white p-6 mb-12">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <p className="hp-eyebrow mb-1 text-botanical-200">
              Want to build your own practice instead?
            </p>
            <h3 className="hp-heading mb-1 text-[24px] text-white">
              Practice Architect
            </h3>
            <p className="max-w-[40rem] text-[15px] text-white/80">
              Plan an independent practice where <strong className="text-white">you</strong> own your credentials and client relationships: what it would take, earn and cost, and the software to run it.
            </p>
          </div>
          <Link
            href="/architect"
            className="group flex items-center justify-center gap-2 min-h-[44px] rounded-full bg-surface px-6 py-3 text-[15px] font-semibold text-evergreen-800 transition-colors hover:bg-botanical-50 whitespace-nowrap"
          >
            Build Your Practice
            <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
          </Link>
        </div>
      </div>

      {/* Therapist Contractor Platforms */}
      <section className="mb-16">
        <h2 className="hp-heading mb-2 text-[26px] sm:text-[30px]">
          Therapist Contractor Platforms
        </h2>
        <p className="text-label-secondary mb-6">
          Join as a 1099 contractor. They handle credentialing and billing; you see clients.
          Trade a percentage fee for convenience.
        </p>

        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
          {contractorPlatforms.map((platform) => (
            <PlatformCard key={platform.slug} platform={platform} />
          ))}
        </div>
      </section>

      {/* W2 Employer Platforms */}
      {w2Platforms.length > 0 && (
        <section className="mb-16">
          <h2 className="hp-heading mb-2 text-[26px] sm:text-[30px]">
            W2 Employer Platforms
          </h2>
          <p className="text-label-secondary mb-6">
            Work as a W2 employee with benefits. Different tradeoff: stability and support,
            but less autonomy and typically productivity-based compensation.
          </p>

          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {w2Platforms.map((platform) => (
              <PlatformCard key={platform.slug} platform={platform} />
            ))}
          </div>
        </section>
      )}

      {/* DTC Platforms */}
      {dtcPlatforms.length > 0 && (
        <section className="mb-16">
          <h2 className="hp-heading mb-2 text-[26px] sm:text-[30px]">
            Direct-to-Consumer Platforms
          </h2>
          <p className="text-label-secondary mb-6">
            Consumer-facing platforms with provider networks. Often subscription-based
            for clients with provider payment per session.
          </p>

          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {dtcPlatforms.map((platform) => (
              <PlatformCard key={platform.slug} platform={platform} />
            ))}
          </div>
        </section>
      )}

      {/* B2B Note */}
      <section className="bg-ivory rounded-[24px] p-8">
        <h2 className="hp-heading mb-2 text-[22px]">
          Looking for B2B / Employer Platforms?
        </h2>
        <p className="text-label-secondary mb-4">
          Platforms like Lyra Health, Spring Health, and Modern Health are
          enterprise mental health benefits—they contract with employers,
          not individual clinicians looking to build a practice.
        </p>
        <p className="text-label-secondary">
          If you&apos;re a clinician wanting to work with these, they typically
          recruit through their own channels rather than open signup.
        </p>
      </section>
    </div>
  );
}
