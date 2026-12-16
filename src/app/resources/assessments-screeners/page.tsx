import { Metadata } from "next";
import { getConditionsServer, getResourcesByCategoryServer } from "@/lib/data/server-queries";
import { CONDITION_CATEGORIES } from "@/lib/config/condition-categories";
import { AssessmentsClient } from "@/components/pages/assessments-client";
import { SITE_CONFIG } from "@/lib/seo/config";

export const metadata: Metadata = {
  title: "Mental Health Assessments & Screeners | Free Clinical Tools",
  description:
    "Evidence-based mental health screening tools and assessments. Free validated questionnaires for depression, anxiety, ADHD, and more.",
  keywords:
    "mental health assessment, depression screener, anxiety test, ADHD assessment, PHQ-9, GAD-7, mental health quiz",
  alternates: {
    canonical: `${SITE_CONFIG.url}/resources/assessments-screeners`,
  },
  openGraph: {
    images: ["/images/og/heypsych.png?v=20261216"],
    title: "Mental Health Assessments & Screeners",
    description: "Free evidence-based mental health screening tools and validated assessments.",
    url: `${SITE_CONFIG.url}/resources/assessments-screeners`,
    type: "website",
    siteName: SITE_CONFIG.name,
  },
};

export default async function AssessmentsPage() {
  const [assessments, conditions] = await Promise.all([getResourcesByCategoryServer("assessments-screeners"), getConditionsServer()]);

  // What each screener is for, by name and page: a condition, or a whole
  // topic (the records name either), with the topic for its colour.
  const wanted = new Set(assessments.flatMap((a) => (Array.isArray(a?.data?.conditions) ? (a.data.conditions as unknown[]) : [])).filter((v): v is string => typeof v === "string"));
  const screensFor: Record<string, { name: string; href: string; topic: string | null }> = {};
  for (const slug of wanted) {
    const condition = conditions.find((c) => c.slug === slug);
    const topic = CONDITION_CATEGORIES.find((c) => c.slug === slug);
    if (condition) {
      const category = (condition.metadata as Record<string, unknown> | null)?.category;
      screensFor[slug] = { name: condition.name, href: `/conditions/${slug}`, topic: typeof category === "string" ? category : null };
    } else if (topic) {
      screensFor[slug] = { name: topic.displayTitle, href: topic.href, topic: topic.slug };
    }
  }

  return <AssessmentsClient assessments={assessments} screensFor={screensFor} />;
}
