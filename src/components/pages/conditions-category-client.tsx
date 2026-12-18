/**
 * Condition topic page (e.g. /conditions/anxiety-fear).
 *
 * Server component (despite the legacy file name). The topic in its own
 * identity, the same one its condition pages carry; every condition in it
 * with its whole one-sentence definition; ways in for anyone unsure which
 * condition they are looking for, and the other topics. See ConditionFamily.
 */

import type { Entity } from "@/lib/types/database";
import type { CategoryConfig } from "@/lib/config/condition-categories";
import { ConditionFamily } from "@/components/directory/ConditionFamily";
import { CONDITION_TOPICS, topicFor } from "@/components/directory/condition-topics";
import { conditionOneLiner, firstSentence } from "@/domains/hubs/model";
import { screenerRecord } from "@/domains/visual/condition-reference";
import { getResourcesByCategoryServer } from "@/lib/data/server-queries";
import { familySubject } from "@/lib/illustrations/subjects";

// Client-safe category config (without React component icon)
type SerializableCategoryConfig = Omit<CategoryConfig, "icon">;

interface ConditionsCategoryClientProps {
  conditions: Entity[];
  category: SerializableCategoryConfig;
}

/**
 * A condition's plain-language definition (the one its own page opens with),
 * whole: a short one as written, otherwise its first whole sentence. Never
 * cut short with an ellipsis.
 */
export function definitionOf(data: unknown): string | null {
  if (!data || typeof data !== "object") return null;
  const d = data as Record<string, unknown>;
  const aeo = d.aeo as Record<string, unknown> | undefined;
  const plainDefinition = typeof aeo?.what_is === "string" ? aeo.what_is.trim() : "";
  if (plainDefinition && plainDefinition.length <= 320) return plainDefinition;
  const description = d.description as Record<string, unknown> | string | undefined;
  const candidates: unknown[] = [
    plainDefinition,
    conditionOneLiner(data),
    typeof description === "string" ? description : description?.overview,
    typeof description === "object" ? description?.summary : undefined,
  ];
  for (const c of candidates) {
    const s = typeof c === "string" ? firstSentence(c, 400) : null;
    if (s && s.length > 15 && !s.endsWith("…")) return s;
  }
  return null;
}

/**
 * Primary conditions first, then the variants named for a cause ("due to
 * another medical condition", "substance/medication-induced"), each A–Z.
 */
const VARIANT = /due to another medical condition|medication-induced/i;
export function byKind(a: { title: string }, b: { title: string }): number {
  return Number(VARIANT.test(a.title)) - Number(VARIANT.test(b.title)) || a.title.localeCompare(b.title);
}

/** A screener whose record names this topic, or one of the conditions in it. */
export async function screenerForTopic(topic: string, slugs: string[]): Promise<{ name: string; href: string } | null> {
  const records = (await getResourcesByCategoryServer("assessments-screeners")).map(screenerRecord);
  const found = records.find((r) => r.conditions.includes(topic)) ?? records.find((r) => r.conditions.some((c) => slugs.includes(c)));
  return found ? { name: found.name, href: `/resources/${found.slug}` } : null;
}

export async function ConditionsCategoryClient({ conditions, category }: ConditionsCategoryClientProps) {
  const topic = topicFor(category.slug) ?? {
    category: category.slug,
    short: category.displayTitle,
    title: category.displayTitle,
    line: category.subtitle,
    href: category.href,
    subject: familySubject(category.slug),
  };
  const list = (conditions ?? [])
    .filter((c) => c.slug && c.name)
    .map((c) => ({ href: `/conditions/${c.slug}`, title: c.name, definition: definitionOf(c.data) }))
    .sort(byKind);
  const screener = await screenerForTopic(category.slug, (conditions ?? []).map((c) => c.slug));
  return <ConditionFamily topic={topic} conditions={list} siblings={CONDITION_TOPICS.filter((t) => t.category !== category.slug)} screener={screener} />;
}
