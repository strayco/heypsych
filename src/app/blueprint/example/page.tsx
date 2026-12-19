// /blueprint/example: a complete Blueprint, composed for a fictional practice
// by the same composer, engines and live catalog as every Blueprint, on its
// own page so the explanation at /blueprint stays short. It prints like any
// Blueprint (the Practice bar and these actions stay off the paper).

import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { siteConfig } from "@/lib/config/site";
import { BlueprintReport } from "@/components/blueprint/BlueprintReport";
import { PrintButton } from "@/components/blueprint/PrintButton";
import { getSampleBlueprint } from "../_lib/sample";

const canonical = `${siteConfig.url}/blueprint/example`;
const title = "A complete example Blueprint";
const description =
  "A complete Practice Blueprint for a fictional group practice: what it comes to, the tools that run it and what they cost, the first 24 months of cash, what to ask each vendor and the steps in order. Real catalog prices, illustrative assumptions.";

export const metadata: Metadata = {
  title: `${title} | Practice Architect`,
  description,
  alternates: { canonical },
  openGraph: { images: ["/images/og/heypsych.png?v=20261216"], title, description, url: canonical, type: "article" },
};

// Built from the live catalog; regenerate daily or when a price is published.
export const revalidate = 86400;

export default async function BlueprintExamplePage() {
  const sample = await getSampleBlueprint();
  return (
    <div className="bg-canvas" data-decision-print>
      <div className="mx-auto flex max-w-[1000px] flex-wrap items-center justify-between gap-3 px-5 pt-6 sm:px-8 print:hidden">
        <Link href="/blueprint" className="inline-flex min-h-[44px] items-center gap-2 rounded-full px-2 text-[14.5px] font-medium text-label-secondary hover:text-label-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent">
          <ArrowLeft aria-hidden className="h-4 w-4" /> The Blueprint
        </Link>
        <span className="flex flex-wrap items-center gap-2">
          <PrintButton label="Print or save as PDF" />
          <Link
            href="/architect"
            className="inline-flex min-h-10 items-center gap-2 rounded-full bg-evergreen-800 px-4 text-[14px] font-semibold text-white hover:bg-evergreen-900 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-evergreen-500/50"
          >
            Design your practice <ArrowRight aria-hidden className="h-4 w-4" />
          </Link>
        </span>
      </div>
      <BlueprintReport doc={sample} kicker="Practice Architect · An example Blueprint" />
    </div>
  );
}
