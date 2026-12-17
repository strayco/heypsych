"use client";

/**
 * Resources overview (/resources): one search across every resource, a few
 * direct links, the four areas as places to go (each in its own colour),
 * and the whole directory A–Z below (rendered by the page).
 */

import React from "react";
import Link from "next/link";
import { ArrowRight, Mail } from "lucide-react";
import { DirectoryIntro } from "@/components/directory/DirectoryIntro";
import { TopicTile } from "@/components/directory/TopicTile";
import type { WaveTone } from "@/components/illustrations/Waves";
import { ResourceSearch } from "@/components/resources/ResourceSearch";
import { PopularResourceChips } from "@/components/resources/PopularResourceChips";
import type { Entity } from "@/lib/types/database";

const resourceCategories: { title: string; description: string; href: string; tone: WaveTone }[] = [
  {
    title: "Learn",
    description: "Evidence-based articles on treatments, therapy, medications, and emerging research like GLP-1s and psychedelics.",
    href: "/learn",
    tone: "ochre",
  },
  {
    title: "Assessments & screeners",
    description: "PHQ‑9, GAD‑7, PCL‑5, ASRS and more with scoring guides and PDFs.",
    href: "/resources/assessments-screeners",
    tone: "sky",
  },
  {
    title: "Support & community",
    description: "NAMI, DBSA, crisis helplines, caregiver & youth support, identity‑based communities.",
    href: "/resources/support-community",
    tone: "terracotta",
  },
  {
    title: "Digital tools",
    description: "Apps & web tools for mood, sleep, mindfulness — includes sponsored.",
    href: "/tools",
    tone: "mist",
  },
];

interface ResourcesOverviewClientProps {
  resources: Entity[];
}

export function ResourcesOverviewClient({ resources }: ResourcesOverviewClientProps) {
  return (
    <div className="bg-canvas">
      <DirectoryIntro
        title="Resources"
        tone="ochre"
        seed="resources"
        trail={[{ label: "Understand", href: "/conditions" }]}
        description="Assessments and screeners, support communities, crisis lines, digital tools, and articles, gathered in one place."
        compact
      >
        <ResourceSearch resources={resources} />
        <div className="mt-5">
          <PopularResourceChips />
        </div>
      </DirectoryIntro>

      <section aria-labelledby="resource-areas" className="mx-auto max-w-[1320px] px-5 sm:px-8">
        <h2 id="resource-areas" className="sr-only">
          Kinds of resource
        </h2>
        <ul className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4">
          {resourceCategories.map((cat) => (
            <li key={cat.href}>
              <TopicTile title={cat.title} href={cat.href} tone={cat.tone} description={cat.description} seed={cat.href} className="h-full" />
            </li>
          ))}
        </ul>

        <div className="mt-6 flex flex-col gap-3 rounded-[24px] bg-ivory px-5 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-7">
          <div>
            <p className="text-[16px] font-semibold text-label-primary">Looking for something specific?</p>
            <p className="mt-0.5 text-[14.5px] text-label-secondary">Tell us what resource would help most and we&apos;ll prioritize it.</p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <a
              href="mailto:hello@heypsych.com?subject=Resource%20request"
              className="inline-flex min-h-11 items-center gap-2 rounded-full bg-surface px-5 text-[15px] font-semibold text-label-primary ring-1 ring-separator-opaque hover:ring-evergreen-300"
            >
              <Mail aria-hidden className="h-4 w-4" /> Request a resource
            </a>
            <Link href="/resources/assessments-screeners" className="inline-flex min-h-11 items-center gap-2 rounded-full bg-evergreen-800 px-5 text-[15px] font-semibold text-white hover:bg-evergreen-900">
              Browse assessments <ArrowRight aria-hidden className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
