/**
 * The condition topics (families) as the Understand hub and the topic pages
 * present them: the short name people know, one line of what is inside, the
 * page, and the family identity (picture and palette, `subjects.ts`).
 *
 * The sixteen come from the category config; the smaller topics under
 * /conditions/other follow. Server-side (the category config carries icons).
 */

import { CONDITION_CATEGORIES } from "@/lib/config/condition-categories";
import { familySubject, type Subject } from "@/lib/illustrations/subjects";
import { CONDITION_TOPIC_SHORT } from "./topics";

export interface ConditionTopic {
  /** The records' `metadata.category` ("mood-depression", "other-conditions/elimination-disorders"). */
  category: string;
  short: string;
  /** The longer title the topic page and its metadata use. */
  title: string;
  /** What is inside, as the config words it: "Major depression, bipolar disorder, …". */
  line: string;
  href: string;
  subject: Subject;
}

const OTHER: Omit<ConditionTopic, "subject">[] = [
  {
    category: "other-conditions/elimination-disorders",
    short: "Elimination disorders",
    title: "Elimination Disorders",
    line: "Enuresis, encopresis, and elimination-related conditions affecting children and adults",
    href: "/conditions/other/elimination-disorders",
  },
];

export const CONDITION_TOPICS: ConditionTopic[] = [
  ...CONDITION_CATEGORIES.map((c) => ({
    category: c.slug,
    short: CONDITION_TOPIC_SHORT[c.slug] ?? c.displayTitle,
    title: c.displayTitle,
    line: c.subtitle,
    href: c.href,
    subject: familySubject(c.slug),
  })),
  ...OTHER.map((o) => ({ ...o, subject: familySubject(o.category.split("/")[0]) })),
];

/**
 * Topics whose flagship conditions have pictures of their own lead the hub,
 * larger. (`subjects.ts` FLAGSHIPS: ADHD, depression, bipolar disorder,
 * anxiety, OCD, PTSD, autism.)
 */
export const FEATURED_TOPICS = ["mood-depression", "anxiety-fear", "attention-learning", "trauma-stress", "obsessive-compulsive", "autism-development"];

export function topicFor(category: string): ConditionTopic | undefined {
  return CONDITION_TOPICS.find((t) => t.category === category);
}
