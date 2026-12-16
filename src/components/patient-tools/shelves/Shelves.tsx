/**
 * Building blocks for the patient side of Apps & Tools: the compact app
 * card, the "what are you looking for" tiles (an icon and a colour each, so
 * they can be found at a glance), and an at-a-glance strip of honest numbers
 * for a set. Server components; the save heart is the only island.
 */

import Link from "next/link";
import { Armchair, BadgeDollarSign, HandHeart, Pill, ShieldCheck, Smartphone, type LucideIcon } from "lucide-react";
import { type Glance, type IntentDefinition, type IntentId } from "@/domains/patient-tools/shelves/model";
import { TONES, type CareTone } from "@/components/care/tones";
import { AppCard } from "./AppCard";

export { AppCard };

// ---------------------------------------------------------------------------
// What are you looking for

const INTENT_LOOK: Record<IntentId, { icon: LucideIcon; tone: CareTone }> = {
  "online-therapy": { icon: Armchair, tone: "mist" },
  "online-psychiatry": { icon: Pill, tone: "terracotta" },
  "self-guided": { icon: Smartphone, tone: "botanical" },
  "free-apps": { icon: BadgeDollarSign, tone: "ochre" },
  "takes-insurance": { icon: ShieldCheck, tone: "teal" },
  "peer-support": { icon: HandHeart, tone: "sky" },
};

export function intentLook(id: IntentId) {
  return INTENT_LOOK[id];
}

export function IntentTiles({
  intents,
  counts,
  current,
}: {
  intents: IntentDefinition[];
  counts: Record<string, number>;
  current?: IntentId;
}) {
  return (
    <ul className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3">
      {intents
        .filter((i) => i.id !== current && (counts[i.id] ?? 0) >= 2)
        .map((intent) => {
          const look = INTENT_LOOK[intent.id];
          const t = TONES[look.tone];
          const Icon = look.icon;
          return (
            <li key={intent.id}>
              <Link
                href={intent.href}
                className={`group flex h-full min-h-[132px] flex-col rounded-[22px] p-4 ring-1 ring-transparent transition-[box-shadow,transform] duration-200 hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent motion-reduce:transition-none motion-reduce:hover:translate-y-0 sm:p-5 ${t.ground} ${t.ring}`}
              >
                <span className={`flex h-10 w-10 items-center justify-center rounded-[13px] ${t.well} ${t.icon}`}>
                  <Icon aria-hidden className="h-5 w-5" />
                </span>
                <span className="mt-3 text-[16px] font-semibold leading-tight text-label-primary group-hover:text-evergreen-800 sm:text-[17px]">{intent.label}</span>
                <span className="mt-1 text-[13px] leading-snug text-label-secondary">
                  {intent.line} <span className="tabular-nums text-label-tertiary">· {counts[intent.id]}</span>
                </span>
              </Link>
            </li>
          );
        })}
    </ul>
  );
}

// ---------------------------------------------------------------------------
// At a glance

export function GlanceStrip({ glance, noun = "options" }: { glance: Glance; noun?: string }) {
  const items: { value: string; label: string }[] = [{ value: String(glance.total), label: noun }];
  if (glance.insurance) items.push({ value: String(glance.insurance), label: "take insurance" });
  if (glance.freeToStart) items.push({ value: String(glance.freeToStart), label: "free or free to start" });
  if (glance.withPeople && glance.onYourOwn) {
    items.push({ value: String(glance.withPeople), label: "with a real person" });
    items.push({ value: String(glance.onYourOwn), label: "you use on your own" });
  }
  if (glance.typicalMonthly) {
    items.push({ value: `$${glance.typicalMonthly}`, label: `typical listed price a month (${glance.priced} list one)` });
  }
  return (
    <dl className="grid h-full grid-cols-2 gap-px overflow-hidden rounded-[22px] bg-separator ring-1 ring-separator sm:grid-cols-3 lg:auto-cols-fr lg:grid-flow-col lg:grid-cols-none">
      {items.map((i) => (
        <div key={i.label} className="flex flex-col-reverse justify-end bg-white px-4 py-4">
          <dt className="mt-1.5 text-[12.5px] leading-snug text-label-tertiary">{i.label}</dt>
          <dd className="text-[26px] font-semibold leading-none tracking-[-0.01em] tabular-nums text-label-primary">{i.value}</dd>
        </div>
      ))}
    </dl>
  );
}
