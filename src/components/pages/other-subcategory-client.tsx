/**
 * A smaller condition topic outside the main sixteen (today
 * /conditions/other/elimination-disorders), in the same pattern as the main
 * topic pages: where you are, the topic in its identity, and each condition
 * with its whole definition. See ConditionFamily.
 *
 * Server component (despite the legacy file name).
 */

import type { Entity } from "@/lib/types/database";
import { ConditionFamily } from "@/components/directory/ConditionFamily";
import { CONDITION_TOPICS, type ConditionTopic } from "@/components/directory/condition-topics";
import { familySubject } from "@/lib/illustrations/subjects";
import { byKind, definitionOf, screenerForTopic } from "./conditions-category-client";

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

export async function OtherSubcategoryClient({ conditions, config }: OtherSubcategoryClientProps) {
  // The records name their topic ("other-conditions/elimination-disorders"); the topic list knows its page and identity.
  const category = (conditions[0]?.metadata as Record<string, unknown> | undefined)?.category;
  const known = typeof category === "string" ? CONDITION_TOPICS.find((t) => t.category === category) : undefined;
  const topic: ConditionTopic = known ?? {
    category: typeof category === "string" ? category : config.title,
    short: config.title,
    title: config.title,
    line: config.description,
    href: "/conditions",
    subject: familySubject("other-conditions"),
  };
  const list = conditions
    .filter((c) => c.slug && c.name)
    .map((c) => ({ href: `/conditions/${c.slug}`, title: c.name, definition: definitionOf(c.data) }))
    .sort(byKind);
  const screener = await screenerForTopic(topic.category, conditions.map((c) => c.slug));
  return <ConditionFamily topic={topic} conditions={list} siblings={CONDITION_TOPICS.filter((t) => t.category !== topic.category)} screener={screener} />;
}
