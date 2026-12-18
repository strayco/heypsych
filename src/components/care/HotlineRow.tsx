/**
 * One support line from the crisis records, as a row: who it is for, then
 * every way to reach it, with numbers exactly as the record holds them
 * ("Text VOICE to 20121"; the Veterans line is "Call 988, then press 1").
 * Server-rendered plain links, so it works without JavaScript.
 */

import { ArrowUpRight, MessageSquare, Phone } from "lucide-react";
import type { Hotline } from "@/lib/loaders/support-community-loader";

type Channel = { label: string; value: string | null };

/** "Call 988 then press" with the value "1" is an option on 988: dial 988, then press 1. */
export function callTarget(call: Channel): { tel: string; text: string } {
  const option = call.label.match(/call\s+(\d{3,})\s+then\s+press/i);
  if (option && call.value && call.value.trim().length <= 2) return { tel: option[1], text: `Call ${option[1]}, then press ${call.value.trim()}` };
  return { tel: call.value?.replace(/[^\d+]/g, "") ?? "", text: `${/call/i.test(call.label) ? call.label : `Call ${call.label.toLowerCase()}`}${call.value ? ` ${call.value}` : ""}` };
}

/** "Text START to" 88788: show the keyword and number, and have the keyword typed already. */
export function textTarget(text: Channel): { sms: string; text: string } | null {
  if (!text.value) return null;
  const keyword = text.label.match(/^text\s+(\S+)\s+to$/i)?.[1];
  const number = text.value.replace(/[^\d]/g, "");
  return { sms: `sms:${number}${keyword ? `?&body=${encodeURIComponent(keyword)}` : ""}`, text: keyword ? `Text ${keyword} to ${text.value}` : `Text ${text.value}` };
}

const action =
  "inline-flex min-h-[44px] items-center gap-2 rounded-full bg-white px-4 text-[15px] font-semibold text-label-primary ring-1 ring-separator-opaque transition-shadow hover:ring-label-tertiary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent";

export function HotlineRow({ hotline, headingLevel = 3 }: { hotline: Hotline; headingLevel?: 3 | 4 }) {
  const H = headingLevel === 3 ? "h3" : "h4";
  const us = hotline.contacts.find((c) => c.region === "US") ?? hotline.contacts[0];
  const calls = (us?.channels.call ?? []).filter((c) => c.value);
  const texts = (us?.channels.text ?? []).map(textTarget).filter((t): t is NonNullable<ReturnType<typeof textTarget>> => t !== null);
  const hours = hotline.labels.availability;
  return (
    <li className="py-4">
      <H className="hp-subheading">{hotline.name}</H>
      <p className="mt-1 max-w-[46rem] text-[16px] leading-relaxed text-label-secondary">
        {hotline.summary}
        {hours && !hotline.summary.includes(hours) ? ` ${hours === "24/7" ? "Open 24/7." : `${hours}.`}` : ""}
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        {calls.map((c) => {
          const t = callTarget(c);
          return (
            <a key={`${c.label}-${c.value}`} href={`tel:${t.tel}`} className={action} aria-label={`${t.text}, ${hotline.name}`}>
              <Phone aria-hidden className="h-4 w-4 text-evergreen-700" /> {t.text}
            </a>
          );
        })}
        {texts.map((t) => (
          <a key={t.sms} href={t.sms} className={action} aria-label={`${t.text}, ${hotline.name}`}>
            <MessageSquare aria-hidden className="h-4 w-4 text-evergreen-700" /> {t.text}
          </a>
        ))}
        {hotline.actions.site_url && (
          <a href={hotline.actions.site_url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-[44px] items-center gap-1 px-2 text-[15px] font-medium text-evergreen-700 underline decoration-evergreen-200 underline-offset-4 hover:decoration-evergreen-700">
            {calls.length + texts.length === 0 ? "Call, text or chat on their website" : "Website"} <ArrowUpRight aria-hidden className="h-4 w-4" />
            <span className="sr-only"> of {hotline.name} (opens in a new tab)</span>
          </a>
        )}
      </div>
    </li>
  );
}
