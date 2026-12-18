import { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { getConditionsServer, getResourcesByCategoryServer } from "@/lib/data/server-queries";
import { SITE_CONFIG } from "@/lib/seo/config";
import { AZIndex } from "@/components/directory/AZIndex";
import { CONDITION_TOPICS, FEATURED_TOPICS } from "@/components/directory/condition-topics";
import { TopicMosaic, type CountedTopic } from "@/components/directory/TopicMosaic";
import { SearchBox } from "@/components/search/SearchBox";

/**
 * Understand: the hub for conditions, symptoms, assessments and guides.
 *
 * A title and one line, a search that understands everyday words, the
 * condition topics as a composition (the topics with flagship pictures
 * larger), the other ways in as quiet rows, and every condition A–Z last,
 * every link in the HTML. Server-rendered; the browser receives one small
 * item per condition, not the records.
 */

export const metadata: Metadata = {
  title: "Mental Health Conditions A-Z | Evidence-Based Information",
  description:
    "Comprehensive, evidence-based information on mental health conditions including symptoms, diagnosis, treatment options, and support resources. Browse conditions A-Z.",
  keywords:
    "mental health conditions, psychiatric disorders, mental illness, depression, anxiety, ADHD, bipolar disorder, PTSD, schizophrenia, mental health diagnosis",
  alternates: {
    canonical: `${SITE_CONFIG.url}/conditions`,
  },
  openGraph: {
    images: ["/images/og/heypsych.png?v=20261216"],
    title: "Mental Health Conditions A-Z",
    description:
      "Comprehensive, evidence-based information on mental health conditions including symptoms, diagnosis, treatment, and support.",
    url: `${SITE_CONFIG.url}/conditions`,
    type: "website",
    siteName: SITE_CONFIG.name,
  },
  twitter: {
    images: ["/images/og/heypsych.png?v=20261216"],
    card: "summary_large_image",
    title: "Mental Health Conditions A-Z",
    description:
      "Evidence-based information on mental health conditions: symptoms, diagnosis, treatment, and support.",
  },
};

export default async function ConditionsPage() {
  const [conditions, screeners] = await Promise.all([getConditionsServer(), getResourcesByCategoryServer("assessments-screeners")]);

  // getConditionsServer() swallows data errors and returns []. Never let that
  // become a cached, empty hub: throwing keeps the last good page (ISR) or
  // fails the build, instead of publishing "0 conditions" to every visitor.
  if (conditions.length === 0) {
    throw new Error("Conditions hub: no conditions loaded; refusing to render an empty page.");
  }

  const listed = conditions.filter((c) => c.slug && c.name);
  const counts = new Map<string, number>();
  for (const c of listed) {
    const category = (c.metadata as Record<string, unknown> | null)?.category;
    if (typeof category === "string") counts.set(category, (counts.get(category) ?? 0) + 1);
  }
  const topics: CountedTopic[] = CONDITION_TOPICS.map((t) => ({ ...t, count: counts.get(t.category) ?? 0 })).filter((t) => t.count > 0);
  const featured = FEATURED_TOPICS.map((slug) => topics.find((t) => t.category === slug)).filter((t): t is CountedTopic => !!t);
  const others = topics.filter((t) => !FEATURED_TOPICS.includes(t.category));
  const screenerNames = screeners.map((s) => s.name).filter(Boolean);

  const routes = [
    { href: "/symptoms", title: "Start from what you’re noticing", line: "Describe it in your own words, from sleep and worry to focus and mood." },
    {
      href: "/resources/assessments-screeners",
      title: "Assessments and screeners",
      line: `${screeners.length} validated questionnaires${screenerNames.length > 0 && screenerNames.length <= 5 ? ` (${screenerNames.join(", ")})` : ""} to bring to an appointment.`,
    },
    { href: "/learn", title: "Guides", line: "Short, plain-language guides, from how therapy works to what new research shows." },
  ];

  return (
    <div className="bg-canvas">
      {/* Raised above what follows so the search suggestions open over the page. */}
      <section className="relative z-20 mx-auto max-w-[1320px] px-5 pb-10 pt-8 sm:px-8 sm:pb-14 sm:pt-12">
        <h1 className="hp-title">Understand</h1>
        <p className="hp-lede mt-4 max-w-[44rem]">
          Plain-language guides to {listed.length} mental health conditions: what they can look like, how they are assessed and treated, and where to find care.
        </p>
        <div className="mt-7 max-w-[46rem]">
          <SearchBox variant="hero" placeholder="Try “can’t sleep”" label="Search conditions and symptoms" />
        </div>
      </section>

      <section aria-labelledby="topics-title" className="mx-auto max-w-[1320px] px-5 sm:px-8">
        <h2 id="topics-title" className="hp-heading mb-5 sm:mb-6">
          Conditions by topic
        </h2>
        <TopicMosaic featured={featured} others={others} />
      </section>

      <nav aria-label="Other ways in" className="mx-auto mt-16 max-w-[1320px] px-5 sm:mt-20 sm:px-8">
        <ul className="grid border-t border-separator md:grid-cols-3 md:gap-x-10">
          {routes.map((r) => (
            <li key={r.href} className="border-b border-separator md:border-b-0">
              <Link href={r.href} className="group flex items-start justify-between gap-4 py-5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent md:py-6">
                <span>
                  <span className="hp-subheading block group-hover:text-evergreen-800">{r.title}</span>
                  <span className="mt-1 block text-[15px] leading-relaxed text-label-secondary">{r.line}</span>
                </span>
                <ArrowRight aria-hidden className="mt-1 h-4 w-4 shrink-0 text-evergreen-700 transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none" />
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      <section aria-labelledby="az-title" className="mx-auto mt-16 max-w-[1320px] px-5 pb-16 sm:mt-24 sm:px-8 sm:pb-24">
        <h2 id="az-title" className="hp-heading">
          All conditions, A–Z
        </h2>
        <div className="mt-6">
          <AZIndex items={listed.map((c) => ({ href: `/conditions/${c.slug}`, title: c.name }))} label="All conditions" />
        </div>
        <p className="mt-10 border-t border-separator pt-6 text-[14px] text-label-tertiary">Educational information, not a diagnosis.</p>
      </section>
    </div>
  );
}
