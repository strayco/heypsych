/**
 * A smaller condition topic outside the main sixteen (e.g.
 * /conditions/other/elimination-disorders), in the same pattern as the main
 * topic pages: where you are, the topic, and each condition with its
 * definition and the facts its record states (how common, DSM-5 code).
 *
 * Server component (despite the legacy file name).
 */

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import type { Entity } from "@/lib/types/database";
import { DirectoryIntro } from "@/components/directory/DirectoryIntro";
import { countOf } from "@/components/directory/topics";

interface SubcategoryConfig {
  title: string;
  description: string;
  icon: string;
  iconColor: string;
  bgColor: string;
  gradient: string;
  features?: Array<{
    icon: string;
    title: string;
    description: string;
  }>;
}

interface OtherSubcategoryClientProps {
  conditions: Entity[];
  config: SubcategoryConfig;
}

export function OtherSubcategoryClient({ conditions, config }: OtherSubcategoryClientProps) {
  return (
    <div className="bg-canvas">
      <DirectoryIntro
        title={config.title}
        tone="sage"
        seed={config.title}
        trail={[
          { label: "Understand", href: "/conditions" },
          { label: "Conditions", href: "/conditions" },
        ]}
        description={config.description}
        footnote={`${countOf(conditions.length, "conditions")}. Educational information, not a diagnosis.`}
        compact
      />

      <div className="mx-auto max-w-[1320px] px-5 pb-20 sm:px-8">
        {config.features && config.features.length > 0 && (
          <ul className="mb-10 grid gap-3 sm:grid-cols-3">
            {config.features.map((feature) => (
              <li key={feature.title} className="rounded-[22px] bg-botanical-50 p-5 ring-1 ring-botanical-100">
                <p className="text-[16px] font-semibold text-label-primary">{feature.title}</p>
                <p className="mt-1 text-[14.5px] leading-snug text-label-secondary">{feature.description}</p>
              </li>
            ))}
          </ul>
        )}

        {conditions.length === 0 ? (
          <p className="py-6 text-[16px] text-label-secondary">No conditions found in this category yet.</p>
        ) : (
          <ul className="grid gap-x-10 sm:grid-cols-2">
            {conditions.map((condition) => {
              const description = typeof condition.data?.description === "string" ? condition.data.description : null;
              const prevalence = condition.data?.prevalence ? String(condition.data.prevalence).split(".")[0] : null;
              const dsm = condition.metadata?.dsm5_code ? String(condition.metadata.dsm5_code) : null;
              const facts = [prevalence ? `Prevalence: ${prevalence}` : null, dsm ? `DSM-5: ${dsm}` : null].filter(Boolean);
              return (
                <li key={condition.id} className="border-t border-separator">
                  <Link href={`/conditions/${condition.slug}`} className="group flex items-start gap-4 py-5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent">
                    <span className="min-w-0 flex-1">
                      <span className="hp-heading block text-[22px] group-hover:text-evergreen-800 sm:text-[24px]">{condition.name}</span>
                      {description && <span className="mt-1.5 block text-[15px] leading-relaxed text-label-secondary line-clamp-3">{description}</span>}
                      {facts.length > 0 && <span className="mt-2 block text-[13.5px] text-label-tertiary">{facts.join(" · ")}</span>}
                    </span>
                    <ArrowRight aria-hidden className="mt-2 h-4 w-4 shrink-0 text-label-quaternary transition-transform group-hover:translate-x-0.5 group-hover:text-evergreen-700" />
                  </Link>
                </li>
              );
            })}
          </ul>
        )}

        <Link href="/conditions" className="mt-8 inline-flex min-h-10 items-center gap-1.5 text-[15px] font-semibold text-evergreen-700 underline decoration-evergreen-200 underline-offset-4 hover:decoration-evergreen-700">
          All conditions, A–Z <ArrowRight aria-hidden className="h-4 w-4" />
        </Link>
      </div>
    </div>
  );
}
