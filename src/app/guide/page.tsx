/**
 * Guide Hub Page
 * 
 * Landing page for all programmatic SEO guides.
 * Dynamically shows statistics based on actual JSON data.
 */

import { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { DirectoryIntro } from "@/components/directory/DirectoryIntro";
import { TONE_STYLE } from "@/components/directory/tone";
import type { WaveTone } from "@/components/illustrations/Waves";
import { SearchBox } from "@/components/search/SearchBox";
import { getDynamicPageStats } from '@/lib/programmatic-seo/dynamic-generator';

export const metadata: Metadata = {
  title: 'Mental Health Treatment Guides',
  description: 'Comprehensive guides on medications, therapies, and treatments for mental health conditions. Evidence-based information tailored to your needs.',
  alternates: {
    canonical: 'https://heypsych.com/guide',
  },
  openGraph: {
    images: ["/images/og/heypsych.png?v=20261216"],
    title: 'Mental Health Treatment Guides',
    description: 'Comprehensive guides on medications, therapies, and treatments for mental health conditions.',
    url: 'https://heypsych.com/guide',
    type: 'website',
  },
};

// The colour of each group, from the condition or kind it is about.
const CATEGORY_TONE: Record<string, WaveTone> = {
  'Anxiety Medications': 'sage',
  'Depression Treatments': 'sky',
  'ADHD Medications': 'sky',
  'Medication Comparisons': 'mist',
  'Side Effects & Safety': 'terracotta',
  'Natural Approaches': 'ochre',
};

// Guide categories with example links
const GUIDE_CATEGORIES = [
  {
    title: 'Anxiety Medications',
    description: 'Guides on medications commonly prescribed for anxiety disorders',
    icon: '💊',
    links: [
      { title: 'Lexapro for Anxiety', href: '/guide/lexapro-for-anxiety' },
      { title: 'Zoloft for Anxiety', href: '/guide/zoloft-for-anxiety' },
      { title: 'Buspirone for Anxiety', href: '/guide/buspirone-for-anxiety' },
      { title: 'Xanax for Panic', href: '/guide/xanax-for-panic-disorder' },
    ],
  },
  {
    title: 'Depression Treatments',
    description: 'Evidence-based guides for treating depression',
    icon: '🧠',
    links: [
      { title: 'Prozac for Depression', href: '/guide/prozac-for-depression' },
      { title: 'Wellbutrin for Depression', href: '/guide/wellbutrin-for-depression' },
      { title: 'CBT for Depression', href: '/guide/cognitive-behavioral-therapy-for-depression' },
      { title: 'Natural Remedies', href: '/guide/natural-remedies-for-depression' },
    ],
  },
  {
    title: 'ADHD Medications',
    description: 'Guides on stimulant and non-stimulant ADHD treatments',
    icon: '⚡',
    links: [
      { title: 'Adderall for ADHD', href: '/guide/adderall-for-adhd' },
      { title: 'Ritalin for ADHD', href: '/guide/ritalin-for-adhd' },
      { title: 'Adderall vs Ritalin', href: '/guide/adderall-vs-ritalin' },
      { title: 'Strattera for ADHD', href: '/guide/strattera-for-adhd' },
    ],
  },
  {
    title: 'Medication Comparisons',
    description: 'Side-by-side comparisons to help you understand your options',
    icon: '⚖️',
    links: [
      { title: 'Lexapro vs Zoloft', href: '/guide/lexapro-vs-zoloft' },
      { title: 'Prozac vs Zoloft', href: '/guide/prozac-vs-zoloft' },
      { title: 'Wellbutrin vs Lexapro', href: '/guide/lexapro-vs-wellbutrin' },
      { title: 'Xanax vs Klonopin', href: '/guide/klonopin-vs-xanax' },
    ],
  },
  {
    title: 'Side Effects & Safety',
    description: 'What to expect and how to manage medication effects',
    icon: '⚠️',
    links: [
      { title: 'Lexapro Side Effects', href: '/guide/lexapro-side-effects' },
      { title: 'Zoloft Withdrawal', href: '/guide/zoloft-withdrawal-symptoms' },
      { title: 'Lexapro & Alcohol', href: '/guide/can-you-drink-alcohol-on-lexapro' },
      { title: 'Lexapro Weight Gain', href: '/guide/does-lexapro-cause-weight-gain' },
    ],
  },
  {
    title: 'Natural Approaches',
    description: 'Non-medication options and complementary treatments',
    icon: '🌿',
    links: [
      { title: 'Natural Anxiety Relief', href: '/guide/natural-remedies-for-anxiety' },
      { title: 'Depression Without Meds', href: '/guide/how-to-treat-depression-without-medication' },
      { title: 'Home Remedies for Anxiety', href: '/guide/home-remedies-for-anxiety' },
      { title: 'Natural ADHD Management', href: '/guide/natural-remedies-for-adhd' },
    ],
  },
];

export default async function GuidePage() {
  // Get dynamic stats from your actual JSON files
  let stats: {
    total: number;
    byType: Record<string, number>;
    bySearchVolume: Record<string, number>;
    topTreatments: { slug: string; pages: number }[];
    topConditions: { slug: string; pages: number }[];
  } = { 
    total: 0, 
    byType: {}, 
    bySearchVolume: {}, 
    topTreatments: [], 
    topConditions: [] 
  };
  
  try {
    stats = await getDynamicPageStats();
  } catch (error) {
    console.error('Error getting page stats:', error);
  }

  return (
    <div className="bg-canvas">
      <DirectoryIntro
        title="Treatment guides"
        tone="ochre"
        seed="guide"
        trail={[{ label: "Reference", href: "/browse" }, { label: "Treatments", href: "/treatments" }]}
        current="Guides"
        description="Guides to medications, therapies, and other treatments for specific conditions, ages, and goals, with the evidence behind each."
        footnote={stats.total > 0 ? `${stats.total.toLocaleString()} guides.` : undefined}
        compact
      >
        <SearchBox variant="hero" placeholder="Search treatments, conditions or comparisons" />
      </DirectoryIntro>

      {/* Guide Categories */}
      <section aria-labelledby="guide-categories" className="mx-auto max-w-[1320px] px-5 sm:px-8">
        <h2 id="guide-categories" className="hp-heading text-[28px] sm:text-[34px]">
          Browse by category
        </h2>
        <div className="mt-6 gap-3 sm:columns-2 lg:columns-3">
          {GUIDE_CATEGORIES.map((category) => {
            const t = TONE_STYLE[CATEGORY_TONE[category.title] ?? 'sage'];
            return (
              <section key={category.title} aria-label={category.title} className={`mb-3 break-inside-avoid rounded-[24px] p-5 ring-1 ring-black/[0.04] sm:p-6 ${t.ground}`}>
                <h3 className="hp-heading text-[22px] sm:text-[24px]">{category.title}</h3>
                <p className="mt-1 text-[14px] leading-snug text-label-secondary">{category.description}</p>
                <ul className="mt-4 space-y-1.5">
                  {category.links.map((link) => (
                    <li key={link.href}>
                      <Link
                        href={link.href}
                        className="group flex min-h-11 items-center justify-between gap-3 rounded-[14px] bg-surface/80 px-4 py-2.5 text-[15px] font-medium text-label-primary ring-1 ring-black/[0.03] transition-colors hover:bg-surface hover:text-evergreen-800"
                      >
                        {link.title}
                        <ArrowRight aria-hidden className="h-4 w-4 shrink-0 text-label-quaternary transition-transform group-hover:translate-x-0.5 group-hover:text-evergreen-700" />
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
      </section>

      {/* Quick links */}
      <section aria-labelledby="guide-quick" className="mx-auto max-w-[1320px] px-5 pb-20 pt-10 sm:px-8 sm:pt-14">
        <h2 id="guide-quick" className="hp-heading text-[24px] sm:text-[28px]">
          Quick links
        </h2>
        <ul className="mt-4 flex flex-wrap gap-2">
          {[
            'Lexapro side effects',
            'Zoloft vs Lexapro',
            'Anxiety symptoms in women',
            'How long does Lexapro take to work',
            'Natural remedies for depression',
            'ADHD in adults',
            'Prozac withdrawal',
            'CBT for anxiety',
            'Depression treatment options',
            'Wellbutrin weight loss',
          ].map((term) => (
            <li key={term}>
              <Link
                href={`/guide/${term.toLowerCase().replace(/\s+/g, '-')}`}
                className="inline-flex min-h-10 items-center rounded-full bg-surface px-4 text-[14.5px] text-label-primary ring-1 ring-separator transition-colors hover:text-evergreen-800 hover:ring-evergreen-300"
              >
                {term}
              </Link>
            </li>
          ))}
        </ul>
        <p className="mt-8 text-[15px] text-label-secondary">
          Can&apos;t find what you&apos;re looking for?{" "}
          <Link href="/search" className="font-semibold text-evergreen-700 underline decoration-evergreen-200 underline-offset-4 hover:decoration-evergreen-700">
            Search all content
          </Link>{" "}
          for specific treatments, conditions, or comparisons.
        </p>
      </section>
    </div>
  );
}
