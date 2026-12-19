import { Metadata } from "next";
import { getResourcesServer } from "@/lib/data/server-queries";
import { Breadcrumbs } from "@/components/directory/DirectoryIntro";
import { ResourceSearch } from "@/components/resources/ResourceSearch";
import { ResourcesAlphabeticalDirectory } from "@/components/resources/ResourcesAlphabeticalDirectory";
import { ResourceKinds } from "@/components/care/ResourceKinds";
import { UrgentLine } from "@/components/care/UrgentHelp";
import { loadUrgentLines } from "@/components/care/urgent";
import { SITE_CONFIG } from "@/lib/seo/config";

/**
 * Resources (/resources), the hub pattern (docs/active/PRODUCT.md §3): what
 * the resources are for in one line; the four kinds, each with the places
 * most people go first (screeners, support lines and groups, apps and online
 * care, guides); a search for anyone who knows the name; then every
 * resource A–Z, last, for completeness and crawling. Urgent help sits under
 * the routes. Server-rendered; the search and the A–Z pages are the only
 * interactive parts.
 */

interface PageProps {
  searchParams: Promise<{ page?: string }>;
}

export async function generateMetadata({ searchParams }: PageProps): Promise<Metadata> {
  const params = await searchParams;
  const page = parseInt(params.page || "1", 10);

  return {
    title: page > 1
      ? `Mental Health Resources (Page ${page}) | Assessments, Tools & Support`
      : "Mental Health Resources | Assessments, Tools & Support",
    description:
      "Access mental health resources including validated assessments, digital tools, support communities, and educational guides. Free evidence-based resources.",
    keywords:
      "mental health resources, mental health assessments, support groups, mental health apps, therapy resources, wellness guides",
    alternates: {
      canonical: page === 1
        ? `${SITE_CONFIG.url}/resources`
        : `${SITE_CONFIG.url}/resources?page=${page}`,
    },
    openGraph: {
      images: ["/images/og/heypsych.png?v=20261216"],
      title: page > 1
        ? `Mental Health Resources (Page ${page})`
        : "Mental Health Resources",
      description: "Free mental health assessments, tools, support communities, and educational resources.",
      url: page === 1
        ? `${SITE_CONFIG.url}/resources`
        : `${SITE_CONFIG.url}/resources?page=${page}`,
      type: "website",
      siteName: SITE_CONFIG.name,
    },
  };
}

export default async function ResourcesPage({ searchParams }: PageProps) {
  const params = await searchParams;
  const page = parseInt(params.page || "1", 10);
  const [resources, urgent] = await Promise.all([getResourcesServer(), loadUrgentLines()]);

  return (
    <div className="bg-canvas">
      <div className="mx-auto max-w-[1320px] px-5 pb-20 pt-6 sm:px-8 sm:pt-8">
        <Breadcrumbs trail={[{ label: "Understand", href: "/conditions" }]} current="Resources" />
        <h1 className="hp-title mt-5 sm:mt-6">Resources</h1>
        <p className="hp-lede mt-4 max-w-[44rem]">Screeners to bring to an appointment, support lines and groups, apps and online care for the days in between, and guides to keep learning.</p>

        <div className="mt-9 sm:mt-11">
          <ResourceKinds />
        </div>

        <div className="mt-8">
          <UrgentLine lines={urgent} lead="" />
        </div>

        <section aria-labelledby="find-title" className="mt-14 grid gap-4 lg:grid-cols-[minmax(0,0.34fr)_minmax(0,1fr)] lg:gap-12">
          <h2 id="find-title" className="hp-heading">
            Looking for one by name?
          </h2>
          <div className="max-w-[46rem]">
            <ResourceSearch resources={resources} />
          </div>
        </section>

        <ResourcesAlphabeticalDirectory resources={resources} page={page} />
      </div>
    </div>
  );
}
