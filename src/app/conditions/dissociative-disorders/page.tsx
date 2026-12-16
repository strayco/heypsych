import { Metadata } from "next";
import { getConditionsByCategoryServer } from "@/lib/data/server-queries";
import { ConditionsCategoryClient } from "@/components/pages/conditions-category-client";
import { SITE_CONFIG } from "@/lib/seo/config";
import { getCategoryBySlug } from "@/lib/config/condition-categories";

/**
 * Server Component - Pre-fetches data on server for instant page load
 * Includes complete SEO metadata for dissociative-disorders hub page
 */

const fullCategoryConfig = getCategoryBySlug("dissociative-disorders")!;
const { icon, ...categoryConfig } = fullCategoryConfig;

export const metadata: Metadata = {
  title: `${categoryConfig.displayTitle}`,
  description: categoryConfig.description,
  keywords: categoryConfig.keywords.join(", "),
  alternates: {
    canonical: `${SITE_CONFIG.url}/conditions/dissociative-disorders`,
  },
  openGraph: {
    images: ["/images/og/heypsych.png?v=20261216"],
    title: `${categoryConfig.displayTitle}`,
    description: categoryConfig.description,
    url: `${SITE_CONFIG.url}/conditions/dissociative-disorders`,
    type: "website",
    siteName: SITE_CONFIG.name,
  },
  twitter: {
    images: ["/images/og/heypsych.png?v=20261216"],
    card: "summary_large_image",
    title: `${categoryConfig.displayTitle}`,
    description: categoryConfig.description,
  },
};

export default async function DissociativeDisordersPage() {
  const conditions = await getConditionsByCategoryServer("dissociative-disorders");
  return <ConditionsCategoryClient conditions={conditions} category={categoryConfig} />;
}
