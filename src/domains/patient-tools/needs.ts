/**
 * What people come to Apps and online care looking for, in their words:
 * what's going on (sleep, anxiety, low mood…) and the kind of help or way of
 * paying they already have in mind (online therapy, takes insurance…). Each
 * has its own page at an existing URL; the hub leads with this list. Every
 * entry selects options from record fields only (see finder and shelves).
 */

import { NEEDS, type FinderApp, type NeedId } from "./finder/model";
import { INTENTS, matchesIntent, type IntentId } from "./shelves/model";

export interface CareNeed {
  id: NeedId | IntentId;
  /** Plain label, as a person would say it. */
  label: string;
  /** One line on what is there. */
  line: string;
  href: string;
  /** "need" pages split their options by kind of help; "kind" pages are one kind already. */
  shape: "need" | "kind";
  matches: (app: FinderApp) => boolean;
}

const need = (id: NeedId, label: string): CareNeed => {
  const n = NEEDS.find((x) => x.id === id)!;
  return { id, label, line: n.line, href: n.href, shape: "need", matches: (a) => a.needs.includes(id) };
};

const intent = (id: IntentId, label: string, line: string, shape: CareNeed["shape"]): CareNeed => {
  const i = INTENTS.find((x) => x.id === id)!;
  return { id, label, line, href: i.href, shape, matches: (a) => matchesIntent(a, i) };
};

/** In the order the hub lists them: what's going on, then the help you have in mind. */
export const CARE_NEEDS: CareNeed[] = [
  need("sleep", "Sleep"),
  need("anxiety-stress", "Anxiety and stress"),
  need("mood-depression", "Low mood and depression"),
  need("focus-adhd", "Focus and ADHD"),
  need("substance-use", "Alcohol and drugs"),
  need("trauma-ptsd", "Trauma"),
  need("serious-mental-illness", "Psychosis and bipolar"),
  intent("online-therapy", "Online therapy", "Licensed therapists by video, phone or messaging.", "kind"),
  intent("online-psychiatry", "Online psychiatry", "Psychiatrists and nurse practitioners who can evaluate you and prescribe online.", "kind"),
  intent("peer-support", "Peer support and coaching", "Chats or calls with a trained peer or coach, one-to-one or in groups. Not therapy.", "kind"),
  intent("self-guided", "Self-guided apps", "Apps you can start today, without an appointment.", "kind"),
  intent("takes-insurance", "Takes insurance", "Online therapy and psychiatry that bill health insurance.", "need"),
  intent("free-apps", "Free or free to start", "Apps and services you can use for free, or start for free.", "need"),
];

export function careNeed(id: string): CareNeed | null {
  return CARE_NEEDS.find((n) => n.id === id) ?? null;
}
