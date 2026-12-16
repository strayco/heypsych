// src/app/architect/page.tsx
// Practice Architect — a professional intention, the practice it implies, and
// what every change would do to it.
//
// One experience; the old builder routes redirect here (see next.config.ts).

import { Metadata } from "next";
import { siteConfig } from "@/lib/config/site";
import { PlanStudio } from "./_components/plan/PlanStudio";
import { getLiveConfig, getLiveTools, getPublicConsensus } from "@/lib/live/state";

const canonicalUrl = `${siteConfig.url}/architect`;

export const metadata: Metadata = {
  title: "Practice Architect™ | Build Your Mental Health Practice",
  description:
    "Plan a mental health practice before you commit: what it would earn, what it takes to open, the tools that run it, and what every change would do. Free, no account.",
  keywords: [
    "mental health EHR",
    "therapy practice software",
    "practice management",
    "EHR comparison",
    "mental health billing",
    "telehealth platform",
    "practice technology stack",
    "Practice Architect",
  ],
  alternates: {
    canonical: canonicalUrl,
  },
  openGraph: {
    images: ["/images/og/heypsych.png?v=20261216"],
    title: "Practice Architect™ | Build Your Mental Health Practice",
    description:
      "Plan your practice before you commit: what it would earn, what it takes to open, and what every change would do.",
    url: canonicalUrl,
    type: "website",
  },
};

/**
 * Server render passes the live catalog version (so the products API URL
 * changes when a price is published, and the CDN serves the new catalog) and
 * the live nonclinical config, plus approved Consensus Scores (public
 * projection only). All are tagged cached reads: this page is regenerated
 * only when one of them is published.
 */
export default async function ArchitectPage() {
  const [tools, config, consensus] = await Promise.all([getLiveTools(), getLiveConfig(), getPublicConsensus()]);
  return (
    <PlanStudio
      live={{
        catalogVersion: tools.version,
        draftFlag: config.flags["architect.draft-stack"],
        ledgerFlag: config.flags["architect.plan-ledger"],
        draftCta: config.experiments["architect-draft-cta"],
        draftTitle: config.copy["architect.draft.title"],
        draftBody: config.copy["architect.draft.body"],
        consensus,
      }}
    />
  );
}
