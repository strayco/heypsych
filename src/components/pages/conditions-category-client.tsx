/**
 * Condition topic page (e.g. /conditions/anxiety-fear).
 *
 * Server component (despite the legacy file name). The topic in its own
 * tone, the same one its condition pages carry; every condition in it with
 * its one-line definition; and, alongside, the other topics and two ways in
 * for anyone who doesn't know which condition they are looking for.
 * Only small items reach the browser.
 */

import Link from "next/link";
import { ArrowRight, ClipboardCheck, Sparkles } from "lucide-react";
import type { Entity } from "@/lib/types/database";
import { CONDITION_CATEGORIES, type CategoryConfig } from "@/lib/config/condition-categories";
import { DirectoryIntro } from "@/components/directory/DirectoryIntro";
import { CONDITION_TOPIC_SHORT, conditionTopicTone, countOf } from "@/components/directory/topics";
import { TONE_STYLE } from "@/components/directory/tone";
import { HubBrowser } from "@/components/hubs/HubBrowser";
import { conditionOneLiner, firstSentence, type HubItem } from "@/domains/hubs/model";

// Client-safe category config (without React component icon)
type SerializableCategoryConfig = Omit<CategoryConfig, "icon">;

interface ConditionsCategoryClientProps {
  conditions: Entity[];
  category: SerializableCategoryConfig;
}

/**
 * The same definition the hub uses (conditionOneLiner), allowed a longer
 * sentence: a topic page has room to show it whole instead of cutting it.
 */
function definitionOf(data: unknown): string | null {
  const short = conditionOneLiner(data);
  if (!short || !short.endsWith("…") || !data || typeof data !== "object") return short;
  const d = data as Record<string, unknown>;
  const aeo = d.aeo as Record<string, unknown> | undefined;
  const description = d.description as Record<string, unknown> | string | undefined;
  const candidates: unknown[] = [
    d.shortDefinition,
    d.short_definition,
    aeo?.what_is,
    typeof description === "string" ? description : description?.overview,
    typeof description === "object" ? description?.summary : undefined,
    d.summary,
    d.overview,
  ];
  for (const c of candidates) {
    const s = typeof c === "string" ? firstSentence(c, 260) : null;
    if (s && s.length > 15) return s;
  }
  return short;
}

export function ConditionsCategoryClient({ conditions, category }: ConditionsCategoryClientProps) {
  const items: HubItem[] = (conditions ?? [])
    .filter((c) => c.slug && c.name)
    .map((c) => ({
      href: `/conditions/${c.slug}`,
      title: c.name,
      subtitle: definitionOf(c.data) ?? `About ${c.name}: what it can feel like, how it's diagnosed, and how it's treated.`,
      groups: [category.slug],
      facets: [],
      keywords: [],
    }))
    .sort((a, b) => a.title.localeCompare(b.title));

  const tone = conditionTopicTone(category.slug);
  const short = CONDITION_TOPIC_SHORT[category.slug] ?? category.displayTitle;
  const siblings = CONDITION_CATEGORIES.filter((c) => c.slug !== category.slug);

  return (
    <div className="bg-canvas">
      <DirectoryIntro
        title={category.displayTitle}
        tone={tone}
        seed={category.slug}
        trail={[
          { label: "Understand", href: "/conditions" },
          { label: "Conditions", href: "/conditions" },
        ]}
        current={short}
        description={category.subtitle}
        footnote="Educational information, not a diagnosis."
        compact
      />

      <div className="mx-auto grid max-w-[1320px] gap-12 px-5 pb-20 sm:px-8 lg:grid-cols-[minmax(0,1fr)_300px] lg:gap-16">
        <div className="min-w-0">
          {items.length > 0 ? (
            <HubBrowser
              items={items}
              layout="list"
              embedded
              listTitle={countOf(items.length, "conditions")}
              searchLabel={`Search ${category.displayTitle}`}
              searchPlaceholder={`Search ${short.toLowerCase()}`}
              showSearch={items.length > 8}
              noun="conditions"
            />
          ) : (
            <p className="py-6 text-[16px] text-label-secondary">We don&apos;t have conditions in this topic yet.</p>
          )}
        </div>

        <aside aria-label="More ways in" className="lg:pt-1">
          <div className="lg:sticky lg:top-24">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
              <Link
                href="/symptoms"
                className={`group flex items-start gap-3.5 rounded-[22px] p-5 ${TONE_STYLE[tone].ground} ring-1 ring-black/[0.04] transition-colors ${TONE_STYLE[tone].groundHover}`}
              >
                <Sparkles aria-hidden className={`mt-0.5 h-5 w-5 shrink-0 ${TONE_STYLE[tone].ink}`} />
                <span>
                  <span className="block text-[16px] font-semibold text-label-primary">Not sure which one?</span>
                  <span className="mt-0.5 block text-[14px] leading-snug text-label-secondary">Start from what you&apos;re noticing, in your own words.</span>
                </span>
              </Link>
              <Link href="/resources/assessments-screeners" className="group flex items-start gap-3.5 rounded-[22px] bg-surface p-5 ring-1 ring-separator transition-shadow hover:shadow-elevated">
                <ClipboardCheck aria-hidden className="mt-0.5 h-5 w-5 shrink-0 text-evergreen-700" />
                <span>
                  <span className="block text-[16px] font-semibold text-label-primary">Take a screener</span>
                  <span className="mt-0.5 block text-[14px] leading-snug text-label-secondary">Short, validated questionnaires to bring to an appointment.</span>
                </span>
              </Link>
            </div>

            <nav aria-labelledby="other-topics" className="mt-10">
              <h2 id="other-topics" data-heading="sans" className="text-[14px] font-semibold uppercase tracking-[0.08em] text-label-tertiary">
                Other topics
              </h2>
              <ul className="mt-3 grid grid-cols-2 gap-x-4 sm:grid-cols-3 lg:grid-cols-1">
                {siblings.map((s) => (
                  <li key={s.slug}>
                    <Link href={s.href} className="group flex min-h-10 items-center gap-2.5 py-1 text-[15px] text-label-primary">
                      <span aria-hidden className={`h-2 w-2 shrink-0 rounded-full ${TONE_STYLE[conditionTopicTone(s.slug)].dot}`} />
                      <span className="decoration-evergreen-300 underline-offset-4 group-hover:text-evergreen-800 group-hover:underline">{CONDITION_TOPIC_SHORT[s.slug] ?? s.displayTitle}</span>
                    </Link>
                  </li>
                ))}
              </ul>
              <Link href="/conditions" className="mt-3 inline-flex min-h-10 items-center gap-1.5 text-[14.5px] font-medium text-evergreen-700 hover:text-evergreen-900">
                All conditions, A–Z <ArrowRight aria-hidden className="h-4 w-4" />
              </Link>
            </nav>
          </div>
        </aside>
      </div>
    </div>
  );
}
