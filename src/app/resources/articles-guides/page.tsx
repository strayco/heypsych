import { Metadata } from "next";
import { getResourcesByCategoryServer } from "@/lib/data/server-queries";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { ArticlesBlogsHub } from "@/components/blocks/articles-blogs-hub";
import { DirectoryIntro } from "@/components/directory/DirectoryIntro";
import { Illustration } from "@/components/illustrations/Illustration";
import { SITE_CONFIG } from "@/lib/seo/config";

export const metadata: Metadata = {
  title: "Articles & Guides | Mental Health Resources",
  description:
    "Comprehensive collection of mental health articles and guides covering treatments, conditions, and wellness strategies.",
  keywords:
    "mental health articles, psychology guides, therapy guides, mental wellness, self-help guides",
  alternates: {
    canonical: `${SITE_CONFIG.url}/resources/articles-guides`,
  },
  openGraph: {
    images: ["/images/og/heypsych.png?v=20261216"],
    title: "Articles & Guides",
    description: "Comprehensive mental health articles and practical guides.",
    url: `${SITE_CONFIG.url}/resources/articles-guides`,
    type: "website",
    siteName: SITE_CONFIG.name,
  },
};

export default async function ArticlesGuidesPage() {
  const resources = await getResourcesByCategoryServer("articles-guides");

  // The old Knowledge Hub articles were folded into Learn. With no records
  // here, say where they are instead of showing empty pillars of "0 articles".
  if (resources.length === 0) {
    return (
      <div className="bg-canvas">
        <DirectoryIntro
          title="Articles & guides"
          tone="ochre"
          seed="articles-guides"
          trail={[
            { label: "Understand", href: "/conditions" },
            { label: "Resources", href: "/resources" },
          ]}
          description="Plain-language articles and practical guides on treatments, conditions and wellbeing."
          compact
        />
        <div className="mx-auto max-w-[1320px] px-5 pb-20 sm:px-8">
          <Link
            href="/learn"
            className="group relative isolate flex min-h-[220px] flex-col justify-between overflow-hidden rounded-[30px] bg-caution-50 p-6 ring-1 ring-black/[0.04] transition-shadow hover:shadow-elevated sm:p-9 lg:max-w-[52rem]"
          >
            <Illustration id="learn" className="absolute bottom-0 right-0 -z-10 hidden h-[86%] w-auto max-w-none opacity-90 [mask-image:linear-gradient(to_left,black_50%,transparent)] sm:block" sizes="320px" />
            <span className="block sm:max-w-[58%]">
              <span className="hp-title block text-[30px] sm:text-[38px]">Our articles and guides are in Learn</span>
              <span className="mt-3 block text-[16px] leading-relaxed text-label-secondary">Short guides to mental health, from how therapy works to what new research shows.</span>
            </span>
            <span className="mt-6 inline-flex items-center gap-2 text-[15px] font-semibold text-evergreen-800">
              Go to Learn <ArrowRight aria-hidden className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
            </span>
          </Link>
        </div>
      </div>
    );
  }

  return <ArticlesBlogsHub resources={resources} />;
}
